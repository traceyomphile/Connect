import { useCallback, useEffect, useRef, useState } from 'react'
import { socketUrl } from '../realtime/socket'
import type { SocketEvent } from '../types'

export function useSocket(token: string, onEvent: (event: SocketEvent) => void) {
  const [online, setOnline] = useState(false)
  const socketRef = useRef<WebSocket | null>(null)
  const handler = useRef(onEvent)
  useEffect(() => { handler.current = onEvent }, [onEvent])
  const send = useCallback((event: object) => {
    const socket = socketRef.current
    if (socket?.readyState !== WebSocket.OPEN) return false
    try {
      socket.send(JSON.stringify(event))
      return true
    } catch {
      return false
    }
  }, [])
  useEffect(() => {
    let disposed = false
    let timer: number | undefined
    let socket: WebSocket | null = null
    function connect() {
      if (disposed) return
      setOnline(false)
      const active = new WebSocket(socketUrl(token))
      socket = active
      socketRef.current = active
      active.onopen = () => { if (!disposed) setOnline(true) }
      active.onclose = () => {
        if (disposed) return
        setOnline(false)
        handler.current({ type: 'socket_disconnected' })
        timer = window.setTimeout(connect, 2000)
      }
      active.onmessage = raw => {
        if (disposed) return
        try {
          const event: unknown = JSON.parse(raw.data)
          if (event && typeof event === 'object' && 'type' in event && typeof event.type === 'string') handler.current(event as SocketEvent)
        } catch (error) { console.warn('Invalid socket event', error) }
      }
    }
    connect()
    return () => {
      disposed = true
      window.clearTimeout(timer)
      socket?.close()
      socketRef.current = null
    }
  }, [token])
  return { online, send }
}