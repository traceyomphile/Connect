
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

  return (
    <form className="composer" onSubmit={sendMessage}>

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
        >
          <Paperclip size={20} />
        </button>

        <textarea
          disabled={recording}
          value={text}
          onChange={event => setText(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey) {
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
          type="button"
          className="icon-button decorative"
          disabled={recording}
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
            onClick={startVoiceRecording}
            aria-label="Record voice note"
            title="Record voice note"
          >
            <Mic size={20} />
          </button>
        )}

      </div>
    </form>
  )
}
