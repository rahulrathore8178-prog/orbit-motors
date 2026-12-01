import { createContext, useContext, useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { api } from './api'
import AuthModal from './components/AuthModal'
import { setUser, clearUser, setReady, selectUser, selectReady } from './redux/slices/authSlice'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const dispatch = useDispatch()
  const user = useSelector(selectUser)
  const ready = useSelector(selectReady)
  const [modal, setModal] = useState(null) // null | 'login' | 'register'

  useEffect(() => {
    api
      .me()
      .then((r) => dispatch(setUser(r.user)))
      .catch(() => { })
      .finally(() => dispatch(setReady(true)))
  }, [dispatch])

  const authenticate = (call) => async (body) => {
    const { user } = await call(body)
    dispatch(setUser(user))
    setModal(null)
  }

  const value = {
    user,
    ready,
    openAuth: (mode = 'login') => setModal(mode),
    login: authenticate(api.login),
    register: authenticate(api.register),
    logout: async () => {
      await api.logout().catch(() => { })
      dispatch(clearUser())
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