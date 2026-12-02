import { request, ApiError } from './http'
import { API_URL } from '../config'

export const mediaApi = {
  upload: (token: string, file: File) => {
    const data = new FormData()
    data.append('file', file)
    return request<{ id: number; filename: string }>('/api/media', { method: 'POST', body: data }, token)
  },
  download: async (token: string, mediaId: number) => {
    const response = await fetch(`${API_URL}/api/media/${mediaId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!response.ok) throw new ApiError('Could not download the attachment.', response.status)
    const disposition = response.headers.get('content-disposition') ?? ''
    const encoded = disposition.match(/filename\*=utf-8''([^;]+)/i)?.[1]
    const basic = disposition.match(/filename="?([^";]+)"?/i)?.[1]
    let filename = basic ?? `attachment-${mediaId}`
    if (encoded) { try { filename = decodeURIComponent(encoded) } catch { /* use fallback */ } }
    return { blob: await response.blob(), filename }
  },
}