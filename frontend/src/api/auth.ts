
import type { AuthUser } from '../types'
import { request } from './http'

export const authApi = {
  register: (username: string, password: string) => request<{ access_token: string; user: AuthUser }>('/api/auth/register', {
    method: 'POST', body: JSON.stringify({ username, password }),
  }),
  login: (username: string, password: string) => request<{ access_token: string; user: AuthUser }>('/api/auth/login', {
    method: 'POST', body: JSON.stringify({ username, password }),
  }),
  me: (token: string) => request<AuthUser>('/api/auth/me', {}, token),
}

