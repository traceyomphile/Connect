import { useCallback, useEffect, useRef, useState } from 'react'

export function useVoiceRecorder(onRecorded: (file: File) => void, notify: (text: string) => void) {
  const [recording, setRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [requesting, setRequesting] = useState(false)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<number | undefined>(undefined)
  const generation = useRef(0)
  const pending = useRef(false)
  const release = useCallback(() => {
    window.clearInterval(timerRef.current)
    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null
    recorderRef.current = null
    pending.current = false
  }, [])
  const cancel = useCallback(() => {
    ++generation.current
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') { recorder.onstop = null; recorder.stop() }
    release()
    setRecording(false)
    setRecordingSeconds(0)
    setRequesting(false)
  }, [release])
  useEffect(() => () => {
    ++generation.current
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') { recorder.onstop = null; recorder.stop() }
    release()
  }, [release])
  async function start() {
    if (pending.current || recorderRef.current) return
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { notify('Voice recording is not supported in this browser.'); return }
    const version = ++generation.current
    pending.current = true
    setRequesting(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (version !== generation.current) { stream.getTracks().forEach(track => track.stop()); return }
      streamRef.current = stream
      const mime = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find(type => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
      recorderRef.current = recorder
      const chunks: Blob[] = []
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
      recorder.onerror = () => { if (version === generation.current) { cancel(); notify('The voice recording failed. Please try again.') } }
      recorder.onstop = () => {
        if (version !== generation.current) return
        const type = recorder.mimeType || mime || 'audio/webm'
        const blob = new Blob(chunks, { type })
        release(); setRecording(false); setRecordingSeconds(0)
        if (!blob.size) { notify('No audio was captured. Please try again.'); return }
        const extension = type.includes('ogg') ? 'ogg' : type.includes('mp4') ? 'm4a' : 'webm'
        onRecorded(new File([blob], `voice-note-${Date.now()}.${extension}`, { type }))
      }
      recorder.start()
      setRecording(true)
      setRecordingSeconds(0)
      timerRef.current = window.setInterval(() => setRecordingSeconds(value => value + 1), 1000)
    } catch (error) {
      if (version === generation.current) { cancel(); notify(error instanceof DOMException && error.name === 'NotAllowedError' ? 'Microphone permission was denied.' : 'Could not access your microphone.') }
    } finally { if (version === generation.current) { pending.current = false; setRequesting(false) } }
  }
  function stop() { if (recorderRef.current?.state === 'recording') recorderRef.current.stop() }
  return { recording, recordingSeconds, requesting, start, stop, cancel }
}