
import { Mic, Play, Pause, LoaderCircle } from 'lucide-react'

import { useMediaSource } from '../hooks/useMediaSource'
import { useAudioPlayback } from '../hooks/useAudioPlayback'
import { formatAudioTime } from '../utils/datetime'

interface Props {
  token: string
  mediaId: number
  onError: (text: string) => void
}

interface AudioControlsProps {
  source: string
  onError: (text: string) => void
}

function AudioControls({
  source,
  onError
}: AudioControlsProps) {
  const {
    audioRef,
    playing,
    currentTime,
    duration,
    progress,
    ready,
    failed,
    togglePlayback,
    seek,
    updateTime,
    updateDuration,
    handleMetadata,
    handleEnded,
    handleError,
    handleReady,
    handlePlay,
    handlePause
  } = useAudioPlayback(onError)

  return (
    <div className="voice-note">

      <audio
        ref={audioRef}
        src={source}
        preload="metadata"
        onLoadedMetadata={event =>
          handleMetadata(event.currentTarget)
        }
        onDurationChange={event =>
          updateDuration(event.currentTarget)
        }
        onTimeUpdate={event =>
          updateTime(event.currentTarget)
        }
        onCanPlay={handleReady}
        onPlay={handlePlay}
        onPause={handlePause}
        onEnded={event =>
          handleEnded(event.currentTarget)
        }
        onError={handleError}
      />

      <button
        type="button"
        className="voice-play-button"
        onClick={() => void togglePlayback()}
        disabled={failed}
        aria-label={playing
          ? 'Pause voice note'
          : 'Play voice note'
        }
        title={playing ? 'Pause' : 'Play'}
      >
        {playing ? (
          <Pause size={19} fill="currentColor" />
        ) : (
          <Play size={19} fill="currentColor" />
        )}
      </button>

      <div className="voice-track">

        <input
          type="range"
          className="voice-progress"
          min={0}
          max={duration || 1}
          step={0.01}
          value={Math.min(currentTime, duration)}
          disabled={duration <= 0 || failed}
          onChange={event =>
            seek(Number(event.target.value))
          }
          aria-label="Voice note playback position"
          aria-valuetext={formatAudioTime(currentTime)}
          style={{
            background: `linear-gradient(
              to right,
              var(--voice-progress-fill) ${progress}%,
              var(--voice-progress-track) ${progress}%
            )`
          }}
        />

        <div className="voice-time">
          <span>{formatAudioTime(currentTime)}</span>

          {failed ? (
            <span role="status">Unavailable</span>
          ) : (
            <span>
              {duration > 0
                ? formatAudioTime(duration)
                : '--:--'}
            </span>
          )}
        </div>

      </div>

      <div className="voice-note-icon">
        {ready || failed ? (
          <Mic size={18} />
        ) : (
          <LoaderCircle
            size={18}
            className="voice-note-spinner"
            aria-label="Loading audio"
          />
        )}
      </div>

    </div>
  )
}

export default function VoiceNotePlayer({
  token,
  mediaId,
  onError
}: Props) {
  const source = useMediaSource(
    token,
    mediaId,
    onError
  )

  if (!source) {
    return (
      <div className="voice-note voice-note-loading">
        <LoaderCircle
          size={18}
          className="voice-note-spinner"
        />

        <span>Loading voice note…</span>
      </div>
    )
  }

  return (
    <AudioControls
      key={source}
      source={source}
      onError={onError}
    />
  )
}
