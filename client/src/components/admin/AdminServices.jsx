import { useEffect, useState } from 'react'
import { api } from '../../api'
import { Icon, inr } from '../ui'
import AdminServiceStatus from './AdminServiceStatus'
import ServiceForm from './ServiceForm'
import { ErrorNote, SubTabs } from './AdminUI'
import { useServiceController } from './useServiceController'
import SameDaySettings from './SameDaySettings'
import AdminSlots from './AdminSlots'

const NEW = '__new__'

export default function AdminServices() {
  const { services, error, save, remove, replace } = useServiceController()
  const [tab, setTab] = useState('manage')
  const [editing, setEditing] = useState(null)
  const [categories, setCategories] = useState([])
  useEffect(() => { api.admin.categories().then(setCategories).catch(() => { }) }, [])

  const submit = (key) => async (data) => {
    await save(key, data)
    setEditing(null)
  }

  return (
    <div className="space-y-5">
      <SameDaySettings />
      <SubTabs label="Services section" value={tab} onChange={setTab} tabs={[['manage', 'Manage'], ['status', 'Status'], ['slots', 'Slot timings']]} />
      <ErrorNote>{error}</ErrorNote>
      {tab === 'slots' && <AdminSlots />}
      {!services && !error && tab !== 'slots' && <p className="px-5 py-10 text-center text-ink/60">Loading…</p>}

      {services && tab === 'status' && <AdminServiceStatus services={services} onSaved={replace} />}

      {services && tab === 'manage' && (
        <>
          <button onClick={() => setEditing(NEW)} className="rounded-full bg-teal-brand px-5 py-2 text-xs font-bold text-black">+ Add service</button>
          {editing === NEW && (
            <div className="panel-in glass-strong rounded-3xl">
              <ServiceForm categories={categories} onSave={submit(null)} onCancel={() => setEditing(null)} />
            </div>
          )}
          <div className="glass-strong overflow-hidden rounded-3xl">
            {services.map((s) => (
              <div key={s.key} className="border-t border-white/10 first:border-t-0">
                <div className="flex flex-wrap items-center gap-3 p-5 text-sm">
                  <Icon name={s.icon} className="h-5 w-5 text-teal-brand" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{s.name}</p>
                    <p className="text-ink/60">from {inr(s.price)} · {s.duration} min</p>
                  </div>
                  <button onClick={() => setEditing(editing === s.key ? null : s.key)} className="text-xs font-semibold text-teal-brand">Edit</button>
                  <button onClick={() => window.confirm(`Delete ${s.name}? Past bookings are kept.`) && remove(s.key)} className="text-xs font-semibold text-red-300">Delete</button>
                </div>
                {editing === s.key && <div className="panel-in"><ServiceForm categories={categories} service={s} onSave={submit(s.key)} onCancel={() => setEditing(null)} /></div>}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}