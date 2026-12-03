// src/admin/AdminAuthContext.jsx
// Admin sign-in state. Completely separate from the customer auth (redux) so the two never interfere.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../../api'

const AdminAuthContext = createContext(null)
export const useAdminAuth = () => useContext(AdminAuthContext)

export function AdminAuthProvider({ children }) {
    const [admin, setAdmin] = useState(null)
    const [ready, setReady] = useState(false)

    // Restore the session on load.
    useEffect(() => {
        let alive = true
        api.admin
            .me()
            .then((r) => alive && setAdmin(r.user))
            .catch(() => { })
            .finally(() => alive && setReady(true))
        return () => {
            alive = false
        }
    }, [])

    // api.js fires this when any admin request comes back 401 (session expired / revoked).
    useEffect(() => {
        const onExpired = () => setAdmin(null)
        window.addEventListener('admin:unauthorized', onExpired)
        return () => window.removeEventListener('admin:unauthorized', onExpired)
    }, [])

    const login = useCallback(async (body) => {
        const { user } = await api.admin.login(body)
        setAdmin(user)
    }, [])

    const register = useCallback(async (body) => {
        const { user } = await api.admin.register(body)
        setAdmin(user)
    }, [])

    const logout = useCallback(async () => {
        await api.admin.logout().catch(() => { })
        setAdmin(null)
    }, [])

    const value = useMemo(() => ({ admin, ready, login, register, logout }), [admin, ready, login, register, logout])
    return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>
}