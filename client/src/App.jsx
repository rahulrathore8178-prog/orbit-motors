import { useEffect, useRef, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './auth'
import { CatalogContext, useCatalogData, useSlots } from './catalog'
import { addDays } from './dates'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Services from './components/Services'
import { StepsStrip, TrustStrip } from './components/Strips'
import HowItWorks from './components/HowItWorks'
import BookingGate from './components/BookingGate'
import MyBookings from './components/MyBookings'
import Admin from './components/admin/Admin'
import { Reviews, Banner, Footer } from './components/Footer'
import CustomerHome from './components/customer/CustomerHome'
import RiderApp from './rider/RiderApp'
import ProtectedRoute, { GuestOnly } from './utils/ProtectedRoute'
import BecomePartner from './components/servicepartner/BecomePartner'
import Login from './components/customer/Login'
import Register from './components/customer/Register'
import LiveService from './components/customer/LiveService'
import WalletPage from './components/customer/WalletPage'
import { LoaderScreen } from './components/OrbitalLoader'

const blankBooking = (catalog, user) => ({
  carId: catalog.cars.some((c) => c.id === 'creta') ? 'creta' : catalog.cars[0]?.id,
  serviceId: catalog.services.some((s) => s.id === 'deep') ? 'deep' : catalog.services[0]?.id,
  slotId: 's4',
  date: catalog.today,
  address: '',
  customerName: user?.name ?? '',
  phone: user?.phone ?? '',
  paymentMethod: catalog.onlinePayments ? 'online' : 'on_service',
  step: 0,
  done: false,
  result: null,
})

function Message({ title, text, action }) {
  return (
    <div className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <h1 className="text-2xl font-extrabold">{title}</h1>
        {text && <p className="mt-3 text-ink/60">{text}</p>}
        {action}
      </div>
    </div>
  )
}

function Site({ catalog }) {
  const { user } = useAuth()
  const { pathname, hash } = useLocation()
  const [city, setCity] = useState(catalog.cities[0])
  const [booking, setBooking] = useState(() => blankBooking(catalog, user))
  const { slots, loading: slotsLoading, error: slotsError, refresh } = useSlots(city, booking.date)
  const dateSettled = useRef(false)
  const lastDate = addDays(catalog.today, catalog.windowDays - 1)

  // Editing after a completed booking starts a fresh one instead of staying on the confirmation screen.
  const update = (patch) =>
    setBooking((b) => ({ ...b, ...(b.done && !('done' in patch) ? { done: false, step: 0 } : {}), ...patch }))
  const reset = () => {
    setBooking(blankBooking(catalog, user))
    refresh()
  }

  // Prefill contact details once the user signs in.
  useEffect(() => {
    if (!user) return
    setBooking((b) => ({ ...b, customerName: b.customerName || user.name, phone: b.phone || user.phone }))
  }, [user])

  useEffect(() => {
    if (hash) document.querySelector(hash)?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash])

  // On first load jump past fully booked days; afterwards keep the chosen slot valid.
  useEffect(() => {
    if (!slots || booking.done) return
    const free = slots.filter((s) => !s.taken)
    if (!dateSettled.current && !free.length && booking.date < lastDate) {
      setBooking((b) => ({ ...b, date: addDays(b.date, 1) }))
      return
    }
    dateSettled.current = true
    setBooking((b) => (free.some((s) => s.id === b.slotId) ? b : { ...b, slotId: free[0]?.id ?? '' }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots])

  const value = { ...catalog, slots: slots ?? [], slotsLoading, slotsError, refreshSlots: refresh }

  return (
    <CatalogContext.Provider value={value}>
      <div className="relative overflow-x-hidden">
        <Navbar city={city} setCity={setCity} />
        <Routes>
          {/* Public landing: logged-in users are redirected to their role's home */}
          <Route
            path="/"
            element={
              <GuestOnly>
                <main>
                  <Hero booking={booking} update={update} />
                  <Services booking={booking} update={update} />
                  <StepsStrip />
                  <TrustStrip />
                  <HowItWorks />
                  <BookingGate />
                  <Reviews />
                  <Banner />
                </main>
              </GuestOnly>
            }
          />

          <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
          <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />

          {/* Customer only */}
          <Route
            path="/home"
            element={
              <ProtectedRoute roles={['customer']}>
                <CustomerHome booking={booking} update={update} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-bookings"
            element={
              <ProtectedRoute roles={['customer']}>
                <MyBookings />
              </ProtectedRoute>
            }
          />

          <Route
            path="/wallet"
            element={
              <ProtectedRoute roles={['customer']}>
                <WalletPage />
              </ProtectedRoute>
            }
          />


          {/* Admin only */}
          <Route path="/admin" element={<Admin />} />
          <Route path="/become-a-service-partner" element={<BecomePartner />} />
          <Route path="/partner/login" element={<Navigate to="/rider/login" replace />} />
          <Route path="*" element={<Message title="Page not found" />} />
        </Routes>
        <Footer />
        {user?.role !== 'admin' && user && <LiveService key={user.id} />}
      </div>
    </CatalogContext.Provider>
  )
}

function CustomerApp() {
  const { catalog, error, retry } = useCatalogData()

  if (error) {
    return (
      <Message
        title="We couldn't load Orbit Motors"
        text={error}
        action={
          <button onClick={retry} className="mt-6 rounded-full bg-teal-brand px-6 py-3 font-bold text-black">
            Try again
          </button>
        }
      />
    )
  }
  if (!catalog) return <LoaderScreen label="Loading" />
  return <Site catalog={catalog} />
}

export default function App() {
  const { pathname } = useLocation()
  const { ready } = useAuth()

  // The rider app has its own login (RiderAuthProvider, tokens in localStorage), so it must not wait on the customer session.
  const isRiderPath = pathname === '/rider' || pathname.startsWith('/rider/')
  if (isRiderPath) return <RiderApp />

  // Wait for api.me() so we don't flash the landing page for a logged-in user
  if (!ready) return <LoaderScreen label="Loading" />

  return <CustomerApp />
}