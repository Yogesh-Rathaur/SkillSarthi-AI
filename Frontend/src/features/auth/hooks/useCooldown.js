import { useCallback, useEffect, useState } from "react"

/** Counts down from `start(seconds)` to 0. Used for the "Resend code in 42s" button. */
export function useCooldown(initialSeconds = 0) {
    const [ remaining, setRemaining ] = useState(initialSeconds)

    useEffect(() => {
        if (remaining <= 0) return undefined
        const timer = setTimeout(() => setRemaining((r) => r - 1), 1000)
        return () => clearTimeout(timer)
    }, [ remaining ])

    const start = useCallback((seconds) => setRemaining(seconds), [])
    return [ remaining, start ]
}
