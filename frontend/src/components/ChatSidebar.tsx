import { Check, Hash, LogOut, MoreVertical, Plus, Search, UserCheck, UserPlus, UserX, X } from 'lucide-react'

import type { AuthUser, ChatTarget, ConnectionRequest, Group, User } from '../types'
import { avatar, groupTarget, chatKey } from '../utils/chat'

import GroupPicture from './GroupPicture'

interface Props {
  token: string; currentUser: AuthUser; socketOnline: boolean; onLogout: () => void
  showMobileSidebar: boolean; sidebarCollapsed: boolean
  setShowMobileSidebar: (update: (value: boolean) => boolean) => void
  setSidebarCollapsed: (update: (value: boolean) => boolean) => void
  search: string; setSearch: (value: string) => void; searching: boolean
  connectionRequests: ConnectionRequest[]; conversations: User[]; searchResults: User[]; groups: Group[]
  connectionBusy: string; selected: ChatTarget | null; unread: Record<string, number>
  selectChat: (chat: ChatTarget) => void; sendConnectRequest: (user: User) => void
  respondToConnectRequest: (user: User, action: 'accept' | 'reject') => void
  setShowGroupModal: (value: boolean) => void; setShowAccountSettings: (value: boolean) => void
}
export default function ChatSidebar({ token, currentUser, socketOnline, onLogout, showMobileSidebar, sidebarCollapsed, setShowMobileSidebar, setSidebarCollapsed, search, setSearch, searching, connectionRequests, conversations, searchResults, groups, connectionBusy, selected, unread, selectChat, sendConnectRequest, respondToConnectRequest, setShowGroupModal, setShowAccountSettings }: Props) {
  return (
      <aside
        id="chat-sidebar"
        className={`sidebar ${showMobileSidebar ? 'mobile-open' : ''} ${sidebarCollapsed ? 'collapsed' : ''}`}
      >
        <header className="sidebar-header">
          <button
            type="button"
            className="mini-logo"
            onClick={() => {
              if (window.innerWidth <= 800) {
                setShowMobileSidebar((current) => !current)
              } else {
                setSidebarCollapsed((current) => !current)
              }
            }}
            aria-controls="chat-sidebar"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            💬<span>•••</span>
          </button>

          <div>
            <strong>C0NNECT</strong>
            <small>
              <i className={socketOnline ? 'online' : ''} />
              {socketOnline ? 'Connected' : 'Reconnecting…'}
            </small>
          </div>

          <button 
            className="icon-button" 
            onClick={onLogout} 
            title="Log out"
          >
            <LogOut size={18} />
          </button>
        </header>

        <div className="search-box">
          <Search size={17} />
          <input 
            value={search} 
            onChange={event => setSearch(event.target.value)} 
            placeholder="Search by username" 
          />
        </div>

        <div className="sidebar-scroll">
          {!search.trim() && connectionRequests.length > 0 && <>
            <div className="section-title">
              <span>CONNECT REQUESTS</span>
              <span>{connectionRequests.length}</span>
            </div>

            <div className="request-list">
              {connectionRequests.map(user => <div className="request-row" key={user.id}>
                <span className="avatar">
                  <GroupPicture 
                    token={token} 
                    mediaId={user.profile_media_id ?? null} 
                    fallback={avatar(user.username)} 
                  />
                </span>

                <span className="chat-label">
                  <strong>{user.username}</strong>
                  <small>Wants to connect</small>
                </span>

                <button 
                  type="button" 
                  className="request-action accept" 
                  disabled={Boolean(connectionBusy)} 
                  onClick={() => respondToConnectRequest(user, 'accept')} 
                  aria-label={`Accept ${user.username}'s connect request`} 
                  title="Accept"
                >
                  <UserCheck size={16} />
                </button>

                <button 
                  type="button" 
                  className="request-action reject" 
                  disabled={Boolean(connectionBusy)} 
                  onClick={() => respondToConnectRequest(user, 'reject')} 
                  aria-label={`Decline ${user.username}'s connect request`} 
                  title="Decline"
                >
                  <UserX size={16} />
                </button>
              </div>)}
            </div>
          </>}

          <div className="section-title">
            <span>{search.trim() ? 'SEARCH RESULTS' : 'MESSAGES'}</span>
            <span>{search.trim() ? searchResults.length : conversations.length}</span>
          </div>

          <div className="chat-list">
            {(search.trim() ? searchResults : conversations).map(user => {
              const target: ChatTarget = { kind: 'direct', id: user.id, name: user.username, online: user.online, lastSeen: user.last_seen, profileMediaId: user.profile_media_id }
              const count = unread[chatKey(target)] ?? 0
              if (search.trim() && user.connection_status !== 'connected') {
                return <div className="connection-result" key={user.id}>
                  <span className="avatar"><GroupPicture token={token} mediaId={user.profile_media_id ?? null} fallback={avatar(user.username)} /><i className={user.online ? 'online' : ''} /></span>
                  <span className="chat-label"><strong>{user.username}</strong><small>{user.connection_status === 'pending_outgoing' ? 'Request sent' : user.connection_status === 'pending_incoming' ? 'Sent you a request' : 'Not connected'}</small></span>
                  {user.connection_status === 'pending_outgoing'
                    ? <button type="button" className="connect-button pending" disabled>REQUESTED</button>
                    : user.connection_status === 'pending_incoming'
                      ? <div className="inline-request-actions"><button type="button" className="request-action accept" disabled={Boolean(connectionBusy)} onClick={() => respondToConnectRequest(user, 'accept')} aria-label={`Accept ${user.username}'s connect request`}><Check size={15} /></button><button type="button" className="request-action reject" disabled={Boolean(connectionBusy)} onClick={() => respondToConnectRequest(user, 'reject')} aria-label={`Decline ${user.username}'s connect request`}><X size={15} /></button></div>
                      : <button type="button" className="connect-button" disabled={Boolean(connectionBusy)} onClick={() => sendConnectRequest(user)}><UserPlus size={14} /> CONNECT</button>}
                </div>
              }
              return <button key={user.id} className={selected?.kind === 'direct' && selected.id === user.id ? 'active' : ''} onClick={() => selectChat(target)}>
                <span className="avatar"><GroupPicture token={token} mediaId={user.profile_media_id ?? null} fallback={avatar(user.username)} /><i className={user.online ? 'online' : ''} /></span>
                <span className="chat-label"><strong>{user.username}</strong><small>{user.online ? 'Online' : user.last_seen ? 'Offline' : 'Start a conversation'}</small></span>
                {count > 0 && <b className="unread">{count}</b>}
              </button>
            })}
            {search.trim() && searching && <p className="empty-list">Searching…</p>}
            {search.trim() && !searching && !searchResults.length && <p className="empty-list">No users found.</p>}
            {!search.trim() && !conversations.length && <p className="empty-list">No conversations yet. Search for someone to get started.</p>}
          </div>
          <div className="section-title"><span>GROUPS</span><button onClick={() => setShowGroupModal(true)} title="Create group"><Plus size={15} /></button></div>
          <div className="chat-list">
            {groups.map(group => {
              const target = groupTarget(group)
              const count = unread[chatKey(target)] ?? 0
              return <button key={group.id} className={selected?.kind === 'group' && selected.id === group.id ? 'active' : ''} onClick={() => selectChat(target)}>
                <span className="avatar group"><GroupPicture token={token} mediaId={group.profile_media_id} fallback={<Hash size={20} />} /></span>
                <span className="chat-label"><strong>{group.name}</strong><small>{group.member_count} members</small></span>
                {count > 0 && <b className="unread">{count}</b>}
              </button>
            })}
          </div>
        </div>
        <footer className="profile-card">
          <span className="avatar"><GroupPicture token={token} mediaId={currentUser.profile_media_id ?? null} fallback={avatar(currentUser.username)} /><i className="online" /></span>
          <span><strong>{currentUser.username}</strong><small>Available</small></span>
          <button type="button" className="profile-menu-button" onClick={() => setShowAccountSettings(true)} aria-label="Open account settings" title="Account settings"><MoreVertical size={18} /></button>
        </footer>
      </aside>
  )
}