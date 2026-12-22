// Why a service is paused (the keys match the server's PAUSE_REASONS). A paused service stays on the menu but cannot be booked.
export const PAUSE_REASONS = { coming_soon: 'Coming soon', unavailable: 'Unavailable' }

/** The small "Coming soon" / "Unavailable" tag. Renders nothing when the service is running. */
export default function PauseTag({ reason, className = '' }) {
    if (!PAUSE_REASONS[reason]) return null
    return (
        <span className={`inline-flex w-fit items-center rounded-full bg-amber-400/15 px-2.5 py-1 text-[0.65rem] font-extrabold uppercase tracking-wider text-amber-300 ${className}`}>
            {PAUSE_REASONS[reason]}
        </span>
    )
}