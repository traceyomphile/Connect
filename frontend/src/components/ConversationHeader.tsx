import { ArrowLeft, MoreVertical, Phone, UsersRound, Video } from 'lucide-react'

import type { ChatTarget } from '../types'
import { avatar, type GroupTarget } from '../utils/chat'

import GroupPicture from './GroupPicture'

interface Props { token: string; selected: ChatTarget; setShowMobileSidebar: (value: boolean) => void; setManageGroup: (group: GroupTarget) => void; startCall: (peer: string, kind: 'audio' | 'video') => void }
export default function ConversationHeader({ token, selected, setShowMobileSidebar, setManageGroup, startCall }: Props) {
  return (
          <header className="conversation-header">
            <button className="mobile-back" onClick={() => setShowMobileSidebar(true)}><ArrowLeft size={20} /></button>
            <span className={`avatar ${selected.kind === 'group' ? 'group' : ''}`}>{selected.kind === 'group' ? <GroupPicture token={token} mediaId={selected.profileMediaId} fallback={<UsersRound size={20} />} /> : <GroupPicture token={token} mediaId={selected.profileMediaId ?? null} fallback={avatar(selected.name)} />}{selected.kind === 'direct' && <i className={selected.online ? 'online' : ''} />}</span>
            <div><strong>{selected.name}</strong><small>{selected.kind === 'group' ? selected.description || `${selected.memberCount} members` : selected.online ? 'Online now' : 'Offline'}</small></div>
            <span className="header-spacer" />
            {selected.kind === 'group' && <button className="icon-button" onClick={() => setManageGroup(selected)} aria-label="Open group menu" title="Group menu"><MoreVertical size={20} /></button>}
            {selected.kind === 'direct' && <>
              <button className="icon-button" disabled={!selected.online} onClick={() => startCall(selected.name, 'audio')} aria-label="Audio call" title={selected.online ? 'Audio call' : 'User is offline'}><Phone size={19} /></button>
              <button className="icon-button" disabled={!selected.online} onClick={() => startCall(selected.name, 'video')} aria-label="Video call" title={selected.online ? 'Video call' : 'User is offline'}><Video size={20} /></button>
            </>}
          </header>
  )
}