import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell } from 'lucide-react'

export default function NotificationBell({ source, onOpen }) {
    const [data, setData] = useState({ items: [], unread: 0 })
    const [open, setOpen] = useState(false)
    const navigate = useNavigate()
    const load = () => source.list().then(setData).catch(() => { })

    useEffect(() => {
        load()
        const timer = setInterval(load, 15_000)
        return () => clearInterval(timer)
    }, [])

    const select = (n) => {
        setOpen(false)
        source.read(n._id).then(load).catch(() => { })
        onOpen?.()
        navigate(n.link)
    }

    return (
        <div className="relative">
            <button onClick={() => setOpen(!open)} aria-label={`Notifications, ${data.unread} unread`} className="relative p-2">
                <Bell className="h-5 w-5" />
                {data.unread > 0 && <span className="absolute right-0 top-0 rounded-full bg-teal-brand px-1 text-[0.6rem] font-bold text-black">{data.unread}</span>}
            </button>
            {open && (
                <ul className="absolute right-0 z-50 mt-2 max-h-96 w-72 overflow-y-auto rounded-2xl border border-white/10 bg-black p-2">
                    {data.items.length === 0 && <li className="p-3 text-sm text-ink/60">No notifications</li>}
                    {data.items.map((n) => (
                        <li key={n._id}>
                            <button onClick={() => select(n)} className={`w-full rounded-xl p-3 text-left text-sm hover:bg-white/5 ${n.readAt ? 'text-ink/50' : 'text-ink'}`}>
                                <b className="block">{n.title}</b>{n.message}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}