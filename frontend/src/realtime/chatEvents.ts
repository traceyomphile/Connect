import type { SocketEvent, Message, MessageReceipt } from '../types'
import type { useContacts } from '../hooks/useContacts'
import type { useConversation } from '../hooks/useConversation'
import type { GroupTarget } from '../utils/chat'

type Contacts = Pick<ReturnType<typeof useContacts>, 'groupCandidates' | 'loadContacts' | 'setSearchResults' | 'setGroups'>
type Conversation = Pick<ReturnType<typeof useConversation>, 'receiveReceipt' | 'receiveMessage' | 'removeGroup' | 'setSelected' | 'setManageGroup' | 'refreshDirectHistory'>

export function createChatEventHandler(contacts: Contacts, conversation: Conversation, notify: (text: string) => void, onSignal: (event: SocketEvent) => void) {
  return (event: SocketEvent) => {
    if (event.type.startsWith('call_') || event.type === 'ice_candidate' || event.type === 'socket_disconnected') { onSignal(event); return }
    switch (event.type) {
      case 'connected': void contacts.loadContacts(); void conversation.refreshDirectHistory(); return
      case 'message_receipt': conversation.receiveReceipt(event.data as MessageReceipt); return
      case 'message': conversation.receiveMessage(event.data as Message, contacts.groupCandidates); void contacts.loadContacts(); return
      case 'error': notify(event.detail ?? 'The requested action could not be completed.'); return
      case 'connection_request':
      case 'connection_accepted':
      case 'connection_rejected': {
        const { username } = event.data as { username?: string }
        const status = event.type === 'connection_request' ? 'pending_incoming' : event.type === 'connection_accepted' ? 'connected' : 'none'
        if (username) contacts.setSearchResults(previous => previous.map(item => item.username === username ? { ...item, connection_status: status } : item))
        notify(event.type === 'connection_request' ? `${username ?? 'Someone'} sent you a connect request.` : event.type === 'connection_accepted' ? `${username ?? 'A user'} accepted your connect request.` : `${username ?? 'A user'} declined your connect request.`)
        void contacts.loadContacts(); return
      }
      case 'group_added':
      case 'group_members_changed':
      case 'group_removed':
      case 'group_updated': {
        const data = event.data as { group_id: number; member_count?: number; name?: string; description?: string; profile_media_id?: number | null }
        if (event.type === 'group_removed') {
          contacts.setGroups(previous => previous.filter(group => group.id !== data.group_id))
          conversation.removeGroup(data.group_id)
        } else {
          const update = (group: GroupTarget): GroupTarget => ({ ...group, name: data.name ?? group.name, description: data.description ?? group.description, memberCount: data.member_count ?? group.memberCount, profileMediaId: data.profile_media_id === undefined ? group.profileMediaId : data.profile_media_id })
          conversation.setSelected(current => current?.kind === 'group' && current.id === data.group_id ? update(current) : current)
          conversation.setManageGroup(current => current?.id === data.group_id ? update(current) : current)
          contacts.setGroups(previous => previous.map(group => group.id === data.group_id ? { ...group, name: data.name ?? group.name, description: data.description ?? group.description, member_count: data.member_count ?? group.member_count, profile_media_id: data.profile_media_id === undefined ? group.profile_media_id : data.profile_media_id } : group))
        }
        void contacts.loadContacts(); return
      }
    }
  }
}