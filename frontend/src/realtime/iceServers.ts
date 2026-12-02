export function iceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [{ urls: import.meta.env.VITE_STUN_URL ?? 'stun:stun.l.google.com:19302' }]
  if (import.meta.env.VITE_TURN_URL) servers.push({
    urls: import.meta.env.VITE_TURN_URL,
    username: import.meta.env.VITE_TURN_USERNAME,
    credential: import.meta.env.VITE_TURN_CREDENTIAL,
  })
  return servers
}