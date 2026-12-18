import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Icon, Logo, PrimaryButton } from './ui'
import { useAuth } from '../auth'
import { useCatalog } from '../catalog'

const LANDING_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Services', href: '#services' },
  { label: 'How it works', href: '#how' },
  { label: 'Reviews', href: '#reviews' },
  { label: 'Help', href: '#help' },
]

const CUSTOMER_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Help', href: '#help' },
]

// Section anchors work in place on pages that host them and route back to `base` from elsewhere.
function Anchor({ href, onHome, base = '/', ...props }) {
  return onHome ? <a href={href} {...props} /> : <Link to={`${base}${href}`} {...props} />
}

export default function Navbar({ city, setCity }) {
  const { cities } = useCatalog()
  const { user, logout } = useAuth()
  const { pathname } = useLocation()

  const isCustomer = pathname.startsWith('/home')
  const onHome = pathname === '/' || isCustomer
  const LINKS = isCustomer ? CUSTOMER_LINKS : LANDING_LINKS
  const base = isCustomer ? '/home' : '/'
  // Guests must sign in before booking; signed-in customers book from their home page.
  const ctaTo = user ? '/home#services' : '/login'

  // The landing nav has 5 links, so it needs more width before it can leave the burger menu
  // (this is what keeps iPad portrait/landscape from overflowing). Full class strings so Tailwind sees them.
  const bp = isCustomer
    ? { bar: 'hidden lg:flex', toggle: 'lg:hidden', menu: 'lg:hidden' }
    : { bar: 'hidden xl:flex', toggle: 'xl:hidden', menu: 'xl:hidden' }

  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const [cityOpen, setCityOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)
  const [activeHash, setActive] = useState('#home')
  const active = onHome ? activeHash : null
  const partnerActive = pathname === '/become-a-service-partner'

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close menus on navigation
  useEffect(() => {
    setOpen(false)
    setCityOpen(false)
    setUserOpen(false)
  }, [pathname])

  // Tap-outside / Escape to close dropdowns.
  // `pointerdown` (not `mousedown`) because iOS doesn't fire mouse events on non-interactive elements.
  useEffect(() => {
    const close = (e) => {
      if (e.target.closest?.('[data-menu]')) return
      setCityOpen(false)
      setUserOpen(false)
    }
    const esc = (e) => {
      if (e.key !== 'Escape') return
      setCityOpen(false)
      setUserOpen(false)
      setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [])

  // highlight link of the section currently in view
  useEffect(() => {
    setActive('#home')
    const els = LINKS.map((l) => document.querySelector(l.href)).filter(Boolean)
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive('#' + e.target.id)),
      { rootMargin: '-40% 0px -55% 0px' }
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onHome, pathname])

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${scrolled
        ? 'pb-2 pt-[calc(0.5rem_+_env(safe-area-inset-top))]'
        : 'pb-4 pt-[calc(1rem_+_env(safe-area-inset-top))]'
        }`}
    >
      <div
        className={`mx-auto flex max-w-[1480px] items-center justify-between gap-4 pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] transition-all duration-300 lg:px-10 ${scrolled ? 'glass mx-3 rounded-full py-2 lg:mx-auto lg:max-w-[1400px]' : ''
          }`}
      >
        <Logo />

        <nav className={`${bp.bar} items-center gap-6 xl:gap-7`}>
          {LINKS.map((l) => (
            <Anchor
              onHome={onHome}
              base={base}
              key={l.href}
              href={l.href}
              className={`relative py-2 text-[0.95rem] font-medium transition hover:text-teal-brand ${active === l.href ? 'text-teal-brand' : 'text-ink/75'
                }`}
            >
              {l.label}
              {active === l.href && (
                <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-teal-brand shadow-[0_0_10px_rgba(250,204,21,0.9)]" />
              )}
            </Anchor>
          ))}
          <Link
            to="/become-a-service-partner"
            className={`relative py-2 text-[0.95rem] font-medium transition hover:text-teal-brand ${partnerActive ? 'text-teal-brand' : 'text-ink/75'
              }`}
          >
            Become a partner
            {partnerActive && (
              <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-teal-brand shadow-[0_0_10px_rgba(250,204,21,0.9)]" />
            )}
          </Link>
          <Link to="/rider/login" className="py-2 text-[0.95rem] font-medium text-ink/75 transition hover:text-teal-brand">
            Partner login
          </Link>
        </nav>

        <div className={`${bp.bar} items-center gap-3 xl:gap-4`}>
          <div className="relative" data-menu>
            <button
              onClick={() => {
                setUserOpen(false)
                setCityOpen((v) => !v)
              }}
              className="glass flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition hover:border-teal-brand/50"
            >
              <Icon name="MapPin" className="h-4 w-4 text-teal-brand" />
              {city}
              <Icon name="ChevronDown" className={`h-4 w-4 transition ${cityOpen ? 'rotate-180' : ''}`} />
            </button>
            {cityOpen && (
              <div className="glass-strong absolute right-0 top-full mt-2 w-48 rounded-2xl p-1.5">
                {cities.map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      setCity(c)
                      setCityOpen(false)
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium transition hover:bg-teal-brand/10 ${c === city ? 'text-teal-brand' : ''
                      }`}
                  >
                    {c}
                    {c === city && <Icon name="Check" className="h-4 w-4" />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <span className="h-6 w-px bg-white/15" />
          {user ? (
            <div className="relative" data-menu>
              <button
                onClick={() => {
                  setCityOpen(false)
                  setUserOpen((v) => !v)
                }}
                className="glass flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition hover:border-teal-brand/50"
              >
                <Icon name="User" className="h-4 w-4 text-teal-brand" />
                {user.name.split(' ')[0]}
                <Icon name="ChevronDown" className={`h-4 w-4 transition ${userOpen ? 'rotate-180' : ''}`} />
              </button>
              {userOpen && (
                <div className="glass-strong absolute right-0 top-full mt-2 w-48 rounded-2xl p-1.5">
                  {!isCustomer && (
                    <Link
                      to="/home"
                      onClick={() => setUserOpen(false)}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition hover:bg-teal-brand/10"
                    >
                      <Icon name="House" className="h-4 w-4" /> My home
                    </Link>
                  )}
                  {user.role === 'customer' && (
                    <Link
                      to="/wallet"
                      onClick={() => setUserOpen(false)}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition hover:bg-teal-brand/10"
                    >
                      <Icon name="Wallet" className="h-4 w-4" /> Wallet & promo code
                    </Link>
                  )}
                  <Link
                    to="/my-bookings"
                    onClick={() => setUserOpen(false)}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition hover:bg-teal-brand/10"
                  >
                    <Icon name="Calendar" className="h-4 w-4" /> My bookings
                  </Link>
                  {user.role === 'admin' && (
                    <Link
                      to="/admin"
                      onClick={() => setUserOpen(false)}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition hover:bg-teal-brand/10"
                    >
                      <Icon name="ShieldCheck" className="h-4 w-4" /> Admin
                    </Link>
                  )}

                  <button
                    onClick={() => {
                      setUserOpen(false)
                      logout()
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition hover:bg-teal-brand/10"
                  >
                    <Icon name="LogOut" className="h-4 w-4" /> Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/login"
              className="glass rounded-full px-6 py-2.5 text-sm font-semibold transition hover:border-teal-brand/50 hover:bg-white/10"
            >
              Sign in
            </Link>
          )}
          <Link to={ctaTo}>
            <PrimaryButton className="!px-5 !py-2.5 text-sm">
              Book a wash <Icon name="ArrowRight" className="h-4 w-4" />
            </PrimaryButton>
          </Link>
        </div>

        <button
          className={`glass grid h-11 w-11 place-items-center rounded-full ${bp.toggle}`}
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle menu"
          aria-expanded={open}
        >
          <Icon name={open ? 'X' : 'Menu'} className="h-5 w-5" />
        </button>
      </div>

      {open && (
        <div
          className={`glass-strong mx-4 mt-2 max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain rounded-3xl p-5 ${bp.menu}`}
        >
          {/* Native picker: the best city selector on iOS */}
          {/* <label className="mb-2 flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-3">
            <Icon name="MapPin" className="h-5 w-5 shrink-0 text-teal-brand" />
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full appearance-none bg-transparent text-base font-medium outline-none"
            >
              {cities.map((c) => (
                <option key={c} value={c} className="bg-[#121212]">
                  {c}
                </option>
              ))}
            </select>
            <Icon name="ChevronDown" className="h-4 w-4 shrink-0" />
          </label> */}

          <div className="flex flex-col gap-1">
            {LINKS.map((l) => (
              <Anchor
                onHome={onHome}
                base={base}
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className={`rounded-xl px-3 py-3 font-medium hover:bg-teal-brand/10 ${active === l.href ? 'text-teal-brand' : ''
                  }`}
              >
                {l.label}
              </Anchor>
            ))}
            <Link
              to="/become-a-service-partner"
              onClick={() => setOpen(false)}
              className={`rounded-xl px-3 py-3 font-medium hover:bg-teal-brand/10 ${partnerActive ? 'text-teal-brand' : ''
                }`}
            >
              Become a partner
            </Link>
            <Link to="/rider/login" onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 font-medium hover:bg-teal-brand/10">
              Partner login
            </Link>
            <Link to="/admin" onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 font-medium hover:bg-teal-brand/10">
              Admin login
            </Link>
            {user ? (
              <>
                {!isCustomer && (
                  <Link to="/home" onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 font-medium hover:bg-teal-brand/10">
                    My home
                  </Link>
                )}
                {user.role === 'customer' && (
                  <Link to="/wallet" onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 font-medium hover:bg-teal-brand/10">
                    Wallet & promo code
                  </Link>
                )}
                
                <Link to="/my-bookings" onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 font-medium hover:bg-teal-brand/10">
                  My bookings
                </Link>
                {user.role === 'admin' && (
                  <Link to="/admin" onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 font-medium hover:bg-teal-brand/10">
                    Admin
                  </Link>
                )}
                <button
                  onClick={() => {
                    setOpen(false)
                    logout()
                  }}
                  className="rounded-xl px-3 py-3 text-left font-medium hover:bg-teal-brand/10"
                >
                  Sign out ({user.name.split(' ')[0]})
                </button>
              </>
            ) : (
              <Link
                to="/login"
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-3 text-left font-medium hover:bg-teal-brand/10"
              >
                Sign in
              </Link>
            )}
          </div>
          <Link to={ctaTo} onClick={() => setOpen(false)}>
            <PrimaryButton className="mt-3 w-full">
              Book a wash <Icon name="ArrowRight" className="h-4 w-4" />
            </PrimaryButton>
          </Link>
        </div>
      )}
    </header>
  )
}