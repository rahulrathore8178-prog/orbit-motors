import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import gsap from 'gsap'
import { reducedMotion } from '../utils/motion'
import { selectLoading, startLoading, stopLoading } from '../redux/slices/loadingSlice'

/*
 * The Orbit loader: the Orbit Motors emblem, painted in vector. A five-spoke alloy wheel (yellow brake caliper
 * stays put) spins fast inside the gold and graphite orbit rings, while small orbs travel around them.
 * The wheel is spun with GSAP; the rings pass BEHIND the top of the wheel and IN FRONT of its lower half, like the logo.
 */

const CX = 240
const CY = 128 // wheel centre
const RING_CY = 140 // orbit centre
const RINGS = [
    { rx: 218, ry: 50, w: 1.3, stroke: 'url(#ol-thin)' },
    { rx: 200, ry: 46, w: 8, stroke: 'url(#ol-dark)' },
    { rx: 150, ry: 36, w: 11, stroke: 'url(#ol-gold)' },
]
const ORBS = [
    { rx: 214, ry: 49, r: 7, gold: true, period: 5.2, phase: 5.3 },
    { rx: 150, ry: 36, r: 4, gold: true, period: 3.6, phase: 2.4 },
    { rx: 200, ry: 46, r: 3.4, gold: false, period: 4.4, phase: 0.6 },
    { rx: 214, ry: 49, r: 3, gold: false, period: 6.4, phase: 3.9 },
]

const polar = (r, deg) => [CX + r * Math.cos((deg * Math.PI) / 180), CY + r * Math.sin((deg * Math.PI) / 180)]
const caliper = (() => {
    const [x1, y1] = polar(60, -30)
    const [x2, y2] = polar(60, 30)
    const [x3, y3] = polar(40, 30)
    const [x4, y4] = polar(40, -30)
    return `M${x1} ${y1} A60 60 0 0 1 ${x2} ${y2} L${x3} ${y3} A40 40 0 0 0 ${x4} ${y4}Z`
})()
const frontArc = ({ rx, ry }) => `M${CX - rx} ${RING_CY} A${rx} ${ry} 0 0 0 ${CX + rx} ${RING_CY}`

export function OrbitLoader({ size = 280, label = 'Loading', className = '' }) {
    const root = useRef(null)

    useLayoutEffect(() => {
        const ctx = gsap.context(() => {
            const slow = reducedMotion()
            // fast, steady spin: one full turn about every half second
            const spin = gsap.to('[data-wheel]', { rotation: 360, svgOrigin: `${CX} ${CY}`, duration: slow ? 2.6 : 0.55, ease: 'none', repeat: -1 })
            spin.timeScale(0.15)
            gsap.to(spin, { timeScale: 1, duration: 0.9, ease: 'power2.out' }) // spins up from rest

            gsap.to('[data-glow]', { opacity: 0.55, scale: 1.06, svgOrigin: `${CX} 150`, duration: 1.1, yoyo: true, repeat: -1, ease: 'sine.inOut' })

            // orbs travel round their ring; the far half is smaller and fades behind the wheel
            root.current.querySelectorAll('[data-orb]').forEach((el) => {
                const o = ORBS[Number(el.dataset.orb)]
                const state = { t: o.phase }
                const place = () => {
                    const x = o.rx * Math.cos(state.t)
                    const y = o.ry * Math.sin(state.t)
                    const behind = y < 0
                    const hidden = behind && Math.abs(x) < 84
                    gsap.set(el, { x: x + CX, y: y + RING_CY, scale: behind ? 0.7 : 1.08, opacity: hidden ? 0 : behind ? 0.55 : 1 })
                }
                place()
                gsap.to(state, { t: state.t + Math.PI * 2, duration: slow ? o.period * 3 : o.period, ease: 'none', repeat: -1, onUpdate: place })
            })
        }, root)
        return () => ctx.revert()
    }, [])

    return (
        <div ref={root} role="status" aria-label={label} className={`flex flex-col items-center ${className}`}>
            <svg viewBox="0 0 480 270" width={size} height={(size * 270) / 480} className="overflow-visible" aria-hidden="true">
                <defs>
                    <radialGradient id="ol-glow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#facc15" stopOpacity="0.55" />
                        <stop offset="60%" stopColor="#f59e0b" stopOpacity="0.12" />
                        <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="ol-gold" x1="0" x2="1">
                        <stop offset="0" stopColor="#f59e0b" stopOpacity="0" />
                        <stop offset="0.14" stopColor="#fbbf24" />
                        <stop offset="0.5" stopColor="#fff08a" />
                        <stop offset="0.86" stopColor="#f59e0b" />
                        <stop offset="1" stopColor="#f59e0b" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="ol-dark" x1="0" x2="1">
                        <stop offset="0" stopColor="#6b7280" stopOpacity="0" />
                        <stop offset="0.25" stopColor="#8b919c" />
                        <stop offset="0.5" stopColor="#e5e7eb" />
                        <stop offset="0.78" stopColor="#4b5563" />
                        <stop offset="1" stopColor="#111" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="ol-thin" x1="0" x2="1">
                        <stop offset="0" stopColor="#facc15" stopOpacity="0" />
                        <stop offset="0.3" stopColor="#facc15" />
                        <stop offset="0.7" stopColor="#facc15" />
                        <stop offset="1" stopColor="#facc15" stopOpacity="0" />
                    </linearGradient>
                    <radialGradient id="ol-tyre" cx="50%" cy="42%" r="60%">
                        <stop offset="0" stopColor="#262626" />
                        <stop offset="1" stopColor="#050505" />
                    </radialGradient>
                    <linearGradient id="ol-rim" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stopColor="#9ca3af" />
                        <stop offset="0.5" stopColor="#3a3d44" />
                        <stop offset="1" stopColor="#15171a" />
                    </linearGradient>
                    <linearGradient id="ol-spoke" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0" stopColor="#d1d5db" />
                        <stop offset="0.45" stopColor="#6b7280" />
                        <stop offset="1" stopColor="#2a2d33" />
                    </linearGradient>
                    <linearGradient id="ol-caliper" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stopColor="#fde047" />
                        <stop offset="1" stopColor="#d97706" />
                    </linearGradient>
                    <radialGradient id="ol-orb-gold" cx="35%" cy="30%" r="75%">
                        <stop offset="0" stopColor="#fff8c4" />
                        <stop offset="0.45" stopColor="#f5b400" />
                        <stop offset="1" stopColor="#6b4600" />
                    </radialGradient>
                    <radialGradient id="ol-orb-dark" cx="35%" cy="30%" r="75%">
                        <stop offset="0" stopColor="#c7ccd4" />
                        <stop offset="0.45" stopColor="#3b3f46" />
                        <stop offset="1" stopColor="#050505" />
                    </radialGradient>
                    <linearGradient id="ol-ground" x1="0" x2="1">
                        <stop offset="0" stopColor="#facc15" stopOpacity="0" />
                        <stop offset="0.5" stopColor="#facc15" stopOpacity="0.9" />
                        <stop offset="1" stopColor="#facc15" stopOpacity="0" />
                    </linearGradient>
                    {/* a touch of brush-stroke roughness on the static artwork, so it reads as paint rather than clean vector */}
                    <filter id="ol-paint" x="-5%" y="-20%" width="110%" height="140%">
                        <feTurbulence type="fractalNoise" baseFrequency="0.035 0.08" numOctaves="2" seed="7" result="n" />
                        <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" />
                    </filter>
                    <filter id="ol-soft" x="-30%" y="-30%" width="160%" height="160%">
                        <feGaussianBlur stdDeviation="1.4" />
                    </filter>
                </defs>

                <ellipse data-glow cx={CX} cy="150" rx="200" ry="62" fill="url(#ol-glow)" />

                {/* orbit rings, behind the wheel */}
                <g data-ring transform={`rotate(-4 ${CX} ${RING_CY})`} filter="url(#ol-paint)" fill="none" strokeLinecap="round">
                    {RINGS.map((r) => (
                        <ellipse key={r.rx} cx={CX} cy={RING_CY} rx={r.rx} ry={r.ry} stroke={r.stroke} strokeWidth={r.w} />
                    ))}
                </g>

                {/* tyre */}
                <g data-wheel>
                    <circle cx={CX} cy={CY} r="92" fill="url(#ol-tyre)" stroke="#3f3f46" strokeWidth="1.4" />
                    <circle cx={CX} cy={CY} r="87" fill="none" stroke="#1d1d1f" strokeWidth="8" strokeDasharray="4.2 2.6" />
                    <circle cx={CX} cy={CY} r="79" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="2" strokeDasharray="70 428" strokeLinecap="round" />
                    {Array.from({ length: 12 }).map((_, i) => (
                        <rect key={i} x={CX - 1.2} y={CY - 77} width="2.4" height="6" rx="1" fill="#3b3b40" transform={`rotate(${i * 30} ${CX} ${CY})`} />
                    ))}
                    <circle cx={CX} cy={CY} r="68" fill="url(#ol-rim)" stroke="#9ca3af" strokeWidth="0.8" />
                    <circle cx={CX} cy={CY} r="60" fill="#0a0a0b" />
                </g>

                {/* brake caliper: stays still while the wheel turns */}
                <circle cx={CX} cy={CY} r="52" fill="none" stroke="#202226" strokeWidth="5" />
                <path d={caliper} fill="url(#ol-caliper)" stroke="#b45309" strokeWidth="0.8" />

                {/* spokes + hub */}
                <g data-wheel>
                    {Array.from({ length: 5 }).map((_, i) => (
                        <path
                            key={i}
                            d={`M${CX - 5} ${CY - 12} L${CX - 3.4} ${CY - 60} L${CX + 3.4} ${CY - 60} L${CX + 5} ${CY - 12}Z`}
                            fill="url(#ol-spoke)"
                            stroke="rgba(255,255,255,0.18)"
                            strokeWidth="0.6"
                            transform={`rotate(${i * 72} ${CX} ${CY})`}
                        />
                    ))}
                    <circle cx={CX} cy={CY} r="16" fill="#17181b" stroke="#9ca3af" strokeWidth="1" />
                    <circle cx={CX} cy={CY} r="8" fill="#0b0b0b" stroke="#fbbf24" strokeWidth="2.6" />
                    {Array.from({ length: 5 }).map((_, i) => (
                        <circle key={i} cx={CX} cy={CY - 12} r="1.5" fill="#d1d5db" transform={`rotate(${i * 72 + 36} ${CX} ${CY})`} />
                    ))}
                </g>

                {/* orbit rings, in front of the lower half of the wheel */}
                <g transform={`rotate(-4 ${CX} ${RING_CY})`} filter="url(#ol-paint)" fill="none" strokeLinecap="round">
                    {RINGS.map((r) => (
                        <path key={r.rx} d={frontArc(r)} stroke={r.stroke} strokeWidth={r.w} />
                    ))}
                </g>

                {/* orbs travelling along the rings */}
                <g transform={`rotate(-4 ${CX} ${RING_CY})`}>
                    {ORBS.map((o, i) => (
                        <circle key={i} data-orb={i} cx="0" cy="0" r={o.r} fill={o.gold ? 'url(#ol-orb-gold)' : 'url(#ol-orb-dark)'} />
                    ))}
                </g>

                {/* ground light under the tyre */}
                <ellipse cx={CX} cy="226" rx="120" ry="5" fill="url(#ol-ground)" filter="url(#ol-soft)" />
                <rect x="110" y="225" width="260" height="1.4" fill="url(#ol-ground)" />
            </svg>
            {label && <p className="mt-2 animate-pulse text-xs font-bold uppercase tracking-[0.4em] text-teal-brand/90">{label}</p>}
        </div>
    )
}

/** Fills the space of a page or section while its data loads. */
export function PageLoader({ label = 'Loading', size = 240, className = 'min-h-[55vh]' }) {
    return (
        <div className={`grid place-items-center ${className}`}>
            <OrbitLoader size={size} label={label} />
        </div>
    )
}

/** Full-screen loader (app start, sign-in check). Fades in and out. */
export function LoaderScreen({ show = true, label = 'Loading' }) {
    const ref = useRef(null)
    const [mounted, setMounted] = useState(show)

    useLayoutEffect(() => {
        if (show) setMounted(true)
    }, [show])

    useLayoutEffect(() => {
        if (!mounted || !ref.current) return
        if (show) gsap.fromTo(ref.current, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: 'power1.out' })
        else gsap.to(ref.current, { opacity: 0, duration: 0.3, ease: 'power1.in', onComplete: () => setMounted(false) })
    }, [show, mounted])

    if (!mounted) return null
    return (
        <div
            ref={ref}
            className="fixed inset-0 z-[300] grid place-items-center overflow-hidden bg-[#070707] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]"
        >
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal-brand/10 blur-3xl" />
            <div className="relative flex flex-col items-center px-6">
                <OrbitLoader size={Math.min(440, typeof window === 'undefined' ? 340 : window.innerWidth - 32)} label="" />
                <p className="mt-1 bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-2xl font-extrabold tracking-[0.35em] text-transparent">ORBIT</p>
                <p className="mt-1 flex items-center gap-3 text-[0.7rem] font-bold italic tracking-[0.6em] text-teal-brand">
                    <span className="h-px w-8 bg-teal-brand/50" />MOTORS<span className="h-px w-8 bg-teal-brand/50" />
                </p>
                <p className="mt-6 animate-pulse text-[0.65rem] font-semibold uppercase tracking-[0.35em] text-ink/45">{label}</p>
            </div>
        </div>
    )
}

/** Redux-driven overlay: shows while ANY screen reports it is loading (see useGlobalLoading). Waits briefly so quick loads never flash it. */
export function GlobalLoader() {
    const { pending, label } = useSelector(selectLoading)
    const [visible, setVisible] = useState(false)
    const shownAt = useRef(0)

    useEffect(() => {
        if (pending > 0) {
            const t = setTimeout(() => {
                shownAt.current = Date.now()
                setVisible(true)
            }, 180)
            return () => clearTimeout(t)
        }
        if (!visible) return
        const t = setTimeout(() => setVisible(false), Math.max(0, 700 - (Date.now() - shownAt.current))) // never a blink
        return () => clearTimeout(t)
    }, [pending, visible])

    return <LoaderScreen show={visible} label={label || 'Loading'} />
}

/** Tell the global loader this screen is waiting. Pass true while loading; it clears itself when false or on unmount. */
export function useGlobalLoading(active, label) {
    const dispatch = useDispatch()
    useEffect(() => {
        if (!active) return
        dispatch(startLoading(label))
        return () => {
            dispatch(stopLoading())
        }
    }, [active, label, dispatch])
}