import { useCallback, useEffect, useRef, useState } from 'react'
import { messagesApi } from '../api/messages'
import { errorMessage } from '../utils/errors'
import { belongsToChat, chatKey, mergeMessages, applyReceipt, type GroupTarget } from '../utils/chat'
import type { ChatTarget, Message, MessageReceipt, User } from '../types'

export function useConversation(token: string, username: string, notify: (text: string) => void, refreshContacts: () => Promise<void>) {
  const [selected, setSelected] = useState<ChatTarget | null>(null)
  const selectedRef = useRef<ChatTarget | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [loadingChat, setLoadingChat] = useState(false)
  const [unread, setUnread] = useState<Record<string, number>>({})
  const historyVersion = useRef(0)
  const [manageGroup, setManageGroup] = useState<GroupTarget | null>(null)
  useEffect(() => { selectedRef.current = selected }, [selected])
  useEffect(() => () => { historyVersion.current += 1 }, [token])
  const markSeen = useCallback((name: string) => {
    void messagesApi.markDirectSeen(token, name).then(() => refreshContacts()).catch(() => {})
  }, [token, refreshContacts])
  useEffect(() => {
    const markVisible = () => {
      const chat = selectedRef.current
      if (document.visibilityState === 'visible' && chat?.kind === 'direct') markSeen(chat.name)
    }
    document.addEventListener('visibilitychange', markVisible)
    return () => document.removeEventListener('visibilitychange', markVisible)
  }, [markSeen])

  async function selectChat(chat: ChatTarget) {
    const version = ++historyVersion.current
    selectedRef.current = chat
    setSelected(chat)
    setMessages([])
    setUnread(previous => ({ ...previous, [chatKey(chat)]: 0 }))
    setLoadingChat(true)
    try {
      const history = chat.kind === 'direct' ? await messagesApi.directHistory(token, chat.name) : await messagesApi.groupHistory(token, chat.id)
      if (version !== historyVersion.current) return
      setMessages(previous => mergeMessages(previous, history))
      if (chat.kind === 'direct' && document.visibilityState === 'visible') markSeen(chat.name)
    } catch (error) { if (version === historyVersion.current) notify(errorMessage(error)) }
    finally { if (version === historyVersion.current) setLoadingChat(false) }
  }

  async function refreshDirectHistory() {
    const chat = selectedRef.current
    if (chat?.kind !== 'direct') return
    const version = historyVersion.current
    try {
      const history = await messagesApi.directHistory(token, chat.name)
      if (version !== historyVersion.current) return
      setMessages(previous => mergeMessages(previous, history))
      if (document.visibilityState === 'visible') markSeen(chat.name)
    } catch (error) {
      if (version === historyVersion.current) notify(errorMessage(error))
    }
  }

  function appendMessage(message: Message) {
    const active = selectedRef.current
    if (active && belongsToChat(message, active)) setMessages(previous => mergeMessages(previous, [message]))
  }

  function receiveMessage(message: Message, users: User[]) {
    const active = selectedRef.current
    if (active && belongsToChat(message, active)) {
      appendMessage(message)
      if (document.visibilityState === 'visible' && active.kind === 'direct' && message.sender === active.name) markSeen(active.name)
    } else if (message.sender !== username && message.call?.status !== 'missed') {
      const sender = users.find(item => item.username === message.sender)
      const key = message.group_id !== null ? `group:${message.group_id}` : `direct:${sender?.id ?? message.sender}`
      setUnread(previous => ({ ...previous, [key]: (previous[key] ?? 0) + 1 }))
    }
  }

  function receiveReceipt(receipt: MessageReceipt) {
    setMessages(previous => applyReceipt(previous, receipt, username))
  }

  function removeGroup(groupId: number) {
    setManageGroup(current => current?.id === groupId ? null : current)
    if (selectedRef.current?.kind === 'group' && selectedRef.current.id === groupId) {
      ++historyVersion.current
      selectedRef.current = null
      setSelected(null)
      setMessages([])
      setLoadingChat(false)
    }
  }
  return { selected, setSelected, selectedRef, messages, loadingChat, unread, manageGroup, setManageGroup, selectChat, refreshDirectHistory, appendMessage, receiveMessage, receiveReceipt, removeGroup }
}