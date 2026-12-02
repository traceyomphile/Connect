import { useCallback, useEffect, useRef, useState } from 'react'
import { connectionsApi } from '../api/connections'
import { groupsApi } from '../api/groups'
import { usersApi } from '../api/users'
import { errorMessage } from '../utils/errors'
import type { ConnectionRequest, Group, User } from '../types'

export function useContacts(token: string, setToast: (text: string) => void) {
  const [conversations, setConversations] = useState<User[]>([])
  const [searchResults, setSearchResults] = useState<User[]>([])
  const [connectionRequests, setConnectionRequests] = useState<ConnectionRequest[]>([])
  const [groupCandidates, setGroupCandidates] = useState<User[]>([])
  const [searching, setSearching] = useState(false)
  const [groups, setGroups] = useState<Group[]>([])
  const [search, setSearch] = useState('')
  const [connectionBusy, setConnectionBusy] = useState('')
  const contactsVersion = useRef(0)
  const invalidateContacts = useCallback(() => { ++contactsVersion.current }, [])
  const loadContacts = useCallback(async () => {
    const version = ++contactsVersion.current
    try {
      const [people, rooms, candidates, requests] = await Promise.all([
        connectionsApi.conversations(token),
        groupsApi.groups(token),
        connectionsApi.contacts(token),
        connectionsApi.connectionRequests(token),
      ])
      if (version !== contactsVersion.current) return
      setConversations(people)
      setGroups(rooms)
      setGroupCandidates(candidates)
      setConnectionRequests(requests)
    } catch (error) { if (version === contactsVersion.current) setToast(errorMessage(error)) }
  }, [token, setToast])

  useEffect(() => {
    const timeout = window.setTimeout(() => { void loadContacts() }, 0)
    const interval = window.setInterval(loadContacts, 30_000)
    return () => {
      invalidateContacts()
      window.clearTimeout(timeout)
      window.clearInterval(interval)
    }
  }, [loadContacts, invalidateContacts])

  useEffect(() => {
    const query = search.trim()
    let cancelled = false
    const timeout = window.setTimeout(async () => {
      if (cancelled) return

      if (!query) {
        setSearchResults([])
        setSearching(false)
        return
      }

      setSearching(true)
      try {
        const results = await usersApi.users(token, query)
        if (!cancelled) setSearchResults(results)
      } catch (error) {
        if (!cancelled) setToast(errorMessage(error))
      } finally {
        if (!cancelled) setSearching(false)
      }
    }, query ? 250 : 0)

    return () => {
      cancelled = true
      window.clearTimeout(timeout)
    }
  }, [search, token, setToast])

  async function sendConnectRequest(user: User) {
    if (connectionBusy) return
    setConnectionBusy(user.username)
    try {
      await connectionsApi.sendConnectionRequest(token, user.username)
      setSearchResults(previous => previous.map(item => item.id === user.id ? { ...item, connection_status: 'pending_outgoing' } : item))
      setToast(`Connect request sent to ${user.username}.`)
    } catch (error) { setToast(errorMessage(error)) }
    finally { setConnectionBusy('') }
  }

  async function respondToConnectRequest(user: User, action: 'accept' | 'reject') {
    if (connectionBusy) return
    setConnectionBusy(user.username)
    try {
      await connectionsApi.respondToConnectionRequest(token, user.username, action)
      setConnectionRequests(previous => previous.filter(request => request.id !== user.id))
      setSearchResults(previous => previous.map(item => item.id === user.id ? { ...item, connection_status: action === 'accept' ? 'connected' : 'none' } : item))
      setToast(action === 'accept' ? `You are now connected with ${user.username}.` : `Connect request from ${user.username} declined.`)
      await loadContacts()
    } catch (error) { setToast(errorMessage(error)) }
    finally { setConnectionBusy('') }
  }
  return { conversations, searchResults, setSearchResults, connectionRequests, groupCandidates, searching, groups, setGroups, search, setSearch, connectionBusy, loadContacts, sendConnectRequest, respondToConnectRequest }
}