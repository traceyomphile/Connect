import { Fragment, useEffect, useRef } from 'react'

import { ArrowDownToLine, MessageCircleMore } from 'lucide-react'

import { errorMessage } from '../utils/errors'

import type { AuthUser, ChatTarget, Message } from '../types'
import { avatar, VOICE_NOTE_CONTENT } from '../utils/chat'
import { displayTime, calendarDay, displayMessageDate } from '../utils/datetime'

import VoiceNotePlayer from './VoiceNotePlayer'
import CallHistoryCard from './CallHistoryCard'
import MessageTicks from './MessageTicks'
import { downloadAttachment } from '../services/mediaService'

interface Props { token: string; currentUser: AuthUser; selected: ChatTarget; messages: Message[]; loadingChat: boolean; setToast: (text: string) => void }
export default function MessageList({ token, currentUser, selected, messages, loadingChat, setToast }: Props) {
  const messageAreaRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const messageArea = messageAreaRef.current
    if (!messageArea) return

    // Scroll only the conversation container. scrollIntoView() can also move
    // the browser viewport, which previously pushed the app off-screen.
    const frame = window.requestAnimationFrame(() => {
      messageArea.scrollTop = messageArea.scrollHeight
    })

    return () => window.cancelAnimationFrame(frame)
  }, [messages])
  return (
          <div ref={messageAreaRef} className="message-area">
            {loadingChat ? <div className="message-loader"><i /><span>Loading conversation…</span></div> : !messages.length ? <div className="conversation-empty"><MessageCircleMore size={38} /><h3>No messages yet</h3><p>Start the conversation. A suspiciously empty chat deserves fixing.</p></div> : messages.map((message, index) => {
              const mine = message.sender === currentUser.username
              const startsNewDay = index === 0 || calendarDay(messages[index - 1].created_at) !== calendarDay(message.created_at)
              const previous = messages[index - 1]
              const showSender = selected.kind === 'group' && !mine && (
                startsNewDay || previous?.is_system || previous?.sender !== message.sender
              )
              return <Fragment key={message.id}>
                {startsNewDay && <div className="date-separator"><span>{displayMessageDate(message.created_at)}</span></div>}
                {message.is_system
                  ? <div className="system-message" role="status">{message.content}</div>
                  : <article className={`message-row ${mine ? 'mine' : ''}`}>
                    {!mine && selected.kind === 'group' && <span className="message-avatar">{avatar(message.sender)}</span>}
                    <div className="bubble-wrap">{showSender && <small className="sender-name">{message.sender}</small>}<div className="message-bubble">
                      {message.call
                        ? <CallHistoryCard call={message.call} mine={mine} timeFormat={currentUser.time_format ?? '12'} />
                        : message.media_id && message.content === VOICE_NOTE_CONTENT
                        ? <VoiceNotePlayer token={token} mediaId={message.media_id} onError={setToast} />
                        : <>{message.content && <p>{message.content}</p>}{message.media_id && <button className="attachment" onClick={() => downloadAttachment(token, message.media_id!).catch(error => setToast(errorMessage(error)))}><ArrowDownToLine size={18} /><span><strong>Attachment</strong><small>Click to download</small></span></button>}</>}
                      <div className="message-meta">
                        <time>{displayTime(message.created_at, currentUser.time_format ?? '12')}</time>
                        {mine && <MessageTicks status={selected.kind === 'direct' ? message.delivery_status ?? 'sent' : 'sent'} />}
                      </div>
                    </div></div>
                  </article>}
              </Fragment>
            })}
            <div aria-hidden="true" />
          </div>
  )
}