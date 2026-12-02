import { useCallback, useEffect, useRef, useState } from 'react'
import type { CallKind, CallRecord, SocketEvent } from '../types'
import { iceServers } from '../realtime/iceServers'

interface CallState {
  id: string
  status: 'incoming' | 'calling' | 'connecting' | 'active'
  peer: string
  kind: CallKind
}
interface SignalData {
  call_id?: string
  sdp?: RTCSessionDescriptionInit
  candidate?: RTCIceCandidateInit
  kind?: CallKind
  reason?: CallRecord['reason']
}

export function useWebRTC(sendSignal: (event: object) => boolean, onError: (message: string) => void) {
  const [call, setCall] = useState<CallState | null>(null)
  const [localStream, setLocalStream] = useState<MediaStream | null>(null)
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null)
  const current = useRef<CallState | null>(null)
  const peer = useRef<RTCPeerConnection | null>(null)
  const local = useRef<MediaStream | null>(null)
  const remote = useRef<MediaStream | null>(null)
  const offer = useRef<RTCSessionDescriptionInit | null>(null)
  const candidates = useRef<RTCIceCandidateInit[]>([])
  const outgoingCandidates = useRef<RTCIceCandidateInit[]>([])
  const generation = useRef(0)
  const descriptionSent = useRef(false)
  const reportedConnected = useRef(false)
  const creatingOffer = useRef(false)
  const disconnectTimer = useRef<number | undefined>(undefined)

  function update(next: CallState | null) {
    current.current = next
    setCall(next)
  }

  function signal(session: CallState, type: string, data: SignalData = {}) {
    return sendSignal({ type, target: session.peer, data: { ...data, call_id: session.id } })
  }

  const release = useCallback(() => {
    ++generation.current
    window.clearTimeout(disconnectTimer.current)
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
    reportedConnected.current = false
    creatingOffer.current = false
  }, [])
  useEffect(() => release, [release])

  function cleanup() {
    release()
    setLocalStream(null)
    setRemoteStream(null)
    setCall(null)
  }

  function terminate(type: 'call_end' | 'call_reject' | 'call_failed') {
    const session = current.current
    if (session && !signal(session, type)) onError('Connection lost. The server will close the call.')
    cleanup()
  }

  function reportConnected() {
    const session = current.current
    if (!session || !descriptionSent.current || reportedConnected.current || peer.current?.connectionState !== 'connected') return
    reportedConnected.current = true
    if (!signal(session, 'call_connected')) {
      cleanup()
      onError('Connection to the chat server was lost.')
      return
    }
    update({ ...session, status: 'active' })
  }

  async function createPeer(session: CallState, version: number) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera and microphone require HTTPS and a supported browser.')
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: session.kind === 'video' })
    if (version !== generation.current) {
      stream.getTracks().forEach(track => track.stop())
      return null
    }
    local.current = stream
    const connection = new RTCPeerConnection({ iceServers: iceServers() })
    peer.current = connection
    stream.getTracks().forEach(track => connection.addTrack(track, stream))
    connection.onicecandidate = event => {
      if (!event.candidate || version !== generation.current) return
      const candidate = event.candidate.toJSON()
      if (descriptionSent.current) signal(session, 'ice_candidate', { candidate })
      else outgoingCandidates.current.push(candidate)
    }
    connection.ontrack = event => {
      if (version !== generation.current) return
      remote.current = event.streams[0] ?? new MediaStream([event.track])
      setRemoteStream(remote.current)
    }
    connection.onconnectionstatechange = () => {
      if (version !== generation.current) return
      window.clearTimeout(disconnectTimer.current)
      if (connection.connectionState === 'connected') reportConnected()
      else if (['failed', 'closed'].includes(connection.connectionState)) terminate('call_failed')
      else if (connection.connectionState === 'disconnected') {
        disconnectTimer.current = window.setTimeout(() => {
          if (version === generation.current && connection.connectionState === 'disconnected') terminate('call_failed')
        }, 10_000)
      }
    }
    setLocalStream(stream)
    return connection
  }

  function publishDescription(session: CallState, type: 'call_offer' | 'call_answer', data: SignalData) {
    if (!signal(session, type, data)) throw new Error('Connection to the chat server was lost.')
    descriptionSent.current = true
    for (const candidate of outgoingCandidates.current.splice(0)) signal(session, 'ice_candidate', { candidate })
    reportConnected()
  }

  async function flushCandidates(connection: RTCPeerConnection, version: number) {
    if (!connection.remoteDescription || version !== generation.current) return
    for (const candidate of candidates.current.splice(0)) {
      if (version !== generation.current) return
      await connection.addIceCandidate(candidate)
    }
  }

  function startCall(target: string, kind: CallKind) {
    if (current.current) return
    // HTTPS is already configured for C0NNECT. randomUUID also needs it.
    if (!globalThis.crypto?.randomUUID) { onError('Calls require a secure HTTPS connection.'); return }
    ++generation.current
    const session: CallState = { id: crypto.randomUUID(), status: 'calling', peer: target, kind }
    update(session)
    // Ask the server first. Offline recipients do not need an SDP offer
    // or microphone permission to receive a missed-call record.
    if (!signal(session, 'call_start', { kind })) {
      cleanup()
      onError('You are disconnected from C0NNECT. Reconnect to place a call.')
    }
  }

  async function createOffer(session: CallState, version: number) {
    try {
      const connection = await createPeer(session, version)
      if (!connection) return
      const sdp = await connection.createOffer()
      await connection.setLocalDescription(sdp)
      if (version === generation.current) publishDescription(session, 'call_offer', { sdp })
    } catch (error) {
      if (version === generation.current) {
        terminate('call_failed')
        onError(error instanceof Error ? error.message : 'Could not start the call.')
      }
    }
  }

  async function acceptCall() {
    const incoming = current.current, sdp = offer.current
    if (!incoming || incoming.status !== 'incoming' || !sdp) return
    const version = generation.current
    update({ ...incoming, status: 'connecting' })
    try {
      const connection = await createPeer(incoming, version)
      if (!connection) return
      await connection.setRemoteDescription(sdp)
      await flushCandidates(connection, version)
      const answer = await connection.createAnswer()
      await connection.setLocalDescription(answer)
      if (version === generation.current) publishDescription(incoming, 'call_answer', { sdp: answer })
    } catch (error) {
      if (version === generation.current) {
        terminate('call_failed')
        onError(error instanceof Error ? error.message : 'Could not answer the call.')
      }
    }
  }

  async function handleSignal(event: SocketEvent) {
    const data = (event.data ?? {}) as SignalData
    const session = current.current
    if (event.type === 'socket_disconnected') {
      if (session) { cleanup(); onError('Call ended: connection to C0NNECT was lost.') }
      return
    }
    if (event.type === 'call_error') {
      if (session && data.call_id === session.id) {
        cleanup()
        onError(event.detail ?? 'The call could not be completed.')
      }
      return
    }
    if (!event.from || !data.call_id) return
    const version = generation.current
    try {
      if (event.type === 'call_offer' && data.sdp) {
        if (session) {
          // Same call may arrive on multiple tabs. Ignore repeats in this tab.
          if (session.id !== data.call_id) sendSignal({ type: 'call_reject', target: event.from, data: { call_id: data.call_id } })
          return
        }
        ++generation.current
        offer.current = data.sdp
        update({ id: data.call_id, status: 'incoming', peer: event.from, kind: data.kind ?? 'audio' })
        return
      }
      if (!session || session.id !== data.call_id) return
      if (event.type === 'call_started' && session.status === 'calling' && !creatingOffer.current) {
        creatingOffer.current = true
        await createOffer(session, version)
      } else if (event.type === 'call_finished') {
        cleanup()
        const notices: Partial<Record<CallRecord['reason'], string>> = {
          offline: `${session.peer} is offline. A missed call has been left.`,
          busy: `${session.peer} is on another call.`,
          no_answer: 'No answer. Call ended.',
          declined: 'Call declined.',
          disconnected: 'Call ended: a participant disconnected.',
          connection_failed: 'The call connection failed.'
        }
        const notice = data.reason && notices[data.reason]
        if (notice) onError(notice)
      } else if (event.type === 'call_answer' && data.sdp && peer.current) {
        const connection = peer.current
        await connection.setRemoteDescription(data.sdp)
        await flushCandidates(connection, version)
        if (version === generation.current && current.current?.status === 'calling') update({ ...session, status: 'connecting' })
      } else if (event.type === 'ice_candidate' && data.candidate) {
        if (peer.current?.remoteDescription) await peer.current.addIceCandidate(data.candidate)
        else candidates.current.push(data.candidate)
      }
    } catch {
      if (version === generation.current) { terminate('call_failed'); onError('The call connection failed.') }
    }
  }

  return { call, localStream, remoteStream, startCall, acceptCall,
    rejectCall: () => terminate('call_reject'), endCall: () => terminate('call_end'), handleSignal }
}