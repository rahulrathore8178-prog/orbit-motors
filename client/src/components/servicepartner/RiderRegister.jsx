import { Navigate } from 'react-router-dom'

// Registration lives on the public "Become a service partner" page (it needs the city list).
export default function RiderRegister() {
    return <Navigate to="/become-a-service-partner" replace />
}