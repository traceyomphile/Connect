import { Mic } from 'lucide-react'
import { useMediaSource } from '../hooks/useMediaSource'

export default function VoiceNotePlayer({ token, mediaId, onError }: { token: string; mediaId: number; onError: (text: string) => void }) {
  const source = useMediaSource(token, mediaId, onError)
  return <div className="voice-note"><Mic size={18} />{source ? <audio controls preload="metadata" src={source} /> : <span>Loading voice note…</span>}</div>
}