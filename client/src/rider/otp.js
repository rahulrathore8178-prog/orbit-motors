import { useCallback, useEffect, useState } from 'react'

// Counts down once per second. start(30) begins a 30 second wait, e.g. before "Resend OTP" unlocks.
export function useCountdown() {
    const [seconds, setSeconds] = useState(0)
    useEffect(() => {
        if (seconds <= 0) return
        const t = setTimeout(() => setSeconds((s) => s - 1), 1000)
        return () => clearTimeout(t)
    }, [seconds])
    return [seconds, useCallback((n) => setSeconds(n), [])]
}

// One consistent console error for every service partner API call, so a failure is easy to pinpoint.
export const logError = (label, err) => console.error(`[ServicePartner] ${label}`, err, err?.message, err?.data)

export const tenDigits = (v) => String(v).replace(/\D/g, '').slice(-10)
export const sixDigits = (v) => String(v).replace(/\D/g, '').slice(0, 6)
export const toPhone = (v) => `+91${tenDigits(v)}`
export const isMobile = (v) => /^[6-9]\d{9}$/.test(tenDigits(v))