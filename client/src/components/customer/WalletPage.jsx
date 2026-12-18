import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownLeft, ArrowUpRight, Gift, LoaderCircle, Wallet } from 'lucide-react'
import { api } from '../../api'
import { inr } from '../ui'
import PromoShare from './PromoShare'

const when = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

export default function WalletPage() {
    const [wallet, setWallet] = useState(null)
    const [error, setError] = useState('')

    const load = useCallback(() => {
        setError('')
        api.getWallet().then(setWallet, (e) => setError(e.message))
    }, [])
    useEffect(load, [load])

    return (
        <main className="mx-auto min-h-screen max-w-2xl px-4 pb-20 pt-28 sm:pt-32">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Orbit <span className="text-teal-brand">wallet</span></h1>

            {error && (
                <p role="alert" className="mt-6 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                    {error} <button type="button" onClick={load} className="font-bold underline">Try again</button>
                </p>
            )}
            {!wallet && !error && <LoaderCircle aria-label="Loading wallet" className="mx-auto mt-16 h-8 w-8 animate-spin text-teal-brand" />}

            {wallet && (
                <div className="mt-6 space-y-6">
                    <section className="rounded-3xl bg-gradient-to-br from-teal-glow via-teal-brand to-teal-deep p-6 text-black">
                        <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-black/60"><Wallet className="h-4 w-4" /> Balance</p>
                        <p className="mt-2 text-5xl font-extrabold tabular-nums">{inr(wallet.balance)}</p>
                        <p className="mt-2 text-sm font-medium text-black/70">Use it on any wash. It cannot be withdrawn.</p>
                        <div className="mt-4 flex gap-6 text-sm font-bold">
                            <span>Earned {inr(wallet.earned)}</span>
                            <span>Used {inr(wallet.spent)}</span>
                        </div>
                    </section>

                    <section className="glass rounded-3xl p-5">
                        <h2 className="flex items-center gap-2 text-lg font-extrabold"><Gift className="h-5 w-5 text-teal-brand" /> Your promo code</h2>
                        <p className="mb-4 mt-1 text-sm text-ink/65">You get {inr(wallet.reward)} when a new customer pays for their first wash with your code.</p>
                        <PromoShare code={wallet.promoCode} />
                    </section>

                    <section>
                        <h2 className="text-lg font-extrabold">History</h2>
                        {wallet.transactions.length === 0 ? (
                            <p className="glass mt-3 rounded-2xl p-5 text-sm text-ink/60">Nothing yet. Share your code to earn your first {inr(wallet.reward)}.</p>
                        ) : (
                            <ul className="mt-3 space-y-2">
                                {wallet.transactions.map((t) => {
                                    const credit = t.type === 'credit'
                                    const Arrow = credit ? ArrowDownLeft : ArrowUpRight
                                    return (
                                        <li key={t.id} className="glass flex items-center gap-3 rounded-2xl p-4">
                                            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${credit ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/10 text-ink/70'}`}><Arrow className="h-5 w-5" /></span>
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate font-bold">{credit ? `Referral: ${t.friendName ?? 'a friend'}` : t.pending ? 'Held for wash (payment pending)' : 'Used on wash'}</span>
                                                <span className="block truncate text-xs text-ink/50">{when(t.at)}{!credit && ` · ${t.bookingCode}`}</span>
                                            </span>
                                            <span className={`shrink-0 font-extrabold tabular-nums ${credit ? 'text-emerald-300' : ''}`}>{credit ? '+' : '−'}{inr(t.amount)}</span>
                                        </li>
                                    )
                                })}
                            </ul>
                        )}
                    </section>
                    <Link to="/home" className="block text-center text-sm font-semibold text-ink/70">Back to home</Link>
                </div>
            )}
        </main>
    )
}