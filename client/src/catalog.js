import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api'

export const CatalogContext = createContext(null)
export const useCatalog = () => useContext(CatalogContext)

// Display estimate only; the server recalculates the real price on booking.
export const priceFor = (service, category) => service.prices?.[String(category).toLowerCase()] ?? null

export function useCatalogData() {
  const [state, setState] = useState({ catalog: null, error: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let ignore = false
    Promise.all([api.services(), api.categories(), api.config()])
      .then(([services, categories, config]) => {
        if (ignore) return
        setState({
          error: null,
          catalog: {
            ...config,
            services: services.map((s) => ({ ...s, id: s.key })),
            categories,
          },
        })
      })
      .catch((e) => !ignore && setState({ catalog: null, error: e.message }))
    return () => {
      ignore = true
    }
  }, [attempt])

  const retry = useCallback(() => {
    setState({ catalog: null, error: null })
    setAttempt((a) => a + 1)
  }, [])

  return { ...state, retry }
}

export function useSlots(city, date) {
  const [state, setState] = useState({ slots: null, loading: true, error: false })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let ignore = false
    setState((s) => ({ ...s, loading: true, error: false }))
    api
      .slots(date, city)
      .then((slots) => !ignore && setState({ slots, loading: false, error: false }))
      .catch(() => !ignore && setState((s) => ({ ...s, loading: false, error: true })))
    return () => {
      ignore = true
    }
  }, [city, date, tick])

  const refresh = useCallback(() => setTick((t) => t + 1), [])

  // Keep open/closed slots in step with the clock.
  useEffect(() => {
    const id = setInterval(refresh, 60_000)
    return () => clearInterval(id)
  }, [refresh])

  return { ...state, refresh }
}
