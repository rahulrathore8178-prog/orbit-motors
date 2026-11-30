import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api'
import { SERVICE_IMAGES } from './data'

export const CatalogContext = createContext(null)
export const useCatalog = () => useContext(CatalogContext)

// Display estimate only; the server recalculates the real price on booking.
export const priceFor = (service, car) => Math.round(service.price * car.multiplier)

export function useCatalogData() {
  const [state, setState] = useState({ catalog: null, error: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let ignore = false
    Promise.all([api.services(), api.cars(), api.config()])
      .then(([services, cars, config]) => {
        if (ignore) return
        setState({
          error: null,
          catalog: {
            ...config,
            services: services.map((s) => ({ ...s, id: s.key, image: SERVICE_IMAGES[s.key] })),
            cars: cars.map((c) => ({ ...c, id: c.key })),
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
  return { ...state, refresh }
}
