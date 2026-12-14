import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useGsap } from '../utils/motion'

/** Bottom sheet on phones, centred dialog on bigger screens. */
export default function Sheet({ eyebrow, title, onClose, children, footer }) {
    const panel = useGsap((g, el) => {
        const phone = window.innerWidth < 768
        g.from(el, { y: phone ? '100%' : 24, autoAlpha: phone ? 1 : 0, duration: 0.45, ease: 'power3.out', clearProps: 'all' })
    }, 'enter')
    const close = useRef(onClose)
    close.current = onClose

    useEffect(() => {
        const prev = document.documentElement.style.overflow
        document.documentElement.style.overflow = 'hidden'
        const onKey = (e) => e.key === 'Escape' && close.current()
        window.addEventListener('keydown', onKey)
        return () => {
            document.documentElement.style.overflow = prev
            window.removeEventListener('keydown', onKey)
        }
    }, [])

    return createPortal(
        <div className="fixed inset-0 z-[90] flex items-end justify-center md:items-center md:p-6" role="dialog" aria-modal="true" aria-label={title}>
            <div className="absolute inset-0 bg-black/75" onClick={onClose} />
            <div ref={panel} className="relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[1.75rem] border border-teal-brand/20 bg-[#0e0e0e] shadow-2xl supports-[height:100dvh]:max-h-[92dvh] md:max-w-2xl md:rounded-[1.75rem]">
                <header className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
                    <div className="min-w-0">
                        {eyebrow && <p className="text-xs font-bold uppercase tracking-widest text-teal-brand">{eyebrow}</p>}
                        <h2 className="truncate text-xl font-extrabold">{title}</h2>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Close" className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/15 transition hover:bg-white/10 active:scale-95">
                        <X className="h-5 w-5" />
                    </button>
                </header>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
                {footer && <footer className="shrink-0 border-t border-white/10 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">{footer}</footer>}
                {!footer && <div className="shrink-0 pb-[env(safe-area-inset-bottom)]" />}
            </div>
        </div>,
        document.body,
    )
}