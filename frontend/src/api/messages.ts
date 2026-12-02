import type { Message } from '../types'
import { request } from './http'

export const messagesApi = {
  directHistory: (token: string, username: string) => request<Message[]>(`/api/messages/direct/${encodeURIComponent(username)}`, {}, token),
  markDirectSeen: (token: string, username: string) => request<{ up_to_id: number | null; status: 'seen' }>(`/api/messages/direct/${encodeURIComponent(username)}/seen`, {
    method: 'POST',
  }, token),
  groupHistory: (token: string, groupId: number) => request<Message[]>(`/api/groups/${groupId}/messages`, {}, token),
  sendDirect: (token: string, recipient: string, content: string, mediaId?: number) => request<Message>('/api/messages/direct', {
    method: 'POST', body: JSON.stringify({ recipient, content, media_id: mediaId }),
  }, token),
  sendGroup: (token: string, groupId: number, content: string, mediaId?: number) => request<Message>(`/api/groups/${groupId}/messages`, {
    method: 'POST', body: JSON.stringify({ content, media_id: mediaId }),
  }, token),
}