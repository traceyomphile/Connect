import { useGroupSettings } from '../hooks/useGroupSettings'

import { Camera, Crown, Search, Shield, ShieldOff, UserMinus, UserPlus, UsersRound, X } from 'lucide-react'

import type { AuthUser, User } from '../types'
import { avatar, type GroupTarget } from '../utils/chat'

import GroupPicture from './GroupPicture'

export default function ManageGroupMembersModal({ group, currentUser, candidates, token, onClose, onChanged, onError }: {
  group: GroupTarget
  currentUser: AuthUser
  candidates: User[]
  token: string
  onClose: () => void
  onChanged: (group: GroupTarget) => void
  onError: (text: string) => void
}) {
  const { name, setName, description, setDescription, picture, setPicture, removePicture, setRemovePicture, query, setQuery, loading, saving, busyUser, isOwner, isAdmin, currentMembers, pastMembers, available, saveDetails, addMember, removeMember, toggleAdmin } = useGroupSettings(group, currentUser, candidates, token, onChanged, onError)
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <section className="modal-card group-settings" role="dialog" aria-modal="true" aria-label={`Settings for ${group.name}`}>
      <header><div><p className="eyebrow">GROUP MENU</p><h2>{group.name}</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={20} /></button></header>

      <form className="group-details-form" onSubmit={saveDetails}>
        <div className="group-photo-editor">
          <span className="group-photo-preview"><GroupPicture token={token} mediaId={removePicture ? null : group.profileMediaId} fallback={<UsersRound size={30} />} onError={onError} /></span>
          <div><strong>Group picture</strong><small>{picture ? picture.name : group.profileMediaId && !removePicture ? 'Current picture' : 'No picture selected'}</small></div>
          {isAdmin && <label className="photo-action"><Camera size={17} /><span>Choose</span><input type="file" accept="image/*" onChange={event => { setPicture(event.target.files?.[0] ?? null); setRemovePicture(false) }} /></label>}
          {isAdmin && group.profileMediaId && !removePicture && <button type="button" className="text-action danger" onClick={() => { setPicture(null); setRemovePicture(true) }}>Remove</button>}
        </div>
        <label htmlFor="editGroupName">Group name</label>
        <input id="editGroupName" value={name} onChange={event => setName(event.target.value)} minLength={3} maxLength={60} disabled={!isAdmin} required />
        <label htmlFor="groupDescription">Description</label>
        <textarea id="groupDescription" value={description} onChange={event => setDescription(event.target.value)} maxLength={500} disabled={!isAdmin} placeholder="What is this group about?" rows={3} />
        {isAdmin ? <button className="primary-button compact" disabled={saving}>{saving ? 'SAVING…' : 'SAVE GROUP DETAILS'}</button> : <p className="member-note">Only group admins can edit the group details.</p>}
      </form>

      <div className="member-heading"><span>Current members</span><b>{currentMembers.length}</b></div>
      <div className="group-member-list">
        {loading ? <p className="empty-list">Loading members…</p> : currentMembers.map(member => <div className="group-member-row" key={member.id}>
          <span className="avatar">{avatar(member.username)}<i className={member.online ? 'online' : ''} /></span>
          <span><strong>{member.username}</strong><small>{member.id === group.creatorId ? 'Owner' : member.role === 'admin' ? 'Admin' : member.online ? 'Member · Online' : 'Member · Offline'}</small></span>
          {member.id === group.creatorId && <Crown className="owner-mark" size={17} aria-label="Group owner" />}
          {isOwner && member.id !== group.creatorId && <button type="button" className={`member-action ${member.role === 'admin' ? 'demote' : 'promote'}`} disabled={Boolean(busyUser)} onClick={() => toggleAdmin(member)} aria-label={member.role === 'admin' ? `Revoke admin rights from ${member.username}` : `Make ${member.username} an admin`} title={member.role === 'admin' ? 'Revoke admin rights' : 'Make admin'}>{member.role === 'admin' ? <ShieldOff size={17} /> : <Shield size={17} />}</button>}
          {isOwner && member.id !== group.creatorId && <button type="button" className="member-action remove" disabled={Boolean(busyUser)} onClick={() => removeMember(member)} aria-label={`Remove ${member.username}`} title="Remove member"><UserMinus size={17} /></button>}
        </div>)}
      </div>

      {isAdmin && <>
        <label htmlFor="memberSearch">Add a member</label>
        <div className="member-search"><Search size={16} /><input id="memberSearch" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search by username" /></div>
        <div className="group-member-list available-members">
          {available.map(user => <div className="group-member-row" key={user.id}>
            <span className="avatar">{avatar(user.username)}<i className={user.online ? 'online' : ''} /></span>
            <span><strong>{user.username}</strong><small>{user.online ? 'Online' : 'Offline'}</small></span>
            <button type="button" className="member-action add" disabled={Boolean(busyUser)} onClick={() => addMember(user)} aria-label={`Add ${user.username}`} title="Add member"><UserPlus size={17} /></button>
          </div>)}
          {!available.length && <p className="empty-list">{query ? 'No matching users available.' : 'No additional connections are available to add.'}</p>}
        </div>
      </>}

      <div className="member-heading past-heading"><span>Past members</span><b>{pastMembers.length}</b></div>
      <div className="group-member-list past-members">
        {pastMembers.map(member => <div className="group-member-row" key={member.id}>
          <span className="avatar past">{avatar(member.username)}</span>
          <span><strong>{member.username}</strong><small>{member.left_at ? `Left ${new Date(member.left_at).toLocaleDateString()}` : 'No longer a member'}</small></span>
        </div>)}
        {!loading && !pastMembers.length && <p className="empty-list">No past members.</p>}
      </div>
    </section>
  </div>
}