
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import {
  Mic,
  Paperclip,
  Send,
  Smile,
  Square,
  X
} from 'lucide-react'

import type { ChatTarget } from '../types'
import type { useComposer } from '../hooks/useComposer'

import EmojiPickerPanel from './EmojiPickerPanel'

import '../css/emoji-picker.css'

type Props = Pick<
  ReturnType<typeof useComposer>,
  | 'text'
  | 'setText'
  | 'file'
  | 'setFile'
  | 'clearAttachment'
  | 'recording'
  | 'recordingSeconds'
  | 'sending'
  | 'fileInput'
  | 'sendMessage'
  | 'startVoiceRecording'
  | 'stopVoiceRecording'
> & {
  selected: ChatTarget
}

export default function MessageComposer({
  selected,
  text,
  setText,
  file,
  setFile,
  clearAttachment,
  recording,
  recordingSeconds,
  sending,
  fileInput,
  sendMessage,
  startVoiceRecording,
  stopVoiceRecording
}: Props) {

  const [emojiOpen, setEmojiOpen] = useState(false)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const pickerRef = useRef<HTMLDivElement>(null)
  const emojiButtonRef = useRef<HTMLButtonElement>(null)

  const pendingCaret = useRef<number | null>(null)


  // Close the picker when clicking outside it.

  useEffect(() => {
    if (!emojiOpen) return

    function handleOutsideClick(event: PointerEvent) {
      const target = event.target

      if (!(target instanceof Node)) return

      if (
        !pickerRef.current?.contains(target) &&
        !emojiButtonRef.current?.contains(target)
      ) {
        setEmojiOpen(false)
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setEmojiOpen(false)
        emojiButtonRef.current?.focus()
      }
    }

    document.addEventListener(
      'pointerdown',
      handleOutsideClick
    )

    document.addEventListener(
      'keydown',
      handleEscape
    )

    return () => {
      document.removeEventListener(
        'pointerdown',
        handleOutsideClick
      )

      document.removeEventListener(
        'keydown',
        handleEscape
      )
    }

  }, [emojiOpen])


  // Restore the cursor after React updates the textarea.

  useLayoutEffect(() => {
    const position = pendingCaret.current

    if (position === null) return

    pendingCaret.current = null

    const textarea = textareaRef.current

    if (textarea) {
      textarea.focus()
      textarea.setSelectionRange(position, position)
    }

  }, [text, emojiOpen])


  // Insert the emoji at the current cursor position.

  function insertEmoji(emoji: string) {
    const textarea = textareaRef.current

    const start = textarea?.selectionStart ?? text.length
    const end = textarea?.selectionEnd ?? text.length

    const nextText =
      text.slice(0, start) +
      emoji +
      text.slice(end)

    pendingCaret.current = start + emoji.length

    setText(nextText)
    setEmojiOpen(false)
  }


  return (
    <div className="composer-container">

      {emojiOpen && !recording && (
        <div
          ref={pickerRef}
          id="composer-emoji-picker"
          className="composer-emoji-popover"
          aria-label="Emoji picker"
        >
          <EmojiPickerPanel onSelect={insertEmoji} />
        </div>
      )}

      <form
        className="composer"
        onSubmit={event => {
          setEmojiOpen(false)
          sendMessage(event)
        }}
      >

        {file && (
          <div className="selected-file">
            <Paperclip size={15} />

            <span>{file.name}</span>

            <button
              type="button"
              onClick={clearAttachment}
              aria-label="Remove attachment"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {recording && (
          <div className="voice-recording">
            <i />

            <span>
              Recording {Math.floor(recordingSeconds / 60)}:
              {String(recordingSeconds % 60).padStart(2, '0')}
            </span>

            <small>Tap stop to send</small>
          </div>
        )}

        <div className="composer-row">

          <input
            ref={fileInput}
            type="file"
            hidden
            onChange={event =>
              setFile(event.target.files?.[0] ?? null)
            }
          />

          <button
            type="button"
            className="icon-button"
            disabled={recording}
            onClick={() => fileInput.current?.click()}
            title="Attach file"
            aria-label="Attach file"
          >
            <Paperclip size={20} />
          </button>

          <textarea
            ref={textareaRef}
            disabled={recording}
            value={text}
            onChange={event => setText(event.target.value)}
            onKeyDown={event => {
              if (
                event.key === 'Enter' &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault()
                event.currentTarget.form?.requestSubmit()
              }
            }}
            placeholder={
              recording
                ? 'Recording voice note…'
                : `Message ${selected.name}`
            }
            rows={1}
          />

          <button
            ref={emojiButtonRef}
            type="button"
            className={`icon-button emoji-button ${
              emojiOpen ? 'active' : ''
            }`}
            disabled={recording || sending}
            onClick={() =>
              setEmojiOpen(current => !current)
            }
            aria-label="Choose emoji"
            aria-expanded={emojiOpen}
            aria-controls={
              emojiOpen
                ? 'composer-emoji-picker'
                : undefined
            }
            title="Emoji"
          >
            <Smile size={20} />
          </button>

          {recording ? (
            <button
              type="button"
              className="send-button voice-button recording"
              disabled={sending}
              onClick={stopVoiceRecording}
              aria-label="Stop and send voice note"
              title="Stop and send voice note"
            >
              <Square size={16} fill="currentColor" />
            </button>

          ) : text.trim() || file ? (
            <button
              type="submit"
              className="send-button"
              disabled={sending}
              aria-label="Send"
              title="Send"
            >
              <Send size={19} />
            </button>

          ) : (
            <button
              type="button"
              className="send-button voice-button"
              disabled={sending}
              onClick={() => {
                setEmojiOpen(false)
                startVoiceRecording()
              }}
              aria-label="Record voice note"
              title="Record voice note"
            >
              <Mic size={20} />
            </button>
          )}

        </div>
      </form>
    </div>
  )
}
