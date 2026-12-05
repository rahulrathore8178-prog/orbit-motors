import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { GhostButton, PrimaryButton } from '../ui'
import { useRider } from '../../rider/RiderAuth'
import { riderApi, storeTokens } from './riderApi'
import { Card, Field, Notice, inputCls } from '../../rider/riderUi'

// Each section reports its own result so one failure doesn't hide another's message.
function useSection() {
    const [state, setState] = useState({ error: '', ok: '', busy: false })
    const run = async (action, okMessage) => {
        setState({ error: '', ok: '', busy: true })
        try {
            await action()
            setState({ error: '', ok: okMessage, busy: false })
        } catch (err) {
            setState({ error: err.message, ok: '', busy: false })
        }
    }
    return [state, run]
}

function ProfileForm() {
    const { serviceman, setServiceman } = useRider()
    const [form, setForm] = useState({ name: serviceman.name })
    const [state, run] = useSection()
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

    const submit = (e) => {
        e.preventDefault()
        run(async () => setServiceman((await riderApi.updateMe(form)).serviceman), 'Profile updated')
    }

    return (
        <Card>
            <h2 className="mb-4 font-bold">Profile</h2>
            <form onSubmit={submit} className="space-y-4">
                <Field label="Name"><input value={form.name} onChange={set('name')} minLength={2} maxLength={80} required className={inputCls} /></Field>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                    <div><dt className="text-xs uppercase tracking-wide text-ink/40">Serviceman ID</dt><dd className="font-mono font-bold text-teal-brand">{serviceman.staffId}</dd></div>
                    <div><dt className="text-xs uppercase tracking-wide text-ink/40">Mobile</dt><dd>{serviceman.phone}</dd></div>
                </dl>
                <Notice>{state.error}</Notice>
                <Notice kind="success">{state.ok}</Notice>
                <PrimaryButton type="submit" disabled={state.busy} className="w-full">Save profile</PrimaryButton>
            </form>
        </Card>
    )
}

function EmergencyContact() {
    const { serviceman, refresh } = useRider()
    const saved = serviceman.emergencyContact
    const [form, setForm] = useState({ name: saved?.name ?? '', phone: saved?.phone ?? '', relation: saved?.relation ?? '' })
    const [state, run] = useSection()
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

    const submit = (e) => {
        e.preventDefault()
        const body = { phone: form.phone, ...(form.name && { name: form.name }), ...(form.relation && { relation: form.relation }) }
        run(async () => {
            await riderApi.saveEmergencyContact(body)
            await refresh()
        }, 'Emergency contact saved')
    }

    const remove = () =>
        run(async () => {
            await riderApi.clearEmergencyContact()
            await refresh()
            setForm({ name: '', phone: '', relation: '' })
        }, 'Emergency contact removed')

    return (
        <Card>
            <h2 className="mb-4 font-bold">Emergency contact</h2>
            <form onSubmit={submit} className="space-y-4">
                <Field label="Mobile number"><input type="tel" inputMode="numeric" value={form.phone} onChange={set('phone')} required className={inputCls} /></Field>
                <div className="grid grid-cols-2 gap-3">
                    <Field label="Name (optional)"><input value={form.name} onChange={set('name')} maxLength={60} className={inputCls} /></Field>
                    <Field label="Relation (optional)"><input value={form.relation} onChange={set('relation')} maxLength={30} className={inputCls} /></Field>
                </div>
                <Notice>{state.error}</Notice>
                <Notice kind="success">{state.ok}</Notice>
                <div className="flex gap-3">
                    <PrimaryButton type="submit" disabled={state.busy} className="flex-1">Save</PrimaryButton>
                    {saved && <GhostButton type="button" onClick={remove} disabled={state.busy} className="px-5">Remove</GhostButton>}
                </div>
            </form>
        </Card>
    )
}

function ChangePassword() {
    const [form, setForm] = useState({ currentPassword: '', newPassword: '' })
    const [state, run] = useSection()
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

    const submit = (e) => {
        e.preventDefault()
        run(async () => {
            const { tokens } = await riderApi.changePassword(form)
            storeTokens(tokens) // other devices are signed out; keep this one
            setForm({ currentPassword: '', newPassword: '' })
        }, 'Password changed. Other devices were signed out.')
    }

    return (
        <Card>
            <h2 className="mb-4 font-bold">Change password</h2>
            <form onSubmit={submit} className="space-y-4">
                <Field label="Current password"><input type="password" value={form.currentPassword} onChange={set('currentPassword')} autoComplete="current-password" required className={inputCls} /></Field>
                <Field label="New password" hint="At least 8 characters with a letter and a number"><input type="password" value={form.newPassword} onChange={set('newPassword')} autoComplete="new-password" required className={inputCls} /></Field>
                <Notice>{state.error}</Notice>
                <Notice kind="success">{state.ok}</Notice>
                <PrimaryButton type="submit" disabled={state.busy} className="w-full">Change password</PrimaryButton>
            </form>
        </Card>
    )
}

export default function Profile() {
    const { logout } = useRider()
    const navigate = useNavigate()
    const [state, run] = useSection()

    const signOut = async (everywhere) => {
        if (everywhere) {
            try {
                await riderApi.logoutAll()
            } catch (err) {
                return run(() => Promise.reject(err))
            }
        }
        await logout()
        navigate('/rider/login', { replace: true })
    }

    return (
        <div className="space-y-5">
            <h1 className="text-2xl font-extrabold">Profile</h1>
            <ProfileForm />
            <EmergencyContact />
            <ChangePassword />
            <Card className="space-y-3">
                <Notice>{state.error}</Notice>
                <GhostButton onClick={() => signOut(false)} className="w-full"><LogOut className="h-4 w-4" />Log out</GhostButton>
                <button onClick={() => signOut(true)} className="w-full py-2 text-sm font-semibold text-red-300 hover:underline">Log out from all devices</button>
            </Card>
        </div>
    )
}