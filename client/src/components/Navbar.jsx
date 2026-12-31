import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import gsap from 'gsap'
import { Icon, Logo, PrimaryButton } from './ui'
import { useAuth } from '../auth'
import { useCatalog } from '../catalog'
import { reducedMotion, useGsap } from '../utils/motion'

const PARTNER = { label: 'Become a partner', to: '/become-a-service-partner' }
const PARTNER_LOGIN = { label: 'Partner login', to: '/rider/login' }
const HOME = { label: 'Home', to: '/' }

// What each kind of page shows. `bar` = where the burger menu gives way to the full bar.
const NAVS = {
  landing: {
    links: [
      { label: 'Home', hash: '#home' },
      { label: 'Services', hash: '#services' },
      { label: 'How it works', hash: '#how' },
      { label: 'Reviews', hash: '#reviews' },
      { label: 'Help', hash: '#help' },
      PARTNER,
      PARTNER_LOGIN,
    ],
    booking: true,
    signIn: true,
    bar: 'xl',
  },
  customer: {
    links: [
      { label: 'Home', to: '/home', hash: '#home' },
      { label: 'My bookings', to: '/my-bookings' },
      { label: 'Wallet', to: '/wallet' },
      { label: 'Help', hash: '#help' },
    ],
    booking: true,
    bar: 'xl',
  },
  auth: { links: [HOME, PARTNER, PARTNER_LOGIN], bar: 'lg' },
  partner: { links: [HOME, PARTNER_LOGIN], bar: 'lg' },
  admin: { links: [], bare: true, bar: 'lg' },
}

// Full class strings so Tailwind can see them.
const BREAKPOINTS = {
  lg: { show: 'hidden lg:flex', hide: 'lg:hidden' },
  xl: { show: 'hidden xl:flex', hide: 'xl:hidden' },
}

const navKind = (pathname, user) => {
  if (pathname.startsWith('/admin')) return 'admin'
  if (pathname === PARTNER.to) return 'partner'
  if (pathname === '/login' || pathname === '/register') return 'auth'
  if (user?.role === 'customer') return 'customer'
  return 'landing'
}

const ITEM = 'flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors hover:bg-teal-brand/10'
const ROW = 'block rounded-xl px-3 py-3 font-medium transition-colors hover:bg-teal-brand/10'

/** Stays mounted long enough to animate closed. Children marked data-item cascade in. */
function Reveal({ open, className = '', children }) {
  const ref = useRef(null)
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (reducedMotion()) {
      if (!open) setMounted(false)
      return
    }
    const ctx = gsap.context(() => {
      if (!open) {
        gsap.to(el, { autoAlpha: 0, y: -8, scale: 0.97, duration: 0.18, ease: 'power2.in', onComplete: () => setMounted(false) })
        return
      }
      gsap.fromTo(el, { autoAlpha: 0, y: -12, scale: 0.96 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.28, ease: 'power3.out', clearProps: 'transform,opacity,visibility' })
      const items = el.querySelectorAll('[data-item]')
      if (items.length) gsap.from(items, { autoAlpha: 0, x: -10, duration: 0.22, stagger: 0.03, delay: 0.05, clearProps: 'all' })
    }, el)
    return () => ctx.revert()
  }, [open, mounted])

  if (!mounted) return null
  return (
    <div ref={ref} className={`${className} ${open ? '' : 'pointer-events-none'}`} inert={!open}>
      {children}
    </div>
  )
}

// Section links scroll in place on the page that has the section, otherwise they route to it.
function NavItem({ link, pathname, sectionPage, ...props }) {
  if (!link.hash) return <Link to={link.to} {...props} />
  const page = link.to ?? sectionPage
  // The footer (#help) is on every page.
  if (link.hash === '#help' || pathname === page) return <a href={link.hash} {...props} />
  return <Link to={`${page}${link.hash}`} {...props} />
}

export default function Navbar({ city, setCity }) {
  const { cities } = useCatalog()
  const { user, logout } = useAuth()
  const { pathname, hash } = useLocation()

  const kind = navKind(pathname, user)
  const nav = NAVS[kind]
  const bp = BREAKPOINTS[nav.bar]
  const sectionPage = kind === 'customer' ? '/home' : '/'
  // Guests must sign in before booking; signed-in customers book from their home page.
  const ctaTo = user ? '/home#services' : '/login'
  const firstName = user?.name?.split(' ')[0]

  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const [cityOpen, setCityOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)
  const [activeHash, setActiveHash] = useState('#home')

  const closeAll = () => {
    setOpen(false)
    setCityOpen(false)
    setUserOpen(false)
  }

  const isActive = (link) => {
    if (link.to && link.to !== pathname) return false
    if (link.hash) return pathname === sectionPage && activeHash === link.hash
    return true
  }

  // Navbar drops in once, on first load.
  const headerRef = useGsap((g, el) => g.from(el, { y: -28, autoAlpha: 0, duration: 0.55, ease: 'power3.out', clearProps: 'all' }), 'mount')
  // Links cascade in whenever the set of links changes.
  const linksRef = useGsap((g, el) => {
    const items = el.querySelectorAll('[data-nav]')
    if (items.length) g.from(items, { y: -10, autoAlpha: 0, duration: 0.35, stagger: 0.04, ease: 'power2.out', clearProps: 'all' })
  }, kind)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close menus on navigation
  useEffect(closeAll, [pathname, hash])

  // Tap-outside / Escape. `pointerdown` because iOS doesn't fire mouse events on non-interactive elements.
  useEffect(() => {
    const close = (e) => {
      if (!e.target.closest?.('[data-menu]')) closeAll()
    }
    const esc = (e) => e.key === 'Escape' && closeAll()
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [])

  // Highlight the link of the section in view
  useEffect(() => {
    setActiveHash('#home')
    const els = nav.links.filter((l) => l.hash).map((l) => document.querySelector(l.hash)).filter(Boolean)
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActiveHash('#' + e.target.id)),
      { rootMargin: '-40% 0px -55% 0px' }
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [nav, pathname])

  return (
    <header
      ref={headerRef}
      className={`fixed inset-x-0 top-0 z-50 transition-[padding] duration-300 ${scrolled
        ? 'pb-2 pt-[calc(0.5rem_+_env(safe-area-inset-top))]'
        : 'pb-4 pt-[calc(1rem_+_env(safe-area-inset-top))]'
        }`}
    >
      <div
        className={`mx-auto flex max-w-[1480px] items-center justify-between gap-4 pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] transition-all duration-300 lg:px-10 ${scrolled ? 'glass mx-3 rounded-full py-2 lg:mx-auto lg:max-w-[1400px]' : ''}`}
      >
        <Logo />

        {!nav.bare && (
          <>
            <nav ref={linksRef} className={`${bp.show} items-center gap-6 xl:gap-7`}>
              {nav.links.map((link) => {
                const active = isActive(link)
                return (
                  <span data-nav key={link.label}>
                    <NavItem
                      link={link}
                      pathname={pathname}
                      sectionPage={sectionPage}
                      aria-current={active ? 'page' : undefined}
                      className={`group relative block py-2 text-[0.95rem] font-medium transition-colors hover:text-teal-brand ${active ? 'text-teal-brand' : 'text-ink/75'}`}
                    >
                      {link.label}
                      {/* underline grows on hover and stays for the active link */}
                      <span className={`absolute inset-x-0 -bottom-0.5 h-0.5 origin-left rounded-full bg-teal-brand shadow-[0_0_10px_rgba(250,204,21,0.9)] transition-transform duration-300 ${active ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'}`} />
                    </NavItem>
                  </span>
                )
              })}
            </nav>

            <div className={`${bp.show} items-center gap-3 xl:gap-4`}>
              {nav.booking && (
                <div className="relative" data-menu>
                  <button
                    onClick={() => {
                      setUserOpen(false)
                      setCityOpen((v) => !v)
                    }}
                    aria-expanded={cityOpen}
                    className="glass flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition hover:border-teal-brand/50"
                  >
                    <Icon name="MapPin" className="h-4 w-4 text-teal-brand" />
                    {city}
                    <Icon name="ChevronDown" className={`h-4 w-4 transition ${cityOpen ? 'rotate-180' : ''}`} />
                  </button>
                  <Reveal open={cityOpen} className="absolute right-0 top-full mt-2 w-48 origin-top-right">
                    <div className="glass-strong rounded-2xl p-1.5">
                      {cities.map((c) => (
                        <button
                          data-item
                          key={c}
                          onClick={() => {
                            setCity(c)
                            setCityOpen(false)
                          }}
                          className={`${ITEM} justify-between ${c === city ? 'text-teal-brand' : ''}`}
                        >
                          {c}
                          {c === city && <Icon name="Check" className="h-4 w-4" />}
                        </button>
                      ))}
                    </div>
                  </Reveal>
                </div>
              )}

              {user ? (
                <div className="relative" data-menu>
                  <button
                    onClick={() => {
                      setCityOpen(false)
                      setUserOpen((v) => !v)
                    }}
                    aria-expanded={userOpen}
                    className="glass flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition hover:border-teal-brand/50"
                  >
                    <Icon name="User" className="h-4 w-4 text-teal-brand" />
                    {firstName}
                    <Icon name="ChevronDown" className={`h-4 w-4 transition ${userOpen ? 'rotate-180' : ''}`} />
                  </button>
                  <Reveal open={userOpen} className="absolute right-0 top-full mt-2 w-48 origin-top-right">
                    <div className="glass-strong rounded-2xl p-1.5">
                      <button
                        data-item
                        onClick={() => {
                          setUserOpen(false)
                          logout()
                        }}
                        className={ITEM}
                      >
                        <Icon name="LogOut" className="h-4 w-4" /> Sign out
                      </button>
                    </div>
                  </Reveal>
                </div>
              ) : (
                nav.signIn && (
                  <Link to="/login" className="glass rounded-full px-6 py-2.5 text-sm font-semibold transition hover:border-teal-brand/50 hover:bg-white/10">
                    Sign in
                  </Link>
                )
              )}

              {nav.booking && (
                <Link to={ctaTo}>
                  <PrimaryButton className="!px-5 !py-2.5 text-sm">
                    Book a wash <Icon name="ArrowRight" className="h-4 w-4" />
                  </PrimaryButton>
                </Link>
              )}
            </div>

            <button
              data-menu
              className={`glass grid h-11 w-11 place-items-center rounded-full transition-transform duration-200 active:scale-90 ${bp.hide}`}
              onClick={() => setOpen((v) => !v)}
              aria-label="Toggle menu"
              aria-expanded={open}
            >
              <span className={`grid transition-transform duration-300 ${open ? 'rotate-90' : ''}`}>
                <Icon name={open ? 'X' : 'Menu'} className="h-5 w-5" />
              </span>
            </button>
          </>
        )}
      </div>

      {!nav.bare && (
        <Reveal open={open} className={`mx-4 mt-2 origin-top ${bp.hide}`}>
          <div data-menu className="glass-strong max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain rounded-3xl p-5">
            <div className="flex flex-col gap-1">
              {nav.links.map((link) => (
                <div data-item key={link.label}>
                  <NavItem
                    link={link}
                    pathname={pathname}
                    sectionPage={sectionPage}
                    onClick={() => setOpen(false)}
                    className={`${ROW} ${isActive(link) ? 'text-teal-brand' : ''}`}
                  >
                    {link.label}
                  </NavItem>
                </div>
              ))}
              {user ? (
                <button
                  data-item
                  onClick={() => {
                    setOpen(false)
                    logout()
                  }}
                  className={`${ROW} text-left`}
                >
                  Sign out ({firstName})
                </button>
              ) : (
                nav.signIn && (
                  <div data-item>
                    <Link to="/login" onClick={() => setOpen(false)} className={ROW}>Sign in</Link>
                  </div>
                )
              )}
            </div>

            {nav.booking && (
              <>
                <div data-item className="mt-3 flex flex-wrap gap-2 border-t border-white/10 pt-3" role="group" aria-label="City">
                  {cities.map((c) => (
                    <button
                      key={c}
                      onClick={() => setCity(c)}
                      aria-pressed={c === city}
                      className={`min-h-10 rounded-full px-4 text-sm font-semibold transition-colors ${c === city ? 'bg-teal-brand text-black' : 'bg-white/5 text-ink/70'}`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <div data-item>
                  <Link to={ctaTo} onClick={() => setOpen(false)}>
                    <PrimaryButton className="mt-3 w-full">
                      Book a wash <Icon name="ArrowRight" className="h-4 w-4" />
                    </PrimaryButton>
                  </Link>
                </div>
              </>
            )}
          </div>
        </Reveal>
      )}
    </header>
  )
}