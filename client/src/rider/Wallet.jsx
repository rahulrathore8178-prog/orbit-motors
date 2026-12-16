import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Hourglass, Wallet as WalletIcon } from 'lucide-react'
import { PrimaryButton, inr } from '../components/ui'
import { riderApi } from './riderApi'
import { FullSpinner, Notice, formatDateTime } from './riderUi'
import WithdrawSheet from './WithdrawSheet'

const REFRESH_MS = 30_000 // picks up the admin's decision without a manual reload

const WITHDRAWAL_PILL = {
    pending: ['In review', 'bg-amber-400/15 text-amber-300'],
    approved: ['Paid', 'bg-emerald-400/15 text-emerald-300'],
    rejected: ['Rejected', 'bg-red-400/15 text-red-300'],
}

const Stat = ({ label, value }) => (
    <div className="min-w-0">
        <p className="text-[0.65rem] font-bold uppercase tracking-widest text-black/55">{label}</p>
        <p className="mt-0.5 truncate text-lg font-extrabold tabular-nums">{value}</p>
    </div>
)

function Transaction({ tx }) {
    const isEarning = tx.kind === 'earning'
    const Icon = isEarning ? ArrowDownLeft : ArrowUpRight
    const [pillText, pillStyle] = WITHDRAWAL_PILL[tx.status] ?? []
    const amountStyle = isEarning ? 'text-emerald-300' : tx.status === 'rejected' ? 'text-ink/40 line-through' : 'text-ink'

    return (
        <li className="flex items-center gap-3 py-3.5">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${isEarning ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/10 text-ink/70'}`}>
                <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{tx.title}</p>
                <p className="truncate text-xs text-ink/50">{[tx.subtitle, formatDateTime(tx.at)].filter(Boolean).join(' · ')}</p>
            </div>
            <div className="flex flex-col items-end gap-1">
                <p className={`text-sm font-extrabold tabular-nums ${amountStyle}`}>
                    {isEarning ? '+' : '−'}
                    {inr(tx.amount)}
                </p>
                {pillText && <span className={`rounded-full px-2.5 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide ${pillStyle}`}>{pillText}</span>}
            </div>
        </li>
    )
}

export default function Wallet() {
    const [wallet, setWallet] = useState(null)
    const [error, setError] = useState('')
    const [sent, setSent] = useState('')
    const [sheetOpen, setSheetOpen] = useState(false)

    const load = useCallback(async () => {
        try {
            setWallet(await riderApi.wallet())
            setError('')
        } catch (err) {
            setError(err.message)
        }
    }, [])

    useEffect(() => {
        load()
        const timer = setInterval(load, REFRESH_MS)
        return () => clearInterval(timer)
    }, [load])

    const closeSheet = useCallback(() => setSheetOpen(false), [])
    const openSheet = () => {
        setSent('')
        setSheetOpen(true)
    }

    const submit = async (amount) => {
        setWallet(await riderApi.requestWithdrawal(amount))
        setSent(`Withdrawal of ${inr(amount)} requested. It's waiting for admin approval.`)
    }

    const canWithdraw = wallet && !wallet.hasPending && wallet.available >= wallet.minAmount
    const helper = !wallet
        ? ''
        : wallet.hasPending
            ? 'You can request again once your current withdrawal is decided.'
            : wallet.available < wallet.minAmount
                ? `Minimum withdrawal is ${inr(wallet.minAmount)}.`
                : ''

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-3">
                <Link to="/rider" aria-label="Back to home" className="grid h-10 w-10 place-items-center rounded-full bg-white/5 transition hover:bg-white/10">
                    <ArrowLeft className="h-5 w-5" />
                </Link>
                <h1 className="text-2xl font-extrabold">Wallet</h1>
            </div>

            <Notice>{error}</Notice>
            <Notice kind="success">{sent}</Notice>

            {!wallet ? (
                !error && <FullSpinner />
            ) : (
                <>
                    <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#ffe066] via-teal-brand to-[#f59e0b] p-6 text-black shadow-[0_24px_60px_-20px_rgba(250,204,21,0.75)]">
                        <span aria-hidden className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/20 blur-2xl" />
                        <span aria-hidden className="absolute -bottom-12 -left-8 h-36 w-36 rounded-full bg-black/10 blur-2xl" />
                        <div className="relative">
                            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-black/65">
                                <WalletIcon className="h-4 w-4" /> Available balance
                            </p>
                            <p className="mt-3 truncate text-5xl font-extrabold tabular-nums tracking-tight">{inr(wallet.available)}</p>
                            {wallet.held > 0 && (
                                <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-black/10 px-3 py-1 text-xs font-bold">
                                    <Hourglass className="h-3.5 w-3.5" /> {inr(wallet.held)} on hold for approval
                                </p>
                            )}
                            <div className="mt-6 grid grid-cols-2 gap-3 border-t border-black/10 pt-4">
                                <Stat label="Total earned" value={inr(wallet.earned)} />
                                <Stat label="Withdrawn" value={inr(wallet.withdrawn)} />
                            </div>
                        </div>
                    </section>

                    <div className="space-y-2">
                        <PrimaryButton type="button" onClick={openSheet} disabled={!canWithdraw} className="w-full">
                            <ArrowUpRight className="h-5 w-5" /> Withdraw money
                        </PrimaryButton>
                        {helper && <p className="text-center text-xs text-ink/50">{helper}</p>}
                    </div>

                    <section>
                        <h2 className="mb-3 text-lg font-bold">Transactions</h2>
                        {wallet.transactions.length === 0 ? (
                            <p className="glass-strong rounded-3xl p-5 text-center text-sm text-ink/60">No activity yet. Approved jobs show up here.</p>
                        ) : (
                            <ul className="glass-strong divide-y divide-white/10 rounded-3xl px-5">
                                {wallet.transactions.map((tx) => (
                                    <Transaction key={`${tx.kind}-${tx.id}`} tx={tx} />
                                ))}
                            </ul>
                        )}
                    </section>
                </>
            )}

            <WithdrawSheet open={sheetOpen} available={wallet?.available ?? 0} minAmount={wallet?.minAmount ?? 0} onClose={closeSheet} onSubmit={submit} />
        </div>
    )
}