import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'

export const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * Runs a GSAP animation on the returned ref whenever `key` changes, and cleans it up on unmount.
 * Skipped for people who turned motion off.
 */
export function useGsap(animate, key) {
    const ref = useRef(null)
    useLayoutEffect(() => {
        if (!ref.current || reducedMotion()) return
        const ctx = gsap.context(() => animate(gsap, ref.current), ref)
        return () => ctx.revert()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key])
    return ref
}

/** Children marked with data-rise slide up one after another. */
export const rise = (g, root) => {
    const items = root.querySelectorAll('[data-rise]')
    if (items.length) g.from(items, { y: 18, autoAlpha: 0, duration: 0.5, stagger: 0.07, ease: 'power3.out', clearProps: 'all' })
}