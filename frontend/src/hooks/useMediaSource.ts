import { useEffect, useState } from 'react'
import { mediaApi } from '../api/media'
import { errorMessage } from '../utils/errors'

export function useMediaSource(token: string, mediaId: number | null, onError?: (text: string) => void) {
  const [result, setResult] = useState<{ token: string; id: number; url: string } | null>(null)
  useEffect(() => {
    if (mediaId === null) return
    let cancelled = false
    let url = ''
    void mediaApi.download(token, mediaId).then(({ blob }) => {
      if (cancelled) return
      url = URL.createObjectURL(blob)
      setResult({ token, id: mediaId, url })
    }).catch(error => { if (!cancelled) onError?.(errorMessage(error)) })
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url) }
  }, [token, mediaId, onError])
  return result && result.token === token && result.id === mediaId ? result.url : ''
}