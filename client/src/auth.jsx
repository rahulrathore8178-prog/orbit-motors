import { createContext, useContext, useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { api } from './api'
import { setUser, clearUser, setReady, selectUser, selectReady } from './redux/slices/authSlice'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const dispatch = useDispatch()
  const user = useSelector(selectUser)
  const ready = useSelector(selectReady)

  useEffect(() => {
    api
      .me()
      .then((r) => dispatch(setUser(r.user)))
      .catch(() => { })
      .finally(() => dispatch(setReady(true)))
  }, [dispatch])

  const value = {
    user,
    ready,

    // Kept so any leftover openAuth() call still lands on the login page.
    openAuth: () => window.location.assign('/login'),

    // Customer: phone + OTP
    requestOtp: (phone) => api.requestOtp(phone),
    verifyOtp: async (phone, code) => {
      const r = await api.verifyOtp(phone, code)
      if (r.user) dispatch(setUser(r.user)) // existing customer: signed in
      return r // { isNew: true, phone } means: continue to registration
    },
    register: async (body) => {
      const { user } = await api.registerCustomer(body)
      dispatch(setUser(user))
    },

    // Staff: email + password
    staffLogin: async (body) => {
      const { user } = await api.login(body)
      dispatch(setUser(user))
    },

    logout: async () => {
      await api.logout().catch(() => { })
      dispatch(clearUser())
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}