
import { X } from 'lucide-react'

import { useCreateGroup } from '../hooks/useCreateGroup'
import type { User } from '../types'
import { avatar } from '../utils/chat'

import GroupPicture from './GroupPicture'

interface Props {
  users: User[]
  token: string
  onClose: () => void
  onCreated: () => void
  onError: (text: string) => void
}

export default function CreateGroupModal({
  users,
  token,
  onClose,
  onCreated,
  onError
}: Props) {
  const {
    name,
    setName,
    members,
    setMembers,
    busy,
    submit
  } = useCreateGroup(token, onCreated, onError)

  return (
    <div
      className="modal-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <form className="modal-card" onSubmit={submit}>

        <header>
          <div>
            <p className="eyebrow">NEW SPACE</p>
            <h2>Create a group</h2>
          </div>

          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </header>

        <label htmlFor="groupName">Group name</label>

        <input
          id="groupName"
          value={name}
          onChange={event => setName(event.target.value)}
          minLength={3}
          maxLength={60}
          placeholder="e.g. Project team"
          required
        />

        <label>Add members</label>

        <p className="member-note">
          You can only add people you are connected with.
        </p>

        <div className="member-picker">

          {users.length === 0 ? (
            <p className="empty-list">
              You have no connections yet.
              Connect with someone to add them to a group.
            </p>
          ) : (
            users.map(user => (
              <label key={user.id}>

                <input
                  type="checkbox"
                  checked={members.includes(user.username)}
                  disabled={busy}
                  onChange={() =>
                    setMembers(current =>
                      current.includes(user.username)
                        ? current.filter(
                            name => name !== user.username
                          )
                        : [...current, user.username]
                    )
                  }
                />

                <span className="avatar">
                  <GroupPicture
                    token={token}
                    mediaId={user.profile_media_id ?? null}
                    fallback={avatar(user.username)}
                  />

                  <i className={user.online ? 'online' : ''} />
                </span>

                <span>{user.username}</span>

              </label>
            ))
          )}

        </div>

        <button
          type="submit"
          className="primary-button"
          disabled={busy}
        >
          {busy ? 'CREATING…' : 'CREATE GROUP'}
        </button>

      </form>
    </div>
  )
}
