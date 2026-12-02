import type { AuthUser, User } from '../types'
import { request } from './http'

export const usersApi = {
  updateAccount: (token: string, changes: { username?: string; date_of_birth?: string | null; profile_media_id?: number | null; time_format?: '12' | '24'; current_password?: string }) => request<{ access_token: string; user: AuthUser }>('/api/users/me', {
    method: 'PATCH', body: JSON.stringify(changes),
  }, token),
  changePassword: (token: string, currentPassword: string, newPassword: string) => request<void>('/api/users/me/password', {
    method: 'POST', body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  }, token),
  deleteAccount: (token: string, currentPassword: string) => request<void>('/api/users/me', {
    method: 'DELETE', body: JSON.stringify({ current_password: currentPassword, confirmation: 'DELETE' }),
  }, token),
  users: (token: string, search = '') => request<User[]>(`/api/users?search=${encodeURIComponent(search)}`, {}, token),
}