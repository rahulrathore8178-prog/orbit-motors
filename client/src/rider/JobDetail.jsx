import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Camera, Check, Lock, MapPin, Phone } from 'lucide-react'
import { mediaUrl } from '../api'
import { PrimaryButton, inr } from '../components/ui'
import { riderApi } from './riderApi'
import { currentPosition } from './useLocationSharing'
import { Card, FullSpinner, Notice, Spinner, StatusPill, dayName, formatDateTime, inputCls } from './riderUi'
import { paidLine } from '../components/paymentMode'
import { compressImage } from '../utils/compressImage'

const SIDES = ['front', 'back', 'left', 'right']

function PhotoSlot({ phase, side, photo, editable, uploading, onPick }) {
  const input = useRef(null)
  return (
    <div className="glass rounded-2xl p-2">
      <div className="relative aspect-4/3 overflow-hidden rounded-xl bg-black/40">
        {photo ? (
          <img key={photo.url} src={mediaUrl(photo.url)} alt={`${phase} ${side}`} loading="lazy" className="panel-in h-full w-full object-cover" />
        ) : (
          <div className="grid h-full place-items-center text-ink/30"><Camera className="h-7 w-7" /></div>
        )}
        {uploading && (
          <div className="absolute inset-0 grid place-items-center bg-black/60 text-teal-brand"><Spinner className="h-6 w-6" /></div>
        )}
        {photo && !uploading && (
          <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-emerald-500 text-black"><Check className="h-4 w-4" /></span>
        )}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 px-1">
        <span className="text-sm font-semibold capitalize">{side}</span>
        {editable && (
          <>
            <button
              type="button"
              disabled={uploading}
              onClick={() => input.current?.click()}
              className="min-h-10 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold transition hover:bg-white/20 active:scale-95 disabled:opacity-40"
            >
              {photo ? 'Retake' : 'Take photo'}
            </button>
            <input
              ref={input}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) onPick(file)
              }}
            />
          </>
        )}
      </div>
    </div>
  )
}

function PhotoSection({ title, phase, job, editable, uploadingKey, onPick }) {
  const done = job.photoChecklist[phase]
  const count = SIDES.filter((s) => done[s]).length
  return (
    <Card className="panel-in">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-bold">{title}</h2>
        <span className="text-xs font-semibold text-ink/50">{count}/4 photos</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {SIDES.map((side) => (
          <PhotoSlot
            key={side}
            phase={phase}
            side={side}
            photo={job.photos.find((p) => p.phase === phase && p.side === side)}
            editable={editable}
            uploading={uploadingKey.includes(`${phase}:${side}`)}
            onPick={(file) => onPick(phase, side, file)}
          />
        ))}
      </div>
    </Card>
  )
}

function EmergencyCancel({ job }) {
  const navigate = useNavigate()
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  if (job.status !== 'assigned' || new Date(job.scheduledAt) - Date.now() < 15 * 60_000) return null
  const submit = () => riderApi.emergencyCancel(job._id, reason).then(() => navigate('/rider/jobs')).catch((e) => setError(e.message))
  return (
    <Card>
      <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for emergency" className={inputCls} />
      <Notice>{error}</Notice>
      <button onClick={submit} disabled={reason.trim().length < 5} className="mt-3 w-full rounded-full border border-red-400/40 py-3 text-sm font-bold text-red-300 disabled:opacity-40">Emergency cancel</button>
    </Card>
  )
}

export default function JobDetail() {
  const { jobId } = useParams()
  const [job, setJob] = useState(null)
  const [error, setError] = useState('')
  const [uploadingKey, setUploadingKey] = useState([]) // several photos can be in progress
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const queue = useRef(Promise.resolve()) // uploads go one at a time, so saves never collide

  const load = useCallback(() => {
    riderApi
      .job(jobId)
      .then((d) => setJob(d.job))
      .catch((err) => setError(err.message))
  }, [jobId])
  useEffect(load, [load])

  // After "job done" the customer drives the next steps, so keep checking for them.
  const waiting = ['awaitingApproval', 'awaitingPayment', 'confirmCash'].includes(job?.status)
  useEffect(() => {
    if (!waiting) return
    const refresh = () => document.visibilityState === 'visible' && load()
    const timer = setInterval(refresh, 8000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [waiting, load])

  if (!job) return error ? <Notice>{error}</Notice> : <FullSpinner />

  const beforeDone = SIDES.every((s) => job.photoChecklist.before[s])
  const afterDone = SIDES.every((s) => job.photoChecklist.after[s])
  const working = job.status === 'inProgress' || job.status === 'rework'
  const mapsQuery = job.serviceLocation?.point?.coordinates
    ? job.serviceLocation.point.coordinates.slice().reverse().join(',')
    : job.serviceLocation?.address

  const pickPhoto = async (phase, side, file) => {
    const key = `${phase}:${side}`
    setError('')
    setUploadingKey((keys) => [...keys, key])
    try {
      const [photo, position] = await Promise.all([
        compressImage(file),
        Promise.race([currentPosition(), new Promise((resolve) => setTimeout(resolve, 5000, null))]),
      ])
      const form = new FormData()
      form.append('phase', phase)
      form.append('side', side)
      if (position) {
        form.append('latitude', position.latitude)
        form.append('longitude', position.longitude)
      }
      form.append('photo', photo, `${phase}-${side}.jpg`)

      const upload = queue.current.then(() => riderApi.uploadPhoto(job._id, form))
      queue.current = upload.catch(() => {})
      setJob((await upload).job)
    } catch (err) {
      setError(`${phase} ${side} photo: ${err.message}${err.status ? ` (code ${err.status})` : ''}`)
    } finally {
      setUploadingKey((keys) => keys.filter((k) => k !== key))
    }
  }

  const act = (call) => async () => {
    setBusy(true)
    setError('')
    try {
      const d = await call()
      setJob(d.job)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <Link to="/rider/jobs" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-ink/60 hover:text-ink"><ArrowLeft className="h-4 w-4" />Jobs</Link>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono font-bold tracking-wider text-teal-brand">{job.jobCode}</span>
          <StatusPill status={job.status} />
        </div>
        <h1 className="mt-3 text-xl font-extrabold">{job.serviceName}</h1>
        <dl className="mt-4 space-y-3 text-sm">
          <div><dt className="text-xs uppercase tracking-wide text-ink/40">When</dt><dd>{formatDateTime(job.scheduledAt)}</dd></div>
          {job.payout != null && <div><dt className="text-xs uppercase tracking-wide text-ink/40">You earn</dt><dd className="text-lg font-extrabold text-teal-brand">{inr(job.payout)}</dd></div>}
          <div>
            <dt className="text-xs uppercase tracking-wide text-ink/40">Vehicle</dt>
            <dd>{[job.vehicle?.make, job.vehicle?.model, job.vehicle?.color].filter(Boolean).join(' ') || '—'}{job.vehicle?.plateNumber ? ` · ${job.vehicle.plateNumber}` : ''}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-ink/40">Customer</dt>
            <dd className="flex flex-wrap items-center gap-x-3">
              {job.customer?.name}
              {job.customer?.phone && (
                <a href={`tel:${job.customer.phone}`} className="inline-flex items-center gap-1 font-semibold text-teal-brand"><Phone className="h-3.5 w-3.5" />{job.customer.phone}</a>
              )}
            </dd>
          </div>
          {job.serviceLocation?.address && (
            <div>
              <dt className="text-xs uppercase tracking-wide text-ink/40">Address</dt>
              <dd>{job.serviceLocation.address}</dd>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}`}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-teal-brand"
              >
                <MapPin className="h-3.5 w-3.5" />Open in Maps
              </a>
            </div>
          )}
          {job.servicemanNote && <div><dt className="text-xs uppercase tracking-wide text-ink/40">Your note</dt><dd>{job.servicemanNote}</dd></div>}
        </dl>
      </Card>

      {job.status === 'rework' && (
        <Notice>Customer asked for rework{job.customerDecision?.note ? `: ${job.customerDecision.note}` : '.'} Retake all 4 after photos once it is fixed.</Notice>
      )}

      {(job.serviceSnapshot?.includes?.length > 0 || job.serviceSnapshot?.riderInstructions?.length > 0) && (
        <Card className="space-y-4 text-sm">
          {job.serviceSnapshot.includes.length > 0 && (
            <div>
              <h2 className="mb-2 font-bold">Promised to the customer</h2>
              <ul className="space-y-1 text-ink/80">{job.serviceSnapshot.includes.map((t) => <li key={t}>• {t}</li>)}</ul>
            </div>
          )}
          {job.serviceSnapshot.riderInstructions.length > 0 && (
            <div>
              <h2 className="mb-2 font-bold">Your checklist</h2>
              <ul className="space-y-1 text-ink/80">{job.serviceSnapshot.riderInstructions.map((t) => <li key={t}>☐ {t}</li>)}</ul>
            </div>
          )}
        </Card>
      )}

      <Notice>{error}</Notice>

      {job.locked && job.status === 'assigned' && (
        <Card className="flex items-center gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-teal-brand/10 text-teal-brand"><Lock className="h-5 w-5" /></span>
          <div>
            <p className="font-bold">Opens {dayName(job.scheduledAt)}</p>
            <p className="text-sm text-ink/60">You can review the details now. Photos and Start unlock on the service day.</p>
          </div>
        </Card>
      )}

      {!(job.locked && job.status === 'assigned') && <PhotoSection title="Before photos" phase="before" job={job} editable={job.status === 'assigned'} uploadingKey={uploadingKey} onPick={pickPhoto} />}

      {job.status === 'assigned' && !job.locked && (
        <PrimaryButton
          onClick={() => window.confirm('Start this job now? This confirms the before photos show the customer\'s car.') && act(() => riderApi.startJob(job._id))()}
          disabled={!beforeDone || busy}
          className="w-full"
        >
          {busy ? 'Starting…' : beforeDone ? 'Confirm and start job' : 'Take all 4 before photos to start'}
        </PrimaryButton>
      )}

      {job.status === 'confirmCash' && (
        <Card className="space-y-4 !border-teal-brand/60">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-teal-brand">Confirm cash payment</p>
            <p className="mt-2 text-4xl font-extrabold tabular-nums">{job.cashDue != null ? inr(job.cashDue) : 'Cash'}</p>
            <p className="mt-1 text-sm text-ink/70">{job.customer?.name ?? 'The customer'} chose to pay in cash. Did you receive it? The job is complete and your earning is added only after you confirm.</p>
          </div>
          <PrimaryButton className="w-full" disabled={busy}
            onClick={() => window.confirm(`Confirm that you received ${job.cashDue != null ? inr(job.cashDue) : 'the cash'}?`) && act(() => riderApi.confirmCash(job._id, true))()}>
            {busy ? 'Saving…' : 'Yes, I received the cash'}
          </PrimaryButton>
          <button type="button" disabled={busy} className="min-h-11 w-full rounded-full border border-white/20 text-sm font-semibold disabled:opacity-40"
            onClick={() => window.confirm('Tell the customer you have not received the money?') && act(() => riderApi.confirmCash(job._id, false))()}>
            No, I haven’t received it
          </button>
        </Card>
      )}

      {(working || ['awaitingApproval', 'awaitingPayment', 'confirmCash', 'approved'].includes(job.status)) && (
        <PhotoSection title="After photos" phase="after" job={job} editable={working} uploadingKey={uploadingKey} onPick={pickPhoto} />
      )}

      {working && (
        <Card className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink/50">Note for the customer (optional)</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={3} className={inputCls} />
          </label>
          <PrimaryButton onClick={act(() => riderApi.completeJob(job._id, note.trim()))} disabled={!afterDone || busy} className="w-full">
            {busy ? 'Submitting…' : afterDone ? 'Mark job done' : 'Take all 4 after photos to finish'}
          </PrimaryButton>
        </Card>
      )}

      {job.status === 'awaitingApproval' && <Notice kind="success">Job submitted. Waiting for the customer to approve it.</Notice>}
      {job.status === 'awaitingPayment' && <Notice kind="success">Customer approved. Waiting for payment. If they pay online it completes on its own.</Notice>}
      {job.status === 'approved' && <Notice kind="success">{job.paymentMode ? `${paidLine(job)}. ` : 'Payment settled. '}This job is complete.</Notice>}
      {job.status === 'cancelled' && <Notice>This job was cancelled because the booking was cancelled.</Notice>}
      <EmergencyCancel job={job} />
    </div>
  )
}