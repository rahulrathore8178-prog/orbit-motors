import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth'

export const homeFor = {
    customer: '/home',
    rider: '/rider',
    admin: '/admin',
}

// Only logged-in users with an allowed role may see the children.
export default function ProtectedRoute({ roles, children }) {
    const { user, ready } = useAuth()
    if (!ready) return null
    if (!user) return <Navigate to="/" replace />
    if (roles && !roles.includes(user.role)) {
        return <Navigate to={homeFor[user.role] ?? '/'} replace />
    }
    return children
}

// For the public landing page: logged-in users get sent to their own home.
export function GuestOnly({ children }) {
    const { user, ready } = useAuth()
    if (!ready) return null
    const target = user && homeFor[user.role]
    return target ? <Navigate to={target} replace /> : children
}