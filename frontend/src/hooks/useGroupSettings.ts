import { useState, useCallback, useEffect } from 'react'
import type { FormEvent } from 'react'
import { groupsApi } from '../api/groups'

import { mediaApi } from '../api/media'
import type { AuthUser, User, GroupMember } from '../types'
import { groupTarget, type GroupTarget } from '../utils/chat'
import { errorMessage } from '../utils/errors'

export function useGroupSettings(group: GroupTarget, currentUser: AuthUser, candidates: User[], token: string, onChanged: (group: GroupTarget) => void, onError: (text: string) => void) {
  const [members, setMembers] = useState<GroupMember[]>([])
  const [name, setName] = useState(group.name)
  const [description, setDescription] = useState(group.description)
  const [picture, setPicture] = useState<File | null>(null)
  const [removePicture, setRemovePicture] = useState(false)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [busyUser, setBusyUser] = useState('')
  const isOwner = currentUser.id === group.creatorId
  const isAdmin = group.role === 'admin'

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setName(group.name)
      setDescription(group.description)
    }, 0)
    return () => { window.clearTimeout(timer) }
  }, [group.id, group.name, group.description])

  const refreshMembers = useCallback(async () => {
    setLoading(true)
    try { setMembers(await groupsApi.groupMembers(token, group.id)) }
    catch (error) { onError(errorMessage(error)) }
    finally { setLoading(false) }
  }, [group.id, onError, token])

  useEffect(() => {
    const timer = window.setTimeout(() => { void refreshMembers() }, 0)
    return () => { window.clearTimeout(timer) }
  }, [refreshMembers])

  const currentMembers = members.filter(member => member.membership_status === 'current')
  const pastMembers = members.filter(member => member.membership_status === 'past')
  const currentNames = new Set(currentMembers.map(member => member.username.toLowerCase()))
  const available = candidates.filter(candidate => (
    !currentNames.has(candidate.username.toLowerCase()) &&
    candidate.username.toLowerCase().includes(query.trim().toLowerCase())
  ))

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isAdmin || saving) return
    setSaving(true)
    try {
      let profileMediaId: number | null | undefined
      if (picture) {
        if (!picture.type.startsWith('image/')) throw new Error('Group profile picture must be an image.')
        profileMediaId = (await mediaApi.upload(token, picture)).id
      } else if (removePicture) {
        profileMediaId = null
      }
      const updated = await groupsApi.updateGroup(token, group.id, {
        name: name.trim(),
        description: description.trim(),
        ...(profileMediaId !== undefined ? { profile_media_id: profileMediaId } : {}),
      })
      setPicture(null)
      setRemovePicture(false)
      onChanged(groupTarget(updated))
    } catch (error) { onError(errorMessage(error)) }
    finally { setSaving(false) }
  }

  async function addMember(user: User) {
    setBusyUser(user.username)
    try {
      const result = await groupsApi.addGroupMember(token, group.id, user.username)
      await refreshMembers()
      onChanged({ ...group, memberCount: result.member_count })
      setQuery('')
    } catch (error) { onError(errorMessage(error)) }
    finally { setBusyUser('') }
  }

  async function removeMember(member: GroupMember) {
    setBusyUser(member.username)
    try {
      const result = await groupsApi.removeGroupMember(token, group.id, member.username)
      await refreshMembers()
      onChanged({ ...group, memberCount: result.member_count })
    } catch (error) { onError(errorMessage(error)) }
    finally { setBusyUser('') }
  }

  async function toggleAdmin(member: GroupMember) {
    setBusyUser(member.username)
    try {
      const result = await groupsApi.setGroupAdmin(token, group.id, member.username, member.role !== 'admin')
      setMembers(current => current.map(item => item.id === member.id ? { ...item, role: result.role } : item))
    } catch (error) { onError(errorMessage(error)) }
    finally { setBusyUser('') }
  }

  return { name, setName, description, setDescription, picture, setPicture, removePicture, setRemovePicture, query, setQuery, loading, saving, busyUser, isOwner, isAdmin, currentMembers, pastMembers, available, saveDetails, addMember, removeMember, toggleAdmin }
}