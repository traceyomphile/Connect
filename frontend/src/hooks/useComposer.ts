
import { useEffect, useRef, useState } from 'react'
import type { FormEvent, RefObject } from 'react'
import type { ChatTarget, Message } from '../types'
import { errorMessage } from '../utils/errors'
import { chatKey, VOICE_NOTE_CONTENT } from '../utils/chat'
import { sendChatMessage } from '../services/messageService'
import { useVoiceRecorder } from './useVoiceRecorder'

export function useComposer(
  token: string,
  selected: ChatTarget | null,
  selectedRef: RefObject<ChatTarget | null>,
  append: (message: Message) => void,
  refresh: () => Promise<void>,
  notify: (text: string) => void
) {
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [sending, setSending] = useState(false)

  const busy = useRef(false)
  const fileInput = useRef<HTMLInputElement>(null)

  function clearAttachment(): void {
    setFile(null)

    if (fileInput.current) {
      fileInput.current.value = ''
    }
  }

  async function send(
    chat: ChatTarget,
    content: string,
    attachment: File | null,
    clearDraft: boolean
  ) {
    if (busy.current) return

    busy.current = true
    setSending(true)

    try {
      const message = await sendChatMessage(
        token,
        chat,
        content,
        attachment
      )

      append(message)

      if (
        clearDraft &&
        selectedRef.current &&
        chatKey(selectedRef.current) === chatKey(chat)
      ) {
        setText('')
        clearAttachment()
      }

      void refresh()

    } catch (error) {
      notify(errorMessage(error))

    } finally {
      busy.current = false
      setSending(false)
    }
  }

  const voice = useVoiceRecorder(file => {
    const chat = selectedRef.current

    if (chat) {
      void send(chat, VOICE_NOTE_CONTENT, file, false)
    }
  }, notify)

  const cancelRecording = voice.cancel

  useEffect(() => {
    if (!selected) cancelRecording()
  }, [selected, cancelRecording])

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const chat = selectedRef.current

    if (
      !chat ||
      (!text.trim() && !file) ||
      voice.recording ||
      voice.requesting
    ) return

    void send(chat, text.trim(), file, true)
  }

  function resetDraft() {
    voice.cancel()
    setText('')
    clearAttachment()
  }

  function startVoiceRecording() {
    if (selectedRef.current && !busy.current) {
      void voice.start()
    }
  }

  return {
    text,
    setText,
    file,
    setFile,
    clearAttachment,
    sending: sending || voice.requesting,
    fileInput,
    sendMessage,
    recording: voice.recording,
    recordingSeconds: voice.recordingSeconds,
    startVoiceRecording,
    stopVoiceRecording: voice.stop,
    resetDraft
  }
}
