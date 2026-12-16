import { Delete } from 'lucide-react'

export const MAX_DIGITS = 6 // up to ₹9,99,999

// Pure key logic, shared by the on-screen pad and the physical keyboard.
export const applyKey = (value, key) => {
    if (key === 'back') return value.slice(0, -1)
    if (value.length >= MAX_DIGITS) return value
    if (value === '' && key === '0') return value // no leading zero
    return value + key
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back']

export default function Numpad({ value, onChange }) {
    const press = (key) => {
        navigator.vibrate?.(8)
        onChange(applyKey(value, key))
    }

    return (
        <div className="grid grid-cols-3 gap-2.5" role="group" aria-label="Amount keypad">
            {KEYS.map((key) =>
                key === '' ? (
                    <span key="gap" />
                ) : (
                    <button
                        key={key}
                        type="button"
                        onClick={() => press(key)}
                        aria-label={key === 'back' ? 'Delete' : key}
                        className="grid min-h-16 place-items-center rounded-2xl bg-white/5 text-2xl font-bold transition hover:bg-white/10 active:scale-95 active:bg-teal-brand/20"
                    >
                        {key === 'back' ? <Delete className="h-6 w-6 text-ink/70" /> : key}
                    </button>
                ),
            )}
        </div>
    )
}