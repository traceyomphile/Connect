import { useState, useEffect, useRef } from 'react'
import type { FormEvent } from 'react'
import { authApi } from '../api/auth'
import type { AuthUser } from '../types'
import { errorMessage } from '../utils/errors'

export function useAuthForm(onAuthenticated: (token: string, user: AuthUser) => void) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const successTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(successTimer.current), [])
  const [notice, setNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(null)

  useEffect(() => {
    if (!notice || notice.type === 'success') return
    const id = window.setTimeout(() => setNotice(null), 2200)
    return () => clearTimeout(id)
  }, [notice])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || notice?.type === 'success') return
    setNotice(null)
    const data = new FormData(event.currentTarget)
    const username = String(data.get('username') ?? '').trim()
    const password = String(data.get('password') ?? '')
    if (mode === 'signup' && password !== String(data.get('confirmPassword') ?? '')) {
      setNotice({ type: 'error', text: 'Passwords do not match.' })
      return
    }
    setBusy(true)
    try {
      const result = mode === 'login' ? await authApi.login(username, password) : await authApi.register(username, password)
      setNotice({ type: 'success', text: mode === 'login' ? 'Welcome back.' : 'Account created.' })
      successTimer.current = window.setTimeout(() => onAuthenticated(result.access_token, result.user), 350)
    } catch (error) {
      setNotice({ type: 'error', text: errorMessage(error) })
    } finally { setBusy(false) }
  }

  return { mode, setMode, busy, showPassword, setShowPassword, showConfirmPassword, setShowConfirmPassword, notice, setNotice, submit }
}