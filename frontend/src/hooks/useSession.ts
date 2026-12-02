import { useCallback, useEffect, useState } from 'react'
import { authApi } from '../api/auth'
import type { AuthUser } from '../types'

const TOKEN_KEY = 'w3shuo_token'
export function useSession() {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY) ?? '')
  const [user, setUser] = useState<AuthUser | null>(null)
  const [checking, setChecking] = useState(Boolean(token))
  const logout = useCallback(() => { sessionStorage.removeItem(TOKEN_KEY); setToken(''); setUser(null); setChecking(false) }, [])
  const onAuthenticated = useCallback((nextToken: string, nextUser: AuthUser) => {
    sessionStorage.setItem(TOKEN_KEY, nextToken); setToken(nextToken); setUser(nextUser); setChecking(false)
  }, [])
  useEffect(() => {
    if (!token) return
    let cancelled = false
    void authApi.me(token).then(nextUser => { if (!cancelled) setUser(nextUser) }).catch(() => { if (!cancelled) logout() }).finally(() => { if (!cancelled) setChecking(false) })
    return () => { cancelled = true }
  }, [token, logout])
  return { token, user, checking, onAuthenticated, logout }
}