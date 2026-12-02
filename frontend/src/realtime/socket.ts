import { API_URL } from '../config'

export function socketUrl(token: string): string {
  const url = new URL(API_URL || window.location.origin, window.location.origin)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.pathname = '/ws'
  url.search = new URLSearchParams({ token }).toString()
  return url.toString()
}