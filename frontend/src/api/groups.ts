import type { Group, GroupMember } from '../types'
import { request } from './http'

export const groupsApi = {
  groups: (token: string) => request<Group[]>('/api/groups', {}, token),
  createGroup: (token: string, name: string, members: string[]) => request<{ id: number }>('/api/groups', {
    method: 'POST', body: JSON.stringify({ name, members }),
  }, token),
  updateGroup: (token: string, groupId: number, changes: { name?: string; description?: string; profile_media_id?: number | null }) => request<Group>(`/api/groups/${groupId}`, {
    method: 'PATCH', body: JSON.stringify(changes),
  }, token),
  groupMembers: (token: string, groupId: number) => request<GroupMember[]>(`/api/groups/${groupId}/members`, {}, token),
  addGroupMember: (token: string, groupId: number, username: string) => request<{ group_id: number; username: string; member_count: number }>(`/api/groups/${groupId}/members`, {
    method: 'POST', body: JSON.stringify({ username }),
  }, token),
  removeGroupMember: (token: string, groupId: number, username: string) => request<{ group_id: number; username: string; member_count: number }>(`/api/groups/${groupId}/members/${encodeURIComponent(username)}`, {
    method: 'DELETE',
  }, token),
  setGroupAdmin: (token: string, groupId: number, username: string, isAdmin: boolean) => request<{ group_id: number; username: string; role: 'admin' | 'member' }>(`/api/groups/${groupId}/members/${encodeURIComponent(username)}/admin`, {
    method: 'PATCH', body: JSON.stringify({ is_admin: isAdmin }),
  }, token),
}