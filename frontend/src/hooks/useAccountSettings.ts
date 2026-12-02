import { useState } from 'react'
import type { FormEvent } from 'react'

import { usersApi } from '../api/users'
import { mediaApi } from '../api/media'
import type { AuthUser } from '../types'

import { errorMessage } from '../utils/errors'

export function useAccountSettings(token: string, currentUser: AuthUser, onSessionUpdated: (token: string, user: AuthUser) => void, onAccountDeleted: () => void, onNotice: (text: string) => void) {
  const [username, setUsername] = useState(currentUser.username)
  const [dateOfBirth, setDateOfBirth] = useState(currentUser.date_of_birth ?? '')
  const [timeFormat, setTimeFormat] = useState<'12' | '24'>(currentUser.time_format ?? '12')
  const [picture, setPicture] = useState<File | null>(null)
  const [removePicture, setRemovePicture] = useState(false)
  const [usernamePassword, setUsernamePassword] = useState('')
  const [showUsernamePassword, setShowUsernamePassword] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteConfirmation, setDeleteConfirmation] = useState('')
  const [showDeletePassword, setShowDeletePassword] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const usernameChanged = username.trim() !== currentUser.username
  const today = new Date().toISOString().slice(0, 10)

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (savingProfile) return
    setSavingProfile(true)
    try {
      let profileMediaId: number | null | undefined
      if (picture) {
        if (!picture.type.startsWith('image/')) throw new Error('Profile picture must be an image.')
        profileMediaId = (await mediaApi.upload(token, picture)).id
      } else if (removePicture) {
        profileMediaId = null
      }
      const result = await usersApi.updateAccount(token, {
        username: username.trim(),
        date_of_birth: dateOfBirth || null,
        time_format: timeFormat,
        ...(usernameChanged ? { current_password: usernamePassword } : {}),
        ...(profileMediaId !== undefined ? { profile_media_id: profileMediaId } : {}),
      })
      setPicture(null)
      setRemovePicture(false)
      setUsernamePassword('')
      onSessionUpdated(result.access_token, result.user)
      onNotice('Account settings saved.')
    } catch (error) { onNotice(errorMessage(error)) }
    finally { setSavingProfile(false) }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (savingPassword) return
    if (newPassword !== confirmPassword) {
      onNotice('New passwords do not match.')
      return
    }
    setSavingPassword(true)
    try {
      await usersApi.changePassword(token, currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      onNotice('Password changed successfully.')
    } catch (error) { onNotice(errorMessage(error)) }
    finally { setSavingPassword(false) }
  }

  async function deleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (deleting || deleteConfirmation !== 'DELETE') return
    setDeleting(true)
    try {
      await usersApi.deleteAccount(token, deletePassword)
      onAccountDeleted()
    } catch (error) {
      onNotice(errorMessage(error))
      setDeleting(false)
    }
  }

  return { username, setUsername, dateOfBirth, setDateOfBirth, timeFormat, setTimeFormat, picture, setPicture, removePicture, setRemovePicture, usernamePassword, setUsernamePassword, showUsernamePassword, setShowUsernamePassword, currentPassword, setCurrentPassword, newPassword, setNewPassword, confirmPassword, setConfirmPassword, showCurrentPassword, setShowCurrentPassword, showNewPassword, setShowNewPassword, savingProfile, savingPassword, showDeleteConfirmation, setShowDeleteConfirmation, deletePassword, setDeletePassword, deleteConfirmation, setDeleteConfirmation, showDeletePassword, setShowDeletePassword, deleting, usernameChanged, today, saveProfile, savePassword, deleteAccount }
}