import { Navigate, Route, Routes } from 'react-router-dom'
import { RiderAuthProvider } from './RiderAuth'
import RiderLayout from './RiderLayout'
import RiderLogin from './RiderLogin'
import RiderRegister from './RiderRegister'
import SetPassword from './SetPassword'
import Dashboard from './Dashboard'
import Jobs from './Jobs'
import JobDetail from './JobDetail'
import Leaves from './Leaves'
import Profile from './Profile'
import Wallet from './Wallet'

// Mounted at /rider/* and deliberately independent of the customer site (no catalog, navbar or footer).
export default function RiderApp() {
  return (
    <RiderAuthProvider>
      <Routes>
        <Route path="/rider/login" element={<RiderLogin />} />
        <Route path="/rider/register" element={<RiderRegister />} />
        <Route path="/rider/set-password" element={<SetPassword />} />
        <Route path="/rider" element={<RiderLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="jobs" element={<Jobs />} />
          <Route path="jobs/:jobId" element={<JobDetail />} />
          <Route path="leaves" element={<Leaves />} />
          <Route path="wallet" element={<Wallet />} />
          <Route path="profile" element={<Profile />} />
        </Route>
        <Route path="*" element={<Navigate to="/rider" replace />} />
      </Routes>
    </RiderAuthProvider>
  )
}