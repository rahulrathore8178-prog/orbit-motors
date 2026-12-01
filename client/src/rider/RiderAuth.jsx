import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  RiderApiError, clearTokens, hasStoredSession, riderApi, setSessionExpiredHandler, storeTokens,
} from './riderApi'

const RiderAuthContext = createContext(null)
export const useRider = () => useContext(RiderAuthContext)

export function RiderAuthProvider({ children }) {
  const [serviceman, setServiceman] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setSessionExpiredHandler(() => setServiceman(null))
    if (!hasStoredSession()) {
      setReady(true)
      return
    }
    riderApi
      .me()
      .then((d) => setServiceman(d.serviceman))
      .catch((err) => {
        // A dropped connection shouldn't sign the rider out; only a rejected session does.
        if (err instanceof RiderApiError && err.status === 401) clearTokens()
      })
      .finally(() => setReady(true))
  }, [])

  const acceptSession = useCallback(({ serviceman: next, tokens }) => {
    storeTokens(tokens)
    setServiceman(next)
  }, [])

  const refresh = useCallback(async () => {
    const d = await riderApi.me()
    setServiceman(d.serviceman)
    return d.serviceman
  }, [])

  const logout = useCallback(async () => {
    const token = localStorage.getItem('om_rider_refresh')
    if (token) await riderApi.logout(token).catch(() => {})
    clearTokens()
    setServiceman(null)
  }, [])

  const value = useMemo(
    () => ({ serviceman, setServiceman, ready, acceptSession, refresh, logout }),
    [serviceman, ready, acceptSession, refresh, logout],
  )
  return <RiderAuthContext.Provider value={value}>{children}</RiderAuthContext.Provider>
}
