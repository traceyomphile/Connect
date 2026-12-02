import { messagesApi } from '../api/messages'
import { mediaApi } from '../api/media'
import type { ChatTarget } from '../types'

// Application operation: upload an optional attachment, then send to the chosen chat.
export async function sendChatMessage(token: string, chat: ChatTarget, content: string, file?: File | null) {
  const mediaId = file ? (await mediaApi.upload(token, file)).id : undefined
  return chat.kind === 'direct' ? messagesApi.sendDirect(token, chat.name, content, mediaId) : messagesApi.sendGroup(token, chat.id, content, mediaId)
}