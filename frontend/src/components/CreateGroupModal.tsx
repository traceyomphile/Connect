import { useCreateGroup } from '../hooks/useCreateGroup'

import { X } from 'lucide-react'

import type { User } from '../types'
import { avatar } from '../utils/chat'

export default function CreateGroupModal({ users, token, onClose, onCreated, onError }: { users: User[]; token: string; onClose: () => void; onCreated: () => void; onError: (text: string) => void }) {
  const { name, setName, members, setMembers, busy, submit } = useCreateGroup(token, onCreated, onError)
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <form className="modal-card" onSubmit={submit}>
      <header><div><p className="eyebrow">NEW SPACE</p><h2>Create a group</h2></div><button type="button" className="icon-button" onClick={onClose}><X size={20} /></button></header>
      <label htmlFor="groupName">Group name</label><input id="groupName" value={name} onChange={event => setName(event.target.value)} minLength={3} maxLength={60} placeholder="e.g. Project team" required />
      <label>Add members</label><div className="member-picker">{users.map(user => <label key={user.id}><input type="checkbox" checked={members.includes(user.username)} onChange={() => setMembers(current => current.includes(user.username) ? current.filter(name => name !== user.username) : [...current, user.username])} /><span className="avatar">{avatar(user.username)}</span><span>{user.username}</span></label>)}</div>
      <button className="primary-button" disabled={busy}>{busy ? 'CREATING…' : 'CREATE GROUP'}</button>
    </form>
  </div>
}