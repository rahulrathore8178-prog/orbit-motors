import { createContext, useContext, useEffect, useState } from 'react'
import { api } from './api'
import AuthModal from './components/AuthModal'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const [modal, setModal] = useState(null) // null | 'login' | 'register'

  useEffect(() => {
    api
      .me()
      .then((r) => setUser(r.user))
      .catch(() => {})
      .finally(() => setReady(true))
  }, [])

  const authenticate = (call) => async (body) => {
    const { user } = await call(body)
    setUser(user)
    setModal(null)
  }

  const value = {
    user,
    ready,
    openAuth: (mode = 'login') => setModal(mode),
    login: authenticate(api.login),
    register: authenticate(api.register),
    logout: async () => {
      await api.logout().catch(() => {})
      setUser(null)
    },
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
      {modal && (
        <AuthModal mode={modal} setMode={setModal} onClose={() => setModal(null)} onLogin={value.login} onRegister={value.register} />
      )}
    </AuthContext.Provider>
  )
}
