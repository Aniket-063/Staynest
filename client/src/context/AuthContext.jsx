import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'
import api from '../services/api'

const AuthContext = createContext(null)
const SESSION_CHECK_INTERVAL_MS = 60 * 1000

export function AuthProvider({ children }) {
  // A cached profile is not proof that the account/session is still valid.
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => localStorage.getItem('staynest-token'))
  const [authLoading, setAuthLoading] = useState(() =>
    Boolean(localStorage.getItem('staynest-token'))
  )
  const validationInFlight = useRef(false)

  const logout = useCallback(() => {
    setUser(null)
    setToken(null)
    setAuthLoading(false)
    localStorage.removeItem('staynest-user')
    localStorage.removeItem('staynest-token')
  }, [])

  const validateSession = useCallback(async () => {
    const storedToken = localStorage.getItem('staynest-token')

    if (!storedToken) {
      setUser(null)
      setToken(null)
      setAuthLoading(false)
      localStorage.removeItem('staynest-user')
      return false
    }

    // Focus and interval events can fire close together.
    if (validationInFlight.current) return false
    validationInFlight.current = true

    try {
      const { data } = await api.get('/auth/me')
      const currentUser = {
        id: data._id || data.id,
        name: data.name,
        email: data.email,
        avatar: data.avatar || '',
        isHost: Boolean(data.isHost),
      }

      setUser(currentUser)
      setToken(storedToken)
      localStorage.setItem('staynest-user', JSON.stringify(currentUser))
      setAuthLoading(false)
      return true
    } catch (error) {
      if (error.response?.status === 401) {
        // Invalid/expired JWT or an account that has been deleted.
        localStorage.removeItem('staynest-user')
        localStorage.removeItem('staynest-token')
        setUser(null)
        setToken(null)
      }
      // For temporary network/5xx failures, do not log out a valid session.
      setAuthLoading(false)
      return false
    } finally {
      validationInFlight.current = false
    }
  }, [])

  useEffect(() => {
    if (!token) {
      setAuthLoading(false)
      return undefined
    }

    // Validate immediately after a refresh or when a new token is set.
    validateSession()

    // Re-check while the application remains open.
    const intervalId = window.setInterval(
      validateSession,
      SESSION_CHECK_INTERVAL_MS
    )
    const handleFocus = () => validateSession()
    window.addEventListener('focus', handleFocus)

    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener('focus', handleFocus)
    }
  }, [token, validateSession])

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password })
    setUser(data.user)
    setToken(data.token)
    setAuthLoading(false)
    localStorage.setItem('staynest-user', JSON.stringify(data.user))
    localStorage.setItem('staynest-token', data.token)
    return data
  }, [])

  const setAuth = useCallback((userData, tokenData) => {
    setUser(userData)
    setToken(tokenData)
    setAuthLoading(false)
    localStorage.setItem('staynest-user', JSON.stringify(userData))
    localStorage.setItem('staynest-token', tokenData)
  }, [])

  return (
    <AuthContext.Provider value={{
      user,
      token,
      authLoading,
      login,
      logout,
      setAuth,
      validateSession,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
