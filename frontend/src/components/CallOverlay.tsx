
import { useEffect, useRef } from 'react'
import { Mic, Phone, PhoneOff, Video } from 'lucide-react'

import type { CallKind } from '../types'
import { avatar } from '../utils/chat'
import GroupPicture from './GroupPicture'

interface Props {
  token: string
  profileMediaId: number | null

  call: {
    status: 'incoming' | 'calling' | 'connecting' | 'active'
    peer: string
    kind: CallKind
  }

  localStream: MediaStream | null
  remoteStream: MediaStream | null

  onAccept: () => void
  onReject: () => void
  onEnd: () => void
}

export default function CallOverlay({
  token,
  profileMediaId,
  call,
  localStream,
  remoteStream,
  onAccept,
  onReject,
  onEnd
}: Props) {
  const localVideo = useRef<HTMLVideoElement>(null)
  const remoteVideo = useRef<HTMLVideoElement>(null)
  const remoteAudio = useRef<HTMLAudioElement>(null)

  useEffect(() => {
    if (localVideo.current) {
      localVideo.current.srcObject = localStream
    }
  }, [localStream])

  useEffect(() => {
    if (remoteVideo.current) {
      remoteVideo.current.srcObject = remoteStream
    }

    if (remoteAudio.current) {
      remoteAudio.current.srcObject = remoteStream
    }
  }, [remoteStream])

  const label =
    call.status === 'incoming'
      ? `Incoming ${call.kind} call`
      : call.status === 'active'
        ? 'Connected'
        : call.status === 'calling'
          ? 'Calling…'
          : 'Connecting…'

  const showAvatar =
    call.kind === 'audio' ||
    call.status !== 'active' ||
    !remoteStream

  return (
    <div className="call-overlay">

      <div className={`call-stage ${call.kind}`}>

        {call.kind === 'video' && (
          <>
            <video
              ref={remoteVideo}
              autoPlay
              playsInline
              className="remote-video"
            />

            <video
              ref={localVideo}
              autoPlay
              playsInline
              muted
              className="local-video"
            />
          </>
        )}

        {showAvatar && (
          <div className="call-avatar">

            <GroupPicture
              token={token}
              mediaId={profileMediaId}
              fallback={
                <span>{avatar(call.peer)}</span>
              }
            />

            <div className="audio-rings" />

          </div>
        )}

        {call.kind === 'audio' && (
          <audio
            ref={remoteAudio}
            autoPlay
          />
        )}

        <div className="call-info">

          <small>{label}</small>

          <h2>{call.peer}</h2>

          <p>
            {call.kind === 'video' ? (
              <>
                <Video size={16} />
                Video call
              </>
            ) : (
              <>
                <Mic size={16} />
                Audio call
              </>
            )}
          </p>

        </div>

        <div className="call-actions">

          {call.status === 'incoming' ? (
            <>
              <button
                type="button"
                className="answer"
                onClick={onAccept}
                aria-label="Accept call"
              >
                <Phone size={24} />
              </button>

              <button
                type="button"
                className="hangup"
                onClick={onReject}
                aria-label="Reject call"
              >
                <PhoneOff size={24} />
              </button>
            </>
          ) : (
            <button
              type="button"
              className="hangup"
              onClick={onEnd}
              aria-label="End call"
            >
              <PhoneOff size={24} />
            </button>
          )}

        </div>

      </div>

    </div>
  )
}
