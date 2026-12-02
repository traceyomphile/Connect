import type { ChatTarget, Group, Message, MessageReceipt, User } from '../types'

export type GroupTarget = Extract<ChatTarget, { kind: 'group' }>

export function avatar(name: string) { return name.slice(0, 2).toUpperCase() }
export function chatKey(chat: ChatTarget) { return `${chat.kind}:${chat.id}` }
export function groupTarget(group: Group): GroupTarget {
  return {
    kind: 'group',
    id: group.id,
    name: group.name,
    description: group.description,
    memberCount: group.member_count,
    creatorId: group.creator_id,
    profileMediaId: group.profile_media_id,
    role: group.role,
  }
}
export const VOICE_NOTE_CONTENT = '🎤 Voice note'
export const RECEIPT_RANK = { sent: 0, delivered: 1, seen: 2 } as const

export function directTarget(user: User): ChatTarget {
  return { kind: 'direct', id: user.id, name: user.username, online: user.online, lastSeen: user.last_seen, profileMediaId: user.profile_media_id }
}

export function belongsToChat(message: Message, chat: ChatTarget): boolean {
  return chat.kind === 'group' ? message.group_id === chat.id : message.group_id === null && (message.sender === chat.name || message.recipient === chat.name)
}

export function mergeMessages(previous: Message[], incoming: Message[]): Message[] {
  const merged = new Map(previous.map(message => [message.id, message]))
  for (const message of incoming) {
    const existing = merged.get(message.id)
    if (!existing || RECEIPT_RANK[message.delivery_status ?? 'sent'] >= RECEIPT_RANK[existing.delivery_status ?? 'sent']) merged.set(message.id, message)
  }
  return [...merged.values()].sort((a, b) => a.id - b.id)
}

export function applyReceipt(messages: Message[], receipt: MessageReceipt, username: string): Message[] {
  return messages.map(message => message.group_id === null && message.sender === username && message.recipient === receipt.peer && message.id <= receipt.up_to_id && RECEIPT_RANK[receipt.status] > RECEIPT_RANK[message.delivery_status ?? 'sent'] ? { ...message, delivery_status: receipt.status } : message)
}