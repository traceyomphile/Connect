
import { useRef, useState } from 'react'

export function useAudioPlayback(
  onError: (message: string) => void
) {
  const audioRef = useRef<HTMLAudioElement>(null)

  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  const progress = duration > 0
    ? Math.min((currentTime / duration) * 100, 100)
    : 0

  async function togglePlayback() {
    const audio = audioRef.current

    if (!audio || failed) return

    if (!audio.paused) {
      audio.pause()
      return
    }

    try {
      if (audio.ended) {
        audio.currentTime = 0
      }

      await audio.play()
    } catch {
      setPlaying(false)
      onError('Could not play this voice note.')
    }
  }

  function seek(time: number) {
    const audio = audioRef.current

    if (
      !audio ||
      duration <= 0 ||
      !Number.isFinite(time)
    ) return

    const nextTime = Math.max(
      0,
      Math.min(time, duration)
    )

    try {
      audio.currentTime = nextTime
      setCurrentTime(nextTime)
    } catch {
      onError('Could not seek through this voice note.')
    }
  }

  function updateTime(audio: HTMLAudioElement) {
    setCurrentTime(
      Number.isFinite(audio.currentTime)
        ? audio.currentTime
        : 0
    )
  }

  function updateDuration(audio: HTMLAudioElement) {
    if (
      Number.isFinite(audio.duration) &&
      audio.duration > 0
    ) {
      setDuration(audio.duration)
    }
  }

  function handleMetadata(audio: HTMLAudioElement) {
    updateDuration(audio)
    updateTime(audio)
  }

  function handleEnded(audio: HTMLAudioElement) {
    setPlaying(false)
    updateTime(audio)

    // Some recorded audio has no duration metadata
    // until playback reaches the end.
    if (
      !Number.isFinite(audio.duration) &&
      Number.isFinite(audio.currentTime)
    ) {
      setDuration(audio.currentTime)
    }
  }

  function handleError() {
    setPlaying(false)
    setReady(false)
    setFailed(true)

    onError('Unable to load this voice note.')
  }

  return {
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
    handleReady: () => setReady(true),
    handlePlay: () => setPlaying(true),
    handlePause: () => setPlaying(false)
  }
}
