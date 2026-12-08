import { Link } from 'react-router-dom'
import { Icon, PrimaryButton } from './ui'

const STEPS = [
  { icon: 'Phone', title: 'Sign in with your number', text: 'A one-time code, no password. New here? We create your account in under a minute.' },
  { icon: 'Car', title: 'Pick your car and package', text: 'Save your cars and addresses once, then book in a few taps next time.' },
  { icon: 'Calendar', title: 'Choose a slot', text: 'Your rider arrives at your door. Track every booking from your account.' },
]

/**
 * Shown on the public landing page in place of the booking wizard.
 * Customers must sign in (or create an account) before they can book a wash.
 * Keeps id="booking" so the existing "#booking" links across the page still land here.
 */
export default function BookingGate() {
  return (
    <section id="booking" className="relative mx-auto mt-32 max-w-[1200px] scroll-mt-24 px-5 lg:px-10">
      <div className="pointer-events-none absolute -left-10 top-10 -z-10 h-72 w-72 rounded-full bg-teal-brand/15 blur-3xl" />
      <div className="pointer-events-none absolute -right-10 bottom-0 -z-10 h-80 w-80 rounded-full bg-teal-brand/10 blur-3xl" />

      <div className="mb-12 text-center">
        <span className="glass inline-block rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-teal-brand">
          Slot booking
        </span>
        <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl">Book your wash</h2>
        <p className="mt-3 text-ink/60">Sign in once and your next wash is a few taps away.</p>
      </div>

      <div className="glass-strong rounded-[2rem] p-6 sm:p-10">
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-2xl border border-white/10 bg-white/5 p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-teal-brand text-black shadow-lg shadow-teal-brand/30">
                  <Icon name={s.icon} className="h-5 w-5" />
                </span>
                <span className="text-xs font-bold uppercase tracking-widest text-ink/50">Step {i + 1}</span>
              </div>
              <h3 className="mt-4 font-bold">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink/60">{s.text}</p>
            </li>
          ))}
        </ol>

        <div className="mt-10 flex flex-col items-center text-center">
          <Link to="/login">
            <PrimaryButton className="px-8">
              Sign in or create account <Icon name="ArrowRight" className="h-5 w-5" />
            </PrimaryButton>
          </Link>
          <p className="mt-4 flex items-center gap-2 text-sm text-ink/50">
            <Icon name="Lock" className="h-4 w-4 text-teal-brand" />
            Your number is used only to sign you in and to reach you about your wash.
          </p>
        </div>
      </div>
    </section>
  )
}
