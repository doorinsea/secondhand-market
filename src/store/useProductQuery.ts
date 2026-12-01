import { useEffect, useState } from 'react'

export function useProductQuery<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{
    load: typeof load
    attempt: number
    data?: T
    error?: unknown
  }>()

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ load, attempt, data })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setResult({ load, attempt, error })
      })
    return () => controller.abort()
  }, [load, attempt])

  const current = result?.load === load && result.attempt === attempt ? result : undefined
  return {
    data: current?.data,
    error: current?.error,
    loading: !current,
    retry: () => setAttempt((currentAttempt) => currentAttempt + 1),
  }
}
