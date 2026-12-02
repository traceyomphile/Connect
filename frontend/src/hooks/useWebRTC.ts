import { useCallback, useEffect, useRef, useState } from 'react'
import type { CallKind, SocketEvent } from '../types'
import { iceServers } from '../realtime/iceServers'

interface CallState {
  status: 'incoming' | 'calling' | 'connecting' | 'active'
  peer: string
  kind: CallKind
}
interface SignalData { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit; kind?: CallKind }

export function useWebRTC(sendSignal: (event: object) => void, onError: (message: string) => void) {
  const [call, setCall] = useState<CallState | null>(null)
  const [localStream, setLocalStream] = useState<MediaStream | null>(null)
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null)
  const current = useRef<CallState | null>(null)
  const peer = useRef<RTCPeerConnection | null>(null)
  const local = useRef<MediaStream | null>(null)
  const remote = useRef<MediaStream | null>(null)
  const offer = useRef<RTCSessionDescriptionInit | null>(null)
  const candidates = useRef<RTCIceCandidateInit[]>([])
  const generation = useRef(0)
  const outgoingCandidates = useRef<RTCIceCandidateInit[]>([])
  const descriptionSent = useRef(false)

  function update(next: CallState | null) { current.current = next; setCall(next) }
  const release = useCallback(() => {
    ++generation.current
    if (peer.current) {
      peer.current.onconnectionstatechange = null
      peer.current.onicecandidate = null
      peer.current.ontrack = null
      peer.current.close()
    }
    peer.current = null
    local.current?.getTracks().forEach(track => track.stop())
    remote.current?.getTracks().forEach(track => track.stop())
    local.current = remote.current = null
    current.current = null
    offer.current = null
    candidates.current = []
    outgoingCandidates.current = []
    descriptionSent.current = false
  }, [])
  useEffect(() => release, [release])

  function cleanup(notify = false) {
    if (notify && current.current) sendSignal({ type: 'call_end', target: current.current.peer })
    release()
    setLocalStream(null); setRemoteStream(null); setCall(null)
  }

  async function createPeer(target: string, kind: CallKind, version: number) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: kind === 'video' })
    if (version !== generation.current) { stream.getTracks().forEach(track => track.stop()); return null }
    local.current = stream
    const connection = new RTCPeerConnection({ iceServers: iceServers() })
    peer.current = connection
    stream.getTracks().forEach(track => connection.addTrack(track, stream))
    connection.onicecandidate = event => {
      if (!event.candidate || version !== generation.current) return
      const candidate = event.candidate.toJSON()
      if (descriptionSent.current) sendSignal({ type: 'ice_candidate', target, data: { candidate } })
      else outgoingCandidates.current.push(candidate)
    }
    connection.ontrack = event => {
      if (version !== generation.current) return
      remote.current = event.streams[0] ?? new MediaStream([event.track]); setRemoteStream(remote.current)
    }
    connection.onconnectionstatechange = () => {
      if (version !== generation.current) return
      if (connection.connectionState === 'connected' && current.current) update({ ...current.current, status: 'active' })
      if (['failed', 'closed'].includes(connection.connectionState)) cleanup(false)
    }
    setLocalStream(stream)
    return connection
  }
  function publishDescription(target: string, type: 'call_offer' | 'call_answer', data: SignalData) {
    sendSignal({ type, target, data })
    descriptionSent.current = true
    for (const candidate of outgoingCandidates.current.splice(0)) sendSignal({ type: 'ice_candidate', target, data: { candidate } })
  }
  async function flushCandidates() {
    const connection = peer.current
    if (!connection?.remoteDescription) return
    for (const candidate of candidates.current.splice(0)) await connection.addIceCandidate(candidate)
  }
  async function startCall(target: string, kind: CallKind) {
    if (current.current) return
    const version = ++generation.current
    update({ status: 'calling', peer: target, kind })
    try {
      const connection = await createPeer(target, kind, version)
      if (!connection) return
      const sdp = await connection.createOffer()
      await connection.setLocalDescription(sdp)
      if (version === generation.current) publishDescription(target, 'call_offer', { sdp, kind })
    } catch (error) {
      if (version === generation.current) { cleanup(false); onError(error instanceof Error ? error.message : 'Camera or microphone permission was denied.') }
    }
  }
  async function acceptCall() {
    const incoming = current.current, sdp = offer.current
    if (!incoming || incoming.status !== 'incoming' || !sdp) return
    const version = generation.current
    update({ ...incoming, status: 'connecting' })
    try {
      const connection = await createPeer(incoming.peer, incoming.kind, version)
      if (!connection) return
      await connection.setRemoteDescription(sdp)
      await flushCandidates()
      const answer = await connection.createAnswer()
      await connection.setLocalDescription(answer)
      if (version === generation.current) publishDescription(incoming.peer, 'call_answer', { sdp: answer })
    } catch (error) {
      if (version === generation.current) { cleanup(false); onError(error instanceof Error ? error.message : 'Could not answer the call.') }
    }
  }
  function rejectCall() {
    if (current.current) sendSignal({ type: 'call_reject', target: current.current.peer })
    cleanup(false)
  }
  async function handleSignal(event: SocketEvent) {
    const data = (event.data ?? {}) as SignalData
    if (!event.from) return
    const version = generation.current
    try {
      if (event.type === 'call_offer' && data.sdp) {
        if (current.current) { sendSignal({ type: 'call_reject', target: event.from }); return }
        ++generation.current
        offer.current = data.sdp
        update({ status: 'incoming', peer: event.from, kind: data.kind ?? 'audio' })
        return
      }
      if (current.current?.peer !== event.from) return
      if (event.type === 'call_answer' && data.sdp && peer.current) {
        await peer.current.setRemoteDescription(data.sdp)
        await flushCandidates()
        if (version === generation.current && current.current?.status === 'calling') update({ ...current.current, status: 'connecting' })
      } else if (event.type === 'ice_candidate' && data.candidate) {
        if (peer.current?.remoteDescription) await peer.current.addIceCandidate(data.candidate)
        else candidates.current.push(data.candidate)
      } else if (event.type === 'call_reject') { onError(`${event.from} declined the call.`); cleanup(false) }
      else if (event.type === 'call_end') cleanup(false)
    } catch { if (version === generation.current) { onError('The call connection failed.'); cleanup(false) } }
  }
  return { call, localStream, remoteStream, startCall, acceptCall, rejectCall, endCall: () => cleanup(true), handleSignal }
}