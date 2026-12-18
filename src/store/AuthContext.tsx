import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { authApi, authErrorMessage, type Account } from '../api/auth'

interface AuthState {
  user: Account | null
  loading: boolean
  sessionError: string | null
  login(username: string, password: string): Promise<void>
  register(username: string, password: string): Promise<void>
  logout(): Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Account | null>(null)
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    void authApi.current(controller.signal)
      .then((account) => {
        if (!controller.signal.aborted) setUser(account)
      })
      .catch((error) => {
        if (!controller.signal.aborted) setSessionError(authErrorMessage(error))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  async function login(username: string, password: string) {
    setUser(await authApi.login({ username, password }))
    setSessionError(null)
  }

  async function register(username: string, password: string) {
    setUser(await authApi.register({ username, password }))
    setSessionError(null)
  }

  async function logout() {
    await authApi.logout()
    setUser(null)
    setSessionError(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, sessionError, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used in AuthProvider')
  return auth
}
