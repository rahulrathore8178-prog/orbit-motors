import { useState } from 'react'
import { Check, Copy, MessageCircle, Share2 } from 'lucide-react'

export async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text)
    } catch {
        const ta = document.createElement('textarea')
        ta.value = text
        ta.style.cssText = 'position:fixed;opacity:0;font-size:16px'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        ta.remove()
    }
}

export const shareMessage = (code) =>
    `Shine without stepping out! 🚗✨ Orbit Motors washes your car at your doorstep. Use my promo code ${code} on your first wash: ${window.location.origin}`

/** The customer's code with copy, WhatsApp and "any app" sharing. */
export default function PromoShare({ code }) {
    const [copied, setCopied] = useState(false)
    const copy = async (text = code) => {
        await copyText(text)
        setCopied(true)
        setTimeout(() => setCopied(false), 1800)
    }
    // Phones open the system share sheet; browsers without one copy the whole message instead.
    const share = async () => {
        if (!navigator.share) return copy(shareMessage(code))
        await navigator.share({ title: 'Orbit Motors', text: shareMessage(code) }).catch(() => { })
    }
    const button = 'inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold transition active:scale-[0.98]'

    return (
        <div className="space-y-3">
            <button type="button" onClick={() => copy()} className="flex w-full items-center justify-between gap-3 rounded-2xl border border-dashed border-teal-brand/60 bg-black px-5 py-4 text-left">
                <span className="font-mono text-xl font-extrabold tracking-widest text-teal-brand">{code}</span>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-white/70" aria-live="polite">
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy'}
                </span>
            </button>
            <div className="flex flex-wrap gap-2">
                <a href={`https://wa.me/?text=${encodeURIComponent(shareMessage(code))}`} target="_blank" rel="noreferrer" className={`${button} bg-[#25D366] text-black`}>
                    <MessageCircle className="h-4 w-4" /> WhatsApp
                </a>
                <button type="button" onClick={share} className={`${button} bg-white text-black`}>
                    <Share2 className="h-4 w-4" /> More apps
                </button>
            </div>
        </div>
    )
}