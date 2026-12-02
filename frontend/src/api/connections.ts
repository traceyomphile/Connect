
import type { User, ConnectionRequest } from '../types'
import { request } from './http'

export const connectionsApi = {
  conversations: (token: string) => request<User[]>('/api/conversations', {}, token),
  connectionRequests: (token: string) => request<ConnectionRequest[]>('/api/connections/requests', {}, token),
  sendConnectionRequest: (token: string, username: string) => request<{ username: string; status: 'pending_outgoing'; created_at: string }>('/api/connections/requests', {
    method: 'POST', body: JSON.stringify({ username }),
  }, token),
  respondToConnectionRequest: (token: string, username: string, action: 'accept' | 'reject') => request<{ username: string; status: 'accepted' | 'rejected' }>(`/api/connections/requests/${encodeURIComponent(username)}`, {
    method: 'PATCH', body: JSON.stringify({ action }),
  }, token),
  contacts: (token: string) =>
    request<User[]>('/api/connections/contacts', {}, token),
}