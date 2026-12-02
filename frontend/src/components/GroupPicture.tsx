import type { ReactNode } from 'react'
import { useMediaSource } from '../hooks/useMediaSource'

export default function GroupPicture({ token, mediaId, fallback, onError }: {
  token: string
  mediaId: number | null
  fallback: ReactNode
  onError?: (text: string) => void
}) {
  const source = useMediaSource(token, mediaId, onError)
  return source ? <img className="group-picture" src={source} alt="" /> : <>{fallback}</>
}