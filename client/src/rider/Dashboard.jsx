import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, CalendarClock, CheckCircle2, ChevronRight, Clock, Hourglass, IndianRupee, TrendingUp, Wallet } from 'lucide-react'
import { inr } from '../components/ui'
import { useRider } from './RiderAuth'
import { riderApi } from './riderApi'
import GrowthChart from './GrowthChart'
import JobCard from './JobCard'
import { Avatar, Card, Notice, formatDate } from './riderUi'
import { PageLoader } from '../components/OrbitalLoader'

const REFRESH_MS = 30_000

function Tile({ icon: Icon, label, value, hint, highlight, to }) {
  const Root = to ? Link : 'div'
  return (
    <Root
      {...(to && { to })}
      className={`block min-w-0 rounded-3xl p-4 ${highlight ? 'bg-gradient-to-br from-[#ffe066] to-teal-brand text-black shadow-[0_18px_40px_-18px_rgba(250,204,21,0.8)]' : 'glass-strong'} ${to ? 'transition hover:border-teal-brand/40 active:scale-[0.97]' : ''}`}
    >
      <p className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-wide ${highlight ? 'text-black/70' : 'text-ink/50'}`}>
        <Icon className={`h-4 w-4 shrink-0 ${highlight ? '' : 'text-teal-brand'}`} />
        {label}
        {to && <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-ink/40" />}
      </p>
      <p className="mt-2 truncate text-2xl font-extrabold tabular-nums">{value}</p>
      {hint && <p className={`mt-0.5 text-xs ${highlight ? 'text-black/60' : 'text-ink/45'}`}>{hint}</p>}
    </Root>
  )
}

const Heading = ({ children }) => <h2 className="mb-3 text-lg font-bold">{children}</h2>

export default function Dashboard() {
  const { serviceman, refresh } = useRider()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    refresh().catch(() => { })
    try {
      setData(await riderApi.dashboard())
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }, [refresh])

  useEffect(() => {
    load()
    const timer = setInterval(load, REFRESH_MS)
    return () => clearInterval(timer)
  }, [load])

  const { earnings, counts, split, series, nextJob, cashToConfirm } = data ?? {}
  const leave = serviceman.displayStatus === 'onleave' ? serviceman.currentLeave : null

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link to="/rider/profile" aria-label="Your profile">
          <Avatar src={serviceman.photoUrl} name={serviceman.name} className="h-14 w-14 text-lg" />
        </Link>
        <div className="min-w-0">
          <p className="text-sm text-ink/60">Hello,</p>
          <h1 className="truncate text-2xl font-extrabold">{serviceman.name}</h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink/50"><Clock className="h-3.5 w-3.5" />Shift {serviceman.shiftLabel}</p>
        </div>
      </div>

      {leave && (
        <Notice kind="success">
          You are on leave until {formatDate(leave.endDate)}. <Link to="/rider/leaves" className="font-bold underline">Manage leave</Link>
        </Notice>
      )}
      <Notice>{error}</Notice>

      {cashToConfirm?.map((j) => (
        <Link key={j._id} to={`/rider/jobs/${j._id}`} className="block rounded-2xl bg-teal-brand px-4 py-3 text-sm font-bold text-black">
          Confirm cash for {j.jobCode}{j.cashDue != null ? ` · ${inr(j.cashDue)}` : ''} →
        </Link>
      ))}

      {!data ? (
        !error && <PageLoader label="Loading your jobs" size={220} />
      ) : (
        <>
          <GrowthChart series={series} />

          <section>
            <Heading>Earnings</Heading>
            <div className="grid grid-cols-2 gap-3">
              <Tile highlight icon={IndianRupee} label="Today" value={inr(earnings.today)} hint="Approved jobs" />
              <Tile icon={TrendingUp} label="Last 7 days" value={inr(earnings.week)} />
              <Tile icon={CalendarCheck} label="This month" value={inr(earnings.month)} />
              <Tile to="/rider/wallet" icon={Wallet} label="All time" value={inr(earnings.lifetime)} hint="Open wallet" />
            </div>
          </section>

          <section>
            <Heading>Your work</Heading>
            <div className="grid grid-cols-2 gap-3">
              <Tile icon={Clock} label="Today" value={counts.today} hint="jobs to do" />
              <Tile icon={CalendarClock} label="Tomorrow" value={counts.tomorrow} hint="jobs booked" />
              <Tile icon={CheckCircle2} label="Completed" value={counts.completed} hint="all time" />
              <Tile icon={Hourglass} label="In review" value={inr(earnings.pending)} hint={`${counts.awaiting} awaiting approval`} />
            </div>
          </section>

          <Card>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-bold">Pay per job</h2>
              <p className="text-xs text-ink/50">{inr(earnings.scheduled)} lined up</p>
            </div>
            <dl className="mt-3 divide-y divide-white/10 text-sm">
              {[
                ['Hatchback & sedan', 150, split.small],
                ['SUV & MUV', 200, split.large],
              ].map(([name, rate, done]) => (
                <div key={name} className="flex items-center justify-between gap-3 py-3">
                  <dt>
                    <p className="font-semibold">{name}</p>
                    <p className="text-xs text-ink/50">{done.jobs} done · {inr(done.earnings)} earned</p>
                  </dt>
                  <dd className="rounded-full bg-teal-brand/10 px-3 py-1 font-bold text-teal-brand">{inr(rate)}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">Next job</h2>
              <Link to="/rider/jobs" className="inline-flex min-h-10 items-center text-sm font-semibold text-teal-brand">
                View all{counts.upcoming > 1 ? ` (${counts.upcoming})` : ''}
              </Link>
            </div>
            {nextJob ? (
              <JobCard job={nextJob} />
            ) : (
              <Card className="text-center text-sm text-ink/60">No upcoming jobs. New assignments appear here automatically.</Card>
            )}
          </section>
        </>
      )}
    </div>
  )
}