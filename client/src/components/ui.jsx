import { useState } from 'react'
import { Link } from 'react-router-dom'
import emblem from '../assets/orbit-emblem.png'
import {
  Zap, Droplet, Droplets, Armchair, Gem, Car, CalendarClock, House, Sparkles,
  Leaf, ShieldCheck, CreditCard, Clock, MapPin, ChevronDown, ArrowRight, Star,
  Play, LocateFixed, Calendar, Check, ChevronLeft, ChevronRight, Menu, X,
  Pause, PartyPopper, User, Phone, Mail, Lock, LogOut, Wallet, Gift, SprayCan, ShowerHead, Waves, Brush, Wrench, Sun, Wind, Snowflake, Disc3
} from 'lucide-react'

const ICONS = {
  Zap, Droplet, Droplets, Armchair, Gem, Car, CalendarClock, House, Sparkles,
  Leaf, ShieldCheck, CreditCard, Clock, MapPin, ChevronDown, ArrowRight, Star,
  Play, LocateFixed, Calendar, Check, ChevronLeft, ChevronRight, Menu, X,
  Pause, PartyPopper, User, Phone, Mail, Lock, LogOut, Wallet, Gift,
  SprayCan, ShowerHead, Waves, Brush, Wrench, Sun, Wind, Snowflake, Disc3,
}

export const SERVICE_ICONS = [
  'Sparkles', 'Zap', 'Droplet', 'Droplets', 'SprayCan', 'ShowerHead', 'Waves', 'Car', 'Armchair', 'Gem',
  'ShieldCheck', 'Brush', 'Wrench', 'Sun', 'Wind', 'Snowflake', 'Leaf', 'Star', 'Clock', 'Disc3',
]

export function Icon({ name, ...props }) {
  const C = ICONS[name] || Sparkles
  return <C {...props} />
}

/** Image with a dark gradient fallback if the remote URL fails. */
export function Img({ src, alt = '', className = '', ...rest }) {
  const [failed, setFailed] = useState(false)
  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`bg-gradient-to-br from-[#161616] via-[#0d0d0d] to-[#3a2f05] ${className}`}
      />
    )
  }
  return (
    <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={className} {...rest} />
  )
}

/** The Orbit emblem on its own (wheel inside the orbit rings). */
export function LogoMark({ className = 'h-10' }) {
  return (
    <img
      src={emblem}
      alt=""
      draggable={false}
      className={`w-auto select-none drop-shadow-[0_0_14px_rgba(250,204,21,0.35)] transition duration-500 ${className}`}
    />
  )
}

export function Logo() {
  return (
    <Link to="/#home" aria-label="Orbit Motors home" className="group flex items-center gap-3 select-none">
      <LogoMark className="h-9 group-hover:scale-105 group-hover:drop-shadow-[0_0_20px_rgba(250,204,21,0.6)] sm:h-10" />
      <span className="flex flex-col leading-none max-[390px]:hidden">
        <span className="bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-[1.05rem] font-extrabold tracking-[0.34em] text-transparent">ORBIT</span>
        <span className="mt-1.5 flex items-center gap-2 text-[0.58rem] font-bold italic tracking-[0.55em] text-teal-brand">
          <span className="h-px w-3 bg-teal-brand/60" />MOTORS
        </span>
      </span>
    </Link>
  )
}

export function PrimaryButton({ children, className = '', ...props }) {
  return (
    <button
      {...props}
      className={`btn-shine relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full bg-gradient-to-b from-[#ffe066] to-teal-brand px-7 py-3.5 font-bold text-black shadow-[0_12px_30px_-8px_rgba(250,204,21,0.55)] transition hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-8px_rgba(250,204,21,0.75)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 ${className}`}
    >
      {children}
    </button>
  )
}

export function GhostButton({ children, className = '', ...props }) {
  return (
    <button
      {...props}
      className={`glass inline-flex items-center justify-center gap-2 rounded-full px-7 py-3.5 font-semibold text-ink transition hover:-translate-y-0.5 hover:border-teal-brand/50 hover:bg-white/10 ${className}`}
    >
      {children}
    </button>
  )
}

export const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN')

export const STATUS_STYLE = {
  pending: 'bg-amber-400/15 text-amber-300',
  confirmed: 'bg-emerald-400/15 text-emerald-300',
  completed: 'bg-white/10 text-ink/70',
  cancelled: 'bg-red-400/15 text-red-300',
}