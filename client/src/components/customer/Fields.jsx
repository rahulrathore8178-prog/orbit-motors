import { Icon } from '../ui'

export const inputCls = 'w-full bg-transparent text-[0.95rem] font-medium outline-none placeholder:text-ink/40'

// Strips everything except letters/digits; used to compare and store car numbers.
export const plateKey = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')

export function Field({ label, icon, error, hint, children }) {
    return (
        <div>
            <label className="mb-1.5 block px-1 text-sm font-semibold text-ink/70">{label}</label>
            <div
                className={`flex items-center gap-3 rounded-xl border bg-white/5 px-4 py-3.5 transition focus-within:border-teal-brand/60 focus-within:bg-white/[0.07] ${error ? 'border-red-400/60' : 'border-white/10'
                    }`}
            >
                {icon && <Icon name={icon} className="h-5 w-5 shrink-0 text-teal-brand" />}
                {children}
            </div>
            {error ? (
                <p className="mt-1.5 px-1 text-xs font-medium text-red-400">{error}</p>
            ) : (
                hint && <p className="mt-1.5 px-1 text-xs text-ink/45">{hint}</p>
            )}
        </div>
    )
}

/** Same split layout as the partner page: pitch on the left, form card on the right. */
export function AuthShell({ title, text, points, children }) {
    return (
        <main>
            <section className="relative min-h-screen overflow-hidden pb-16 pt-24 sm:pb-20 sm:pt-32">
                <div className="absolute inset-0 -z-10">
                    <div className="absolute inset-0 bg-gradient-to-r from-[#070707] via-[#070707]/90 to-[#070707]/60" />
                    <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#070707] to-transparent" />
                    <div className="absolute -left-20 top-1/3 h-80 w-80 rounded-full bg-teal-brand/15 blur-3xl" />
                    <div className="absolute -right-20 top-10 h-72 w-72 rounded-full bg-teal-brand/10 blur-3xl" />
                </div>

                <div className="mx-auto grid max-w-[1480px] items-start grid-cols-1 gap-7 px-4 sm:gap-12 sm:px-5 lg:grid-cols-2 lg:px-10">
                    <div className="animate-fade-up min-w-0 lg:sticky lg:top-32">
                        <h1 className="max-w-xl text-3xl font-extrabold leading-[1.1] tracking-tight sm:text-6xl">{title}</h1>
                        <p className="mt-3 max-w-md text-base sm:mt-7 sm:text-lg leading-relaxed text-ink/70">{text}</p>
                        <div className="mt-10 hidden space-y-4 sm:block">
                            {points.map((p) => (
                                <div key={p.title} className="glass flex items-start gap-4 rounded-2xl p-4">
                                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-teal-brand/10">
                                        <Icon name={p.icon} className="h-5 w-5 text-teal-brand" />
                                    </span>
                                    <div>
                                        <h3 className="font-bold">{p.title}</h3>
                                        <p className="mt-0.5 text-sm text-ink/60">{p.text}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="animate-fade-up min-w-0 [animation-delay:0.15s] lg:w-full lg:max-w-[560px] lg:justify-self-end">
                        {children}
                    </div>
                </div>
            </section>
        </main>
    )
}