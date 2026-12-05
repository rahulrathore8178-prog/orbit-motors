import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon, Img, PrimaryButton, GhostButton } from '../ui'
import { IMAGES } from '../../data'
import { api } from '../../api'
import { useCatalog } from '../../catalog'
import { dayLabel } from '../../dates'
import { categories, services, offers, tips, referral, faqs, supportChannels } from '../../utils/customerDummy'
import { useAuth } from '../../auth'
import BookingModal from './BookingModal'

const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN')
const fmtDate = (iso) =>
    new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const greeting = () => {
    const h = new Date().getHours()
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

// One line for a saved address, used for display and to prefill the booking form.
const addressLine = (a) =>
    [a.house, a.building, a.street, a.landmark && `near ${a.landmark}`, a.pincode].filter(Boolean).join(', ')
const mapsUrl = (loc) => `https://www.google.com/maps?q=${loc.lat},${loc.lng}`

// Clipboard that also works on iOS (insecure contexts / older Safari)
async function copyText(text) {
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text)
            return
        }
    } catch {
        /* fall through to legacy copy */
    }
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'
    document.body.appendChild(ta)
    ta.select()
    ta.setSelectionRange(0, text.length)
    try {
        document.execCommand('copy')
    } catch {
        /* ignore */
    }
    document.body.removeChild(ta)
}

/* Smooth scroll-in wrapper */
function Reveal({ children, delay = 0, className = '' }) {
    const ref = useRef(null)
    const [shown, setShown] = useState(false)

    useEffect(() => {
        const el = ref.current
        if (!el || typeof IntersectionObserver === 'undefined') {
            setShown(true)
            return
        }
        const io = new IntersectionObserver(
            ([e]) => {
                if (e.isIntersecting) {
                    setShown(true)
                    io.disconnect()
                }
            },
            { threshold: 0.05, rootMargin: '0px 0px -6% 0px' }
        )
        io.observe(el)
        return () => io.disconnect()
    }, [])

    return (
        <div
            ref={ref}
            style={{ transitionDelay: `${delay}ms` }}
            className={`transition duration-700 ease-out motion-reduce:transition-none ${shown ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
                } ${className}`}
        >
            {children}
        </div>
    )
}

function SectionHead({ eyebrow, title, right }) {
    return (
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
            <div className="min-w-0">
                <span className="text-xs font-bold uppercase tracking-widest text-teal-brand">{eyebrow}</span>
                <h2 className="mt-2 text-[1.65rem] font-extrabold leading-tight tracking-tight sm:text-4xl">{title}</h2>
            </div>
            {right && <div className="w-full sm:w-auto">{right}</div>}
        </div>
    )
}

function Stars({ value }) {
    return (
        <span className="flex shrink-0 items-center gap-0.5">
            {Array.from({ length: 5 }).map((_, i) => (
                <Icon
                    key={i}
                    name="Star"
                    className={`h-4 w-4 ${i < value ? 'fill-teal-brand text-teal-brand' : 'text-white/20'}`}
                />
            ))}
        </span>
    )
}

function Chip({ icon, children }) {
    return (
        <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-[0.8rem] font-medium text-ink/85 sm:px-3.5 sm:text-sm">
            <Icon name={icon} className="h-4 w-4 shrink-0 text-teal-brand" />
            <span className="truncate">{children}</span>
        </span>
    )
}

/* ───────────── Welcome + Rebook ───────────── */
function Welcome({ user, bookings, today, lastService, upcoming, approvalBookings, runningBookings, upcomingCount, completedCount, defaultCar, defaultAddress, onBook }) {
    const firstName = user.name.split(' ')[0]
    const loading = bookings === null

    return (
        <section id="home" className="scroll-mt-28">
            <div className="animate-fade-up mb-6 sm:mb-8">
                {defaultAddress && (
                    <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold uppercase tracking-widest text-teal-brand">
                        <Icon name="MapPin" className="h-4 w-4" /> {defaultAddress.label} · {defaultAddress.city}
                    </span>
                )}
                <h1 className="mt-5 break-words text-[2.1rem] font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
                    {greeting()}, <span className="text-teal-brand">{firstName}.</span>
                </h1>
                <p className="mt-3 max-w-xl text-base text-ink/65 sm:text-lg">
                    {lastService
                        ? 'Ready for another spotless drive? Pick up right where you left off.'
                        : 'Your car and address are saved. Pick a wash and a time, and we will come to you.'}
                </p>
            </div>

            <div className="grid gap-5 sm:gap-6 lg:grid-cols-[1.6fr_1fr]">
                {/* Main card: rebook when there is a last wash, otherwise a first-booking prompt */}
                {loading ? (
                    <div className="glass-strong min-h-[22rem] animate-pulse rounded-3xl sm:rounded-[2rem]" />
                ) : (
                    <div className="glass-strong animate-fade-up relative isolate min-w-0 overflow-hidden rounded-3xl p-5 [animation-delay:0.1s] sm:rounded-[2rem] sm:p-7 lg:p-9">
                        <div className="pointer-events-none absolute inset-0">
                            <Img src={IMAGES.hero} alt="" className="h-full w-full object-cover object-[70%_center] opacity-25" />
                            <div className="absolute inset-0 bg-gradient-to-r from-[#0b0b0b] via-[#0b0b0b]/85 to-[#0b0b0b]/30" />
                            <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-teal-brand/20 blur-2xl sm:h-64 sm:w-64 sm:blur-3xl" />
                        </div>

                        <div className="relative">
                            {lastService ? (
                                <>
                                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                                        <span className="flex items-center gap-2 text-[0.7rem] font-bold uppercase tracking-widest text-ink/60 sm:text-xs">
                                            <Icon name="Clock" className="h-4 w-4 shrink-0 text-teal-brand" /> Your last wash · {fmtDate(lastService.date)}
                                        </span>
                                        {lastService.rating > 0 && <Stars value={lastService.rating} />}
                                    </div>

                                    <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">{lastService.serviceName}</h2>
                                    {(lastService.servicemanName || lastService.duration) && (
                                        <p className="mt-2 text-ink/60">
                                            {[lastService.servicemanName && `by ${lastService.servicemanName}`, lastService.duration && `${lastService.duration} min`]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </p>
                                    )}

                                    <div className="mt-6 flex flex-wrap gap-2 sm:gap-2.5">
                                        <Chip icon="Car">{lastService.carLabel}</Chip>
                                        <Chip icon="MapPin">{lastService.address}</Chip>
                                        <Chip icon="Clock">{lastService.slotLabel}</Chip>
                                        <Chip icon="Tag">{inr(lastService.total)}</Chip>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <span className="flex items-center gap-2 text-[0.7rem] font-bold uppercase tracking-widest text-ink/60 sm:text-xs">
                                        <Icon name="Sparkles" className="h-4 w-4 shrink-0 text-teal-brand" /> Ready when you are
                                    </span>
                                    <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">Book your first wash</h2>
                                    <p className="mt-2 max-w-md text-ink/60">
                                        We will use your saved car and address. Just pick a package and a time.
                                    </p>

                                    <div className="mt-6 flex flex-wrap gap-2 sm:gap-2.5">
                                        {defaultCar && <Chip icon="Car">{defaultCar.nickname || defaultCar.label}</Chip>}
                                        {defaultAddress && <Chip icon="MapPin">{addressLine(defaultAddress)}</Chip>}
                                    </div>
                                </>
                            )}

                            <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:gap-4">
                                {lastService ? (
                                    <PrimaryButton
                                        className="w-full px-8 sm:w-auto"
                                        onClick={() =>
                                            onBook({
                                                serviceId: lastService.serviceKey ?? lastService.serviceId,
                                                car: user.cars.find((c) => c.label === lastService.carLabel),
                                                addressText: lastService.address,
                                            })
                                        }
                                    >
                                        <Icon name="RotateCcw" className="h-5 w-5" /> Rebook same service
                                    </PrimaryButton>
                                ) : (
                                    <PrimaryButton className="w-full px-8 sm:w-auto" onClick={() => onBook()}>
                                        Book a wash <Icon name="ArrowRight" className="h-5 w-5" />
                                    </PrimaryButton>
                                )}
                                <a href="#services" className="block w-full sm:w-auto [&>*]:w-full sm:[&>*]:w-auto">
                                    <GhostButton>
                                        {lastService ? 'Try something new' : 'See all packages'} <Icon name="ArrowRight" className="h-4 w-4" />
                                    </GhostButton>
                                </a>
                            </div>
                        </div>
                    </div>
                )}

                {/* Side column: stacks on phones, 2-up on tablets, stacked again on desktop */}
                <div className="grid min-w-0 gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-1 [&>*:only-child]:col-span-full">
                    {approvalBookings.map((booking) => (
                        <div key={booking.code} className="glass-strong animate-fade-up rounded-3xl border border-teal-brand/25 p-5 [animation-delay:0.15s] sm:p-6">
                            <span className="text-xs font-bold uppercase tracking-widest text-teal-brand">Your approval needed</span>
                            <h3 className="mt-4 text-xl font-bold">{booking.serviceName}</h3>
                            <p className="mt-2 text-sm text-ink/60">{booking.carLabel} · {dayLabel(booking.date, today)}</p>
                            <Link to="/my-bookings" className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-teal-brand">
                                Review the completed wash <Icon name="ArrowRight" className="h-4 w-4" />
                            </Link>
                        </div>
                    ))}
                    {runningBookings.map((booking) => (
                        <div key={booking.code} className="glass-strong animate-fade-up rounded-3xl border border-indigo-400/25 p-5 sm:p-6">
                            <span className="text-xs font-bold uppercase tracking-widest text-indigo-300">Service in progress</span>
                            <h3 className="mt-4 text-xl font-bold">{booking.serviceName}</h3>
                            <p className="mt-2 text-sm text-ink/60">{booking.carLabel} · {dayLabel(booking.date, today)}</p>
                            <Link to="/my-bookings" className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-teal-brand">
                                Track your service <Icon name="ArrowRight" className="h-4 w-4" />
                            </Link>
                        </div>
                    ))}
                    {upcoming && (
                        <div className="glass-strong animate-fade-up rounded-3xl p-5 [animation-delay:0.2s] sm:p-6">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold uppercase tracking-widest text-ink/60">Upcoming</span>
                                <span className="flex items-center gap-2 rounded-full bg-teal-brand/10 px-3 py-1 text-xs font-bold capitalize text-teal-brand">
                                    <span className="relative flex h-2 w-2">
                                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-brand opacity-70" />
                                        <span className="relative inline-flex h-2 w-2 rounded-full bg-teal-brand" />
                                    </span>
                                    {upcoming.status}
                                </span>
                            </div>
                            <h3 className="mt-4 text-xl font-bold">{upcoming.serviceName}</h3>
                            <div className="mt-3 space-y-2 text-sm text-ink/70">
                                <p className="flex items-center gap-2">
                                    <Icon name="Calendar" className="h-4 w-4 shrink-0 text-teal-brand" /> {dayLabel(upcoming.date, today)}, {upcoming.slotLabel}
                                </p>
                                <p className="flex items-center gap-2">
                                    <Icon name="MapPin" className="h-4 w-4 shrink-0 text-teal-brand" />
                                    <span className="min-w-0 break-words">{upcoming.address}</span>
                                </p>
                                {upcoming.servicemanName && (
                                    <p className="flex items-center gap-2">
                                        <Icon name="User" className="h-4 w-4 shrink-0 text-teal-brand" /> {upcoming.servicemanName}
                                    </p>
                                )}
                            </div>
                            <Link
                                to="/my-bookings"
                                className="mt-5 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-teal-brand transition hover:gap-2.5"
                            >
                                Manage booking <Icon name="ArrowRight" className="h-4 w-4" />
                            </Link>
                        </div>
                    )}

                    {defaultAddress && (
                        <div className="glass-strong animate-fade-up rounded-3xl p-5 [animation-delay:0.3s] sm:p-6">
                            <span className="text-xs font-bold uppercase tracking-widest text-ink/60">We will come to</span>
                            <h3 className="mt-4 text-xl font-bold">{defaultAddress.label}</h3>
                            <p className="mt-2 text-sm leading-relaxed text-ink/70">
                                {addressLine(defaultAddress)}, {defaultAddress.city}
                            </p>
                            {defaultAddress.location ? (
                                <a
                                    href={mapsUrl(defaultAddress.location)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-teal-brand transition hover:gap-2.5"
                                >
                                    <Icon name="LocateFixed" className="h-4 w-4" /> Exact location saved
                                </a>
                            ) : (
                                <p className="mt-4 text-sm text-ink/45">No exact location saved</p>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Quick stats */}
            <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-4 lg:grid-cols-4">
                {[
                    { icon: 'Droplets', label: 'Washes done', value: completedCount },
                    { icon: 'Calendar', label: 'Upcoming', value: upcomingCount },
                    { icon: 'Car', label: 'Cars saved', value: user.cars.length },
                    { icon: 'MapPin', label: 'Addresses saved', value: user.addresses.length },
                ].map((s) => (
                    <div key={s.label} className="glass flex min-w-0 items-center gap-3 rounded-2xl px-3.5 py-3.5 sm:gap-4 sm:px-5 sm:py-4">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-brand/10 sm:h-11 sm:w-11">
                            <Icon name={s.icon} className="h-5 w-5 text-teal-brand" />
                        </span>
                        <div className="min-w-0">
                            <p className="truncate text-lg font-extrabold leading-none sm:text-xl">{loading ? '–' : s.value}</p>
                            <p className="mt-1 truncate text-xs font-medium text-ink/55">{s.label}</p>
                        </div>
                    </div>
                ))}
            </div>
        </section>
    )
}

/* ───────────── Garage: saved cars (rename nickname) + saved addresses ───────────── */
function CarCard({ car, onRename, onBook }) {
    const [editing, setEditing] = useState(false)
    const [value, setValue] = useState(car.nickname)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    const open = () => {
        setValue(car.nickname)
        setError('')
        setEditing(true)
    }

    const save = async () => {
        const next = value.trim()
        if (next === car.nickname) return setEditing(false)
        setBusy(true)
        setError('')
        try {
            await onRename(car.id, next)
            setEditing(false)
        } catch (e) {
            setError(e.message)
        } finally {
            setBusy(false)
        }
    }

    return (
        <article className="glass-strong flex h-full min-w-0 flex-col rounded-3xl p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-teal-brand/25 bg-teal-brand/10">
                    <Icon name="Car" className="h-6 w-6 text-teal-brand" />
                </span>
                {car.isDefault && (
                    <span className="rounded-full bg-teal-brand px-3 py-1 text-[0.7rem] font-extrabold uppercase tracking-wider text-black">
                        Default
                    </span>
                )}
            </div>

            {editing ? (
                <div className="mt-5">
                    <label htmlFor={`nick-${car.id}`} className="mb-1.5 block text-sm font-semibold text-ink/70">
                        Car nickname
                    </label>
                    <div className="flex items-center gap-2">
                        <input
                            id={`nick-${car.id}`}
                            value={value}
                            onChange={(e) => setValue(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') save()
                                if (e.key === 'Escape') setEditing(false)
                            }}
                            maxLength={30}
                            placeholder="e.g. Papa's Creta"
                            autoFocus
                            disabled={busy}
                            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-3 font-medium outline-none transition placeholder:text-ink/40 focus:border-teal-brand/60"
                        />
                        <button
                            onClick={save}
                            disabled={busy}
                            aria-label="Save nickname"
                            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-teal-brand text-black transition active:scale-95 disabled:opacity-50"
                        >
                            <Icon name="Check" className="h-5 w-5" strokeWidth={3} />
                        </button>
                        <button
                            onClick={() => setEditing(false)}
                            disabled={busy}
                            aria-label="Cancel"
                            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/15 transition hover:bg-white/10 active:scale-95"
                        >
                            <Icon name="X" className="h-5 w-5" />
                        </button>
                    </div>
                    <p className="mt-1.5 text-xs text-ink/45">Leave it empty to show the car model instead.</p>
                    {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
                </div>
            ) : (
                <>
                    <h3 className="mt-5 break-words text-xl font-bold">{car.nickname || car.label}</h3>
                    {car.nickname && <p className="mt-0.5 text-sm text-ink/60">{car.label}</p>}
                </>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-sm font-bold tracking-widest">
                    {car.plate}
                </span>
                {car.category && (
                    <span className="rounded-full bg-white/5 px-3 py-1.5 text-xs font-semibold capitalize text-ink/70">{car.category}</span>
                )}
            </div>

            <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-6">
                {!editing ? (
                    <button onClick={open} className="min-h-11 rounded-full px-4 text-sm font-semibold text-ink/70 transition hover:bg-white/10">
                        Rename
                    </button>
                ) : (
                    <span />
                )}
                <PrimaryButton className="!px-5 !py-2.5 text-sm" onClick={() => onBook({ car })}>
                    Book with this car <Icon name="ArrowRight" className="h-4 w-4" />
                </PrimaryButton>
            </div>
        </article>
    )
}

function Garage({ user, onRename, onBook }) {
    return (
        <section id="garage" className="scroll-mt-28 pt-16 sm:pt-24">
            <SectionHead eyebrow="Saved for you" title="Your garage" />

            {user.cars.length === 0 ? (
                <div className="glass-strong rounded-3xl p-8 text-center text-ink/65">No cars saved yet.</div>
            ) : (
                <div className="grid gap-5 sm:grid-cols-2 sm:gap-6 xl:grid-cols-3">
                    {user.cars.map((c, i) => (
                        <Reveal key={c.id} delay={i * 70} className="min-w-0">
                            <CarCard car={c} onRename={onRename} onBook={onBook} />
                        </Reveal>
                    ))}
                </div>
            )}

            {user.addresses.length > 0 && (
                <Reveal className="mt-10">
                    <h3 className="mb-4 text-lg font-bold">Saved addresses</h3>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {user.addresses.map((a) => (
                            <div key={a.id} className="glass flex min-w-0 gap-4 rounded-2xl p-4 sm:p-5">
                                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-teal-brand/10">
                                    <Icon name="MapPin" className="h-5 w-5 text-teal-brand" />
                                </span>
                                <div className="min-w-0">
                                    <p className="flex items-center gap-2 font-bold">
                                        {a.label}
                                        {a.isDefault && (
                                            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-ink/70">Default</span>
                                        )}
                                    </p>
                                    <p className="mt-1 break-words text-sm text-ink/60">
                                        {addressLine(a)}, {a.city}
                                    </p>
                                    {a.location && (
                                        <a
                                            href={mapsUrl(a.location)}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="mt-2 inline-block text-sm font-semibold text-teal-brand hover:underline"
                                        >
                                            View on Google Maps
                                        </a>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </Reveal>
            )}
        </section>
    )
}

/* ───────────── Services ───────────── */
function ServiceGrid({ onBook }) {
    const [cat, setCat] = useState('All')
    const list = services.filter((s) => cat === 'All' || s.category === cat)

    return (
        <section id="services" className="scroll-mt-28 pt-16 sm:pt-24">
            <SectionHead
                eyebrow="Our services"
                title="Pick your wash"
                right={
                    <div className="glass no-scrollbar flex w-full gap-1 overflow-x-auto rounded-full p-1.5 sm:w-auto">
                        {categories.map((c) => (
                            <button
                                key={c}
                                onClick={() => setCat(c)}
                                className={`flex-1 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold transition sm:flex-none ${cat === c ? 'bg-teal-brand text-black shadow-[0_0_18px_rgba(250,204,21,0.45)]' : 'text-ink/70 hover:text-ink'
                                    }`}
                            >
                                {c}
                            </button>
                        ))}
                    </div>
                }
            />

            <div className="grid gap-5 sm:grid-cols-2 sm:gap-6 xl:grid-cols-3">
                {list.map((s, i) => (
                    <Reveal key={s.id} delay={i * 70} className="min-w-0">
                        <article className="glass-strong group relative isolate flex h-full flex-col overflow-hidden rounded-3xl p-5 hover:-translate-y-1.5 active:scale-[0.99] sm:p-7">
                            <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-teal-brand/10 blur-2xl transition duration-500 group-hover:bg-teal-brand/25 sm:blur-3xl" />
                            <Icon
                                name={s.icon}
                                className="pointer-events-none absolute -bottom-6 -right-6 h-40 w-40 text-teal-brand/[0.04] transition duration-500 group-hover:rotate-6 group-hover:text-teal-brand/[0.09]"
                            />

                            <div className="relative flex items-start justify-between">
                                <span className="grid h-14 w-14 place-items-center rounded-2xl border border-teal-brand/25 bg-teal-brand/10 transition group-hover:scale-110">
                                    <Icon name={s.icon} className="h-7 w-7 text-teal-brand" />
                                </span>
                                {s.popular && (
                                    <span className="rounded-full bg-teal-brand px-3 py-1 text-[0.7rem] font-extrabold uppercase tracking-wider text-black">
                                        Popular
                                    </span>
                                )}
                            </div>

                            <h3 className="relative mt-5 text-xl font-bold sm:mt-6">{s.name}</h3>
                            <p className="relative mt-2 text-sm leading-relaxed text-ink/60">{s.desc}</p>

                            <ul className="relative mt-5 space-y-2.5">
                                {s.features.map((f) => (
                                    <li key={f} className="flex items-center gap-2.5 text-sm font-medium text-ink/80">
                                        <Icon name="Check" className="h-4 w-4 shrink-0 text-teal-brand" /> {f}
                                    </li>
                                ))}
                            </ul>

                            <div className="relative mt-auto flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pt-6 sm:pt-7">
                                <div>
                                    <p className="text-2xl font-extrabold">
                                        {inr(s.price)}
                                        <span className="ml-1 text-xs font-medium text-ink/45">onwards</span>
                                    </p>
                                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink/50">
                                        <Icon name="Clock" className="h-3.5 w-3.5" /> {s.duration}
                                    </p>
                                </div>
                                <PrimaryButton className="!px-5 !py-2.5 text-sm" onClick={() => onBook({ serviceId: s.id })}>
                                    Book <Icon name="ArrowRight" className="h-4 w-4" />
                                </PrimaryButton>
                            </div>
                        </article>
                    </Reveal>
                ))}
            </div>
        </section>
    )
}

/* ───────────── Offers (swipeable on phones/tablets, grid on desktop) ───────────── */
function Offers() {
    const [copied, setCopied] = useState(null)
    const copy = async (code) => {
        await copyText(code)
        setCopied(code)
        setTimeout(() => setCopied(null), 1800)
    }

    return (
        <section className="pt-16 sm:pt-24">
            <SectionHead eyebrow="Just for you" title="Offers & perks" />
            <Reveal>
                <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-pl-5 gap-4 overflow-x-auto px-5 pb-2 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-5 lg:overflow-visible lg:px-0 lg:pb-0">
                    {offers.map((o) => (
                        <div
                            key={o.id}
                            className="glass relative isolate w-[82%] shrink-0 snap-start overflow-hidden rounded-3xl p-5 transition duration-300 hover:border-teal-brand/40 sm:w-[46%] sm:p-6 lg:w-auto"
                        >
                            <span className="grid h-12 w-12 place-items-center rounded-xl bg-teal-brand/10">
                                <Icon name={o.icon} className="h-6 w-6 text-teal-brand" />
                            </span>
                            <h3 className="mt-5 text-lg font-bold">{o.title}</h3>
                            <p className="mt-1.5 text-sm text-ink/60">{o.desc}</p>
                            <div className="mt-6 flex items-center justify-between gap-3 border-t border-dashed border-white/15 pt-4">
                                <div className="min-w-0">
                                    <p className="truncate font-mono text-sm font-bold tracking-widest text-teal-brand">{o.code}</p>
                                    <p className="mt-0.5 truncate text-xs text-ink/45">{o.expires}</p>
                                </div>
                                <button
                                    onClick={() => copy(o.code)}
                                    className="min-h-11 shrink-0 rounded-full border border-white/15 bg-white/5 px-5 text-xs font-bold transition hover:border-teal-brand/50 hover:text-teal-brand active:scale-95"
                                >
                                    {copied === o.code ? 'Copied ✓' : 'Copy'}
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </Reveal>
        </section>
    )
}

/* ───────────── History + Tips ───────────── */
function HistoryAndTips({ history, loading, onBook }) {
    return (
        <section className="grid gap-12 pt-16 sm:pt-24 lg:grid-cols-[1.2fr_1fr] lg:gap-10">
            <Reveal className="min-w-0">
                <SectionHead
                    eyebrow="Your history"
                    title="Recent washes"
                    right={
                        <Link to="/my-bookings" className="inline-flex min-h-11 items-center text-sm font-semibold text-teal-brand">
                            View all
                        </Link>
                    }
                />
                {loading ? (
                    <div className="glass-strong h-48 animate-pulse rounded-3xl" />
                ) : history.length === 0 ? (
                    <div className="glass-strong rounded-3xl p-8 text-center">
                        <p className="text-ink/65">Your finished washes will show up here.</p>
                        <PrimaryButton className="mt-5" onClick={() => onBook()}>
                            Book a wash
                        </PrimaryButton>
                    </div>
                ) : (
                    <div className="glass-strong divide-y divide-white/10 rounded-3xl">
                        {history.map((h) => (
                            <div key={h.code} className="flex items-center gap-3 px-4 py-4 transition hover:bg-white/[0.03] sm:gap-4 sm:px-6">
                                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-teal-brand/10">
                                    <Icon name="Droplets" className="h-5 w-5 text-teal-brand" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-bold">{h.serviceName}</p>
                                    <p className="truncate text-sm text-ink/55">
                                        {h.carLabel} · {fmtDate(h.date)}
                                    </p>
                                    <p className="text-sm font-semibold sm:hidden">{inr(h.total)}</p>
                                </div>
                                <span className="hidden shrink-0 font-semibold sm:block">{inr(h.total)}</span>
                                <button
                                    onClick={() => onBook({ serviceId: h.serviceKey ?? h.serviceId, addressText: h.address })}
                                    title="Rebook"
                                    aria-label={`Rebook ${h.serviceName}`}
                                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/15 transition hover:border-teal-brand/60 hover:bg-teal-brand/10 active:scale-95"
                                >
                                    <Icon name="RotateCcw" className="h-4 w-4 text-teal-brand" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </Reveal>

            <Reveal delay={120} className="min-w-0">
                <SectionHead eyebrow="Car care" title="Quick tips" />
                <div className="space-y-4">
                    {tips.map((t) => (
                        <div key={t.id} className="glass flex gap-4 rounded-2xl p-4 transition duration-300 hover:border-teal-brand/40 sm:p-5">
                            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-teal-brand/10">
                                <Icon name={t.icon} className="h-5 w-5 text-teal-brand" />
                            </span>
                            <div className="min-w-0">
                                <h3 className="font-bold">{t.title}</h3>
                                <p className="mt-1 text-sm text-ink/60">{t.desc}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </Reveal>
        </section>
    )
}

/* ───────────── Referral banner ───────────── */
function Referral() {
    const [copied, setCopied] = useState(false)
    const copy = async () => {
        await copyText(referral.code)
        setCopied(true)
        setTimeout(() => setCopied(false), 1800)
    }

    return (
        <section className="pt-16 sm:pt-24">
            <Reveal>
                <div className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-teal-glow via-teal-brand to-teal-deep p-6 text-black sm:rounded-[2rem] sm:p-12">
                    <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/30 blur-2xl sm:h-64 sm:w-64 sm:blur-3xl" />
                    <Icon name="Gift" className="pointer-events-none absolute -bottom-8 right-4 h-40 w-40 rotate-12 text-black/10 sm:right-8 sm:h-52 sm:w-52" />
                    <div className="relative max-w-xl">
                        <span className="text-xs font-extrabold uppercase tracking-widest text-black/60">Refer & earn</span>
                        <h2 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">Get {referral.reward} for every friend</h2>
                        <p className="mt-3 font-medium text-black/70">{referral.text}</p>
                        <button
                            onClick={copy}
                            className="mt-6 inline-flex min-h-12 w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-full bg-black px-6 py-3 font-mono text-sm font-bold tracking-widest text-teal-brand transition active:scale-[0.98] sm:mt-7 sm:w-auto sm:justify-start sm:hover:scale-[1.03]"
                        >
                            {referral.code}
                            <span className="font-sans text-xs font-semibold text-white/70">{copied ? 'Copied ✓' : 'Tap to copy'}</span>
                        </button>
                    </div>
                </div>
            </Reveal>
        </section>
    )
}

/* ───────────── Help ───────────── */
function Help() {
    const [openId, setOpenId] = useState(faqs[0].id)

    return (
        <section id="help" className="scroll-mt-28 pt-16 sm:pt-24">
            <SectionHead eyebrow="We are here" title="Help & support" />
            <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
                <Reveal className="min-w-0">
                    <div className="space-y-3">
                        {faqs.map((f) => {
                            const open = openId === f.id
                            return (
                                <div key={f.id} className={`glass rounded-2xl transition duration-300 ${open ? 'border-teal-brand/40' : ''}`}>
                                    <button
                                        onClick={() => setOpenId(open ? null : f.id)}
                                        aria-expanded={open}
                                        className="flex min-h-14 w-full items-center justify-between gap-4 px-4 py-4 text-left font-semibold sm:px-5"
                                    >
                                        <span className="min-w-0">{f.q}</span>
                                        <Icon
                                            name="ChevronDown"
                                            className={`h-5 w-5 shrink-0 text-teal-brand transition duration-300 ${open ? 'rotate-180' : ''}`}
                                        />
                                    </button>
                                    <div
                                        className={`grid transition-all duration-300 ease-out ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                                            }`}
                                    >
                                        <div className="overflow-hidden px-4 text-sm leading-relaxed text-ink/65 sm:px-5">
                                            <p className="pb-5">{f.a}</p>
                                        </div>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </Reveal>

                <Reveal delay={120} className="min-w-0">
                    <div className="space-y-4">
                        {supportChannels.map((c) => (
                            <a key={c.id} href={c.href} className="glass-strong group flex items-center gap-4 rounded-2xl p-4 active:scale-[0.99] sm:p-5">
                                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-teal-brand/10 transition group-hover:scale-110">
                                    <Icon name={c.icon} className="h-5 w-5 text-teal-brand" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="font-bold">{c.title}</p>
                                    <p className="truncate text-sm text-ink/55">{c.desc}</p>
                                    <p className="mt-1 truncate text-sm font-semibold text-teal-brand">{c.cta}</p>
                                </div>
                                <Icon name="ArrowRight" className="h-5 w-5 shrink-0 text-ink/40 transition group-hover:translate-x-1 group-hover:text-teal-brand" />
                            </a>
                        ))}
                    </div>
                </Reveal>
            </div>
        </section>
    )
}

/* ───────────── Page ───────────── */
export default function CustomerHome({ update }) {
    const navigate = useNavigate()
    const { services: catalogServices, today } = useCatalog()
    const { user, renameCar } = useAuth()
    const [bookings, setBookings] = useState(null) // null = still loading
    const [bookingsError, setBookingsError] = useState('')
    const [sheet, setSheet] = useState(null) // null = closed, object = prefill

    useEffect(() => {
        let off = false
        api
            .myBookings()
            .then((list) => {
                if (off) return
                setBookings(list)
                setBookingsError('')
            })
            .catch((e) => {
                if (off) return
                setBookings([])
                setBookingsError(e.message)
            })
        return () => {
            off = true
        }
    }, [])

    if (!user) return null

    const cars = user.cars ?? []
    const addresses = user.addresses ?? []
    const defaultCar = cars.find((c) => c.isDefault) ?? cars[0]
    const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0]

    const list = bookings ?? []
    const completed = list.filter((b) => b.status === 'completed').sort((a, b) => b.date.localeCompare(a.date))
    const approvalBookings = list.filter((b) => b.stage === 'awaiting_approval')
    const runningBookings = list.filter((b) => b.stage === 'ongoing')
    const upcomingList = list
        .filter((b) => ['booked', 'assigned'].includes(b.stage) && b.date >= today)
        .sort((a, b) => a.date.localeCompare(b.date))

    // Prefills the booking with the chosen (or default) car and address, then jumps to the booking section.
    // Picks that don't exist in the real catalog are dropped, so a stale id never breaks the form.
    // const onBook = (patch = {}) => {
    //     const car = patch.car ?? defaultCar
    //     const addr = patch.address ?? defaultAddress
    //     const next = {}
    //     if (patch.serviceId && catalogServices.some((s) => s.id === patch.serviceId)) next.serviceId = patch.serviceId
    //     if (car) {
    //         next.brandId = car.brandId
    //         next.modelId = car.modelId
    //     }
    //     const text = patch.addressText ?? (addr ? addressLine(addr) : '')
    //     if (text) next.address = text
    //     // car known: skip straight to package (or to the slot if the package is already chosen)
    //     next.step = !car ? 0 : next.serviceId ? 3 : 2
    //     update(next)
    //     navigate('/#booking')
    // }

    const onBook = (patch = {}) => setSheet(patch)
    const refreshBookings = () =>
        api.myBookings().then((list) => {
            setBookings(list)
            setBookingsError('')
        }).catch((e) => setBookingsError(e.message))

    return (
        <main className="pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[calc(6rem_+_env(safe-area-inset-top))] sm:pt-[calc(7rem_+_env(safe-area-inset-top))] lg:pt-[calc(8rem_+_env(safe-area-inset-top))]">
            <div className="mx-auto max-w-[1480px] pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] lg:px-10">
                {bookingsError && (
                    <p role="alert" className="mb-5 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                        Could not load your bookings: {bookingsError}
                    </p>
                )}
                <Welcome
                    user={{ ...user, cars, addresses }}
                    bookings={bookings}
                    today={today}
                    lastService={completed[0]}
                    upcoming={upcomingList[0]}
                    approvalBookings={approvalBookings}
                    runningBookings={runningBookings}
                    upcomingCount={upcomingList.length}
                    completedCount={completed.length}
                    defaultCar={defaultCar}
                    defaultAddress={defaultAddress}
                    onBook={onBook}
                />
                <Garage user={{ ...user, cars, addresses }} onRename={renameCar} onBook={onBook} />
                <ServiceGrid onBook={onBook} />
                <Offers />
                <HistoryAndTips history={completed.slice(0, 4)} loading={bookings === null} onBook={onBook} />
                <Referral />
                <Help />
            </div>

            {sheet && (
                <BookingModal
                    initial={sheet}
                    lastServiceKey={list.find((b) => b.status !== 'cancelled')?.serviceKey}
                    onClose={() => setSheet(null)}
                    onBooked={refreshBookings}
                />
            )}
        </main>
    )
}