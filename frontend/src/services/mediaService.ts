import { mediaApi } from '../api/media'

export async function downloadAttachment(token: string, mediaId: number) {
  const { blob, filename } = await mediaApi.download(token, mediaId)
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}