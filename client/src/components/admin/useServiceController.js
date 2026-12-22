import { useEffect, useState } from 'react'
import { api } from '../../api'

export function useServiceController() {
    const [services, setServices] = useState(null)
    const [error, setError] = useState('')

    const load = () => api.admin.services().then(setServices).catch((e) => setError(e.message))
    useEffect(() => { load() }, [])

    const replace = (updated) => setServices((list) => list.map((s) => (s.key === updated.key ? updated : s)))

    const save = async (key, data) => {
        if (key) replace(await api.admin.updateService(key, data))
        else {
            await api.admin.addService(data)
            await load()
        }
    }

    const remove = async (key) => {
        setError('')
        try {
            await api.admin.removeService(key)
            setServices((list) => list.filter((s) => s.key !== key))
        } catch (e) {
            setError(e.message)
        }
    }

    return { services, error, save, remove, replace }
}