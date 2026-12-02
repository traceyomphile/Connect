import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import type { AuthUser, ChatTarget, SocketEvent } from '../types'
import { directTarget, groupTarget } from '../utils/chat'
import { useContacts } from '../hooks/useContacts'
import { useConversation } from '../hooks/useConversation'
import { useComposer } from '../hooks/useComposer'
import { useSocket } from '../hooks/useSocket'
import { createChatEventHandler } from '../realtime/chatEvents'
import { useWebRTC } from '../hooks/useWebRTC'
import ChatSidebar from './ChatSidebar'
import ConversationHeader from './ConversationHeader'
import MessageList from './MessageList'
import MessageComposer from './MessageComposer'
import EmptyChat from './EmptyChat'
import CreateGroupModal from './CreateGroupModal'
import ManageGroupMembersModal from './ManageGroupMembersModal'
import AccountSettingsModal from './AccountSettingsModal'
import CallOverlay from './CallOverlay'

interface Props { token: string; currentUser: AuthUser; onLogout: () => void; onSessionUpdated: (token: string, user: AuthUser) => void }

export default function ChatApp({ token, currentUser, onLogout, onSessionUpdated }: Props) {
  const [toast, setToast] = useState('')
  const [showMobileSidebar, setShowMobileSidebar] = useState(true)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [showGroupModal, setShowGroupModal] = useState(false)
  const [showAccountSettings, setShowAccountSettings] = useState(false)
  useEffect(() => { if (toast) { const id = window.setTimeout(() => setToast(''), 3500); return () => clearTimeout(id) } }, [toast])
  const contacts = useContacts(token, setToast)
  const conversation = useConversation(token, currentUser.username, setToast, contacts.loadContacts)
  const { selected, setSelected, manageGroup, setManageGroup } = conversation
  const { groups, setGroups, groupCandidates, loadContacts } = contacts
  const composer = useComposer(token, selected, conversation.selectedRef, conversation.appendMessage, loadContacts, setToast)
  // Keep event-handler construction out of render (React Compiler ref rule).
  const eventHandler = useRef<(event: SocketEvent) => void>(() => {})
  const socket = useSocket(token, event => { eventHandler.current(event) })
  const calls = useWebRTC(socket.send, setToast)
  const callPeer = contacts.conversations.find(
  user => user.username === calls.call?.peer
)

  useEffect(() => {
    eventHandler.current = createChatEventHandler(contacts, conversation, setToast, calls.handleSignal)
  }, [contacts, conversation, calls.handleSignal])
  useEffect(() => {
    setSelected(current => {
      if (current?.kind === 'group') { const latest = groups.find(group => group.id === current.id); return latest ? groupTarget(latest) : current }
      if (current?.kind === 'direct') { const latest = contacts.conversations.find(user => user.id === current.id); return latest ? directTarget(latest) : current }
      return current
    })
    setManageGroup(current => { const latest = current && groups.find(group => group.id === current.id); return latest ? groupTarget(latest) : current })
  }, [groups, contacts.conversations, setSelected, setManageGroup])
  function selectChat(chat: ChatTarget) {
    composer.resetDraft()
    contacts.setSearch('')
    setShowMobileSidebar(false)
    void conversation.selectChat(chat)
  }
  return (
    <main className="chat-shell">
      <ChatSidebar token={token} currentUser={currentUser} socketOnline={socket.online} onLogout={onLogout}
        showMobileSidebar={showMobileSidebar} sidebarCollapsed={sidebarCollapsed} setShowMobileSidebar={setShowMobileSidebar} setSidebarCollapsed={setSidebarCollapsed}
        search={contacts.search} setSearch={contacts.setSearch} searching={contacts.searching} connectionRequests={contacts.connectionRequests}
        conversations={contacts.conversations} searchResults={contacts.searchResults} groups={groups} connectionBusy={contacts.connectionBusy}
        selected={selected} unread={conversation.unread} selectChat={selectChat} sendConnectRequest={contacts.sendConnectRequest}
        respondToConnectRequest={contacts.respondToConnectRequest} setShowGroupModal={setShowGroupModal} setShowAccountSettings={setShowAccountSettings} />
      <section className={`conversation ${selected ? 'has-chat' : ''}`}>
        {!selected ? <EmptyChat onOpenSidebar={() => setShowMobileSidebar(true)} /> : <>
          <ConversationHeader token={token} selected={selected} setShowMobileSidebar={setShowMobileSidebar} setManageGroup={setManageGroup} startCall={calls.startCall} />
          <MessageList token={token} currentUser={currentUser} selected={selected} messages={conversation.messages} loadingChat={conversation.loadingChat} setToast={setToast} />
          <MessageComposer
            key={`${selected.kind}:${selected.id}`}
            selected={selected}
            {...composer}
          />
        </>}
      </section>
      {showGroupModal && <CreateGroupModal users={groupCandidates} token={token} onClose={() => setShowGroupModal(false)} onCreated={() => { setShowGroupModal(false); void loadContacts() }} onError={setToast} />}
      {manageGroup && <ManageGroupMembersModal
        group={manageGroup}
        currentUser={currentUser}
        candidates={groupCandidates}
        token={token}
        onClose={() => setManageGroup(null)}
        onChanged={updated => {
          setGroups(previous => previous.map(group => group.id === updated.id ? {
            ...group,
            name: updated.name,
            description: updated.description,
            member_count: updated.memberCount,
            profile_media_id: updated.profileMediaId,
            role: updated.role,
          } : group))
          setSelected(current => current?.kind === 'group' && current.id === updated.id ? updated : current)
          setManageGroup(updated)
          void loadContacts()
        }}
        onError={setToast}
      />}
      {showAccountSettings && <AccountSettingsModal
        token={token}
        currentUser={currentUser}
        onClose={() => setShowAccountSettings(false)}
        onSessionUpdated={onSessionUpdated}
        onAccountDeleted={onLogout}
        onNotice={setToast}
      />}
      {calls.call && (
        <CallOverlay
          token={token}
          profileMediaId={callPeer?.profile_media_id ?? null}
          call={calls.call}
          localStream={calls.localStream}
          remoteStream={calls.remoteStream}
          onAccept={calls.acceptCall}
          onReject={calls.rejectCall}
          onEnd={calls.endCall}
        />
      )}
      
      {toast && <div className="toast" role="status">{toast}<button onClick={() => setToast('')}><X size={15} /></button></div>}
    </main>
  )
}