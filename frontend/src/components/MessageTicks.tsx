import { Check, CheckCheck } from 'lucide-react'

import type { Message } from '../types'

export default function MessageTicks({ status }: { status: Message['delivery_status'] }) {
  const label = status === 'seen' ? 'Seen' : status === 'delivered' ? 'Delivered' : 'Sent'
  return <span className={`message-ticks ${status}`} aria-label={label} title={label}>
    {status === 'sent' ? <Check size={14} /> : <CheckCheck size={15} />}
  </span>
}