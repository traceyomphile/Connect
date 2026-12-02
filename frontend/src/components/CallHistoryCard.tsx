import { PhoneIncoming, PhoneOutgoing, PhoneMissed, Video, VideoOff } from 'lucide-react'
import '../css/call-history.css'
import type { CallRecord } from '../types'
import { displayTime, displayMessageDate } from '../utils/datetime'

interface Props {
  call: CallRecord
  mine: boolean
  timeFormat: '12' | '24'
}

const reasonLabels: Record<CallRecord['reason'], string> = {
  offline: 'Recipient offline', busy: 'Recipient busy', no_answer: 'No answer',
  declined: 'Declined', cancelled: 'Cancelled', ended: 'Call ended',
  disconnected: 'Connection lost', connection_failed: 'Connection failed'
}

function durationLabel(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor(total / 60) % 60
  const remaining = String(total % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${remaining}` : `${minutes}:${remaining}`
}

export default function CallHistoryCard({ call, mine, timeFormat }: Props) {
  const missed = call.status === 'missed'
  const completed = call.status === 'completed'
  const kind = call.kind === 'video' ? 'video' : 'voice'
  const title = missed ? (mine ? `Unanswered ${kind} call` : `Missed ${kind} call`)
    : call.status === 'declined' ? `Declined ${kind} call`
    : `${mine ? 'Outgoing' : 'Incoming'} ${kind} call`
  const Icon = call.kind === 'video' ? (completed ? Video : VideoOff)
    : completed ? (mine ? PhoneOutgoing : PhoneIncoming) : PhoneMissed
  return (
    <div className={`call-history ${missed ? 'missed' : ''}`}>
      <span className="call-history-icon"><Icon size={20} aria-hidden="true" /></span>
      <div className="call-history-details">
        <strong>{title}</strong>
        <span>{completed ? `Duration: ${durationLabel(call.duration_seconds)}` : 'Not connected'}</span>
        <span>Started: {displayMessageDate(call.started_at)} · {displayTime(call.started_at, timeFormat)}</span>
        {(!completed || call.reason !== 'ended') && <small>{call.reason === 'offline' && !mine ? 'You were offline' : reasonLabels[call.reason]}</small>}
      </div>
    </div>
  )
}