import { useEffect, useState } from 'react'
import { riderApi } from './riderApi'

const IDLE = { status: 'idle', at: null, error: '' }
const PUSH_EVERY_MS = 60_000 // backend treats positions older than 5 minutes as stale

/** While the rider is active, keeps the server's latest position fresh. */
export function useLocationSharing(active) {
  const [state, setState] = useState(IDLE)

  useEffect(() => {
    if (!active) return undefined
    if (!navigator.geolocation) {
      setState({ status: 'error', at: null, error: 'This device cannot share location.' })
      return undefined
    }

    let cancelled = false
    const push = () =>
      navigator.geolocation.getCurrentPosition(
        async ({ coords }) => {
          try {
            await riderApi.setLocation(coords.latitude, coords.longitude)
            if (!cancelled) setState({ status: 'sharing', at: new Date(), error: '' })
          } catch (err) {
            if (!cancelled) setState({ status: 'error', at: null, error: err.message })
          }
        },
        (err) => {
          if (cancelled) return
          const error = err.code === 1 ? 'Location permission is blocked. Allow it in your browser settings.' : 'Could not get your location.'
          setState({ status: 'error', at: null, error })
        },
        { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
      )

    push()
    const timer = setInterval(push, PUSH_EVERY_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [active])

  return active ? state : IDLE
}

/** One-off position for stamping a photo; resolves to null instead of failing. */
export const currentPosition = () =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      () => resolve(null),
      { timeout: 4000, maximumAge: 60_000 },
    )
  })
