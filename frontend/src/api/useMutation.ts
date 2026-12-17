import { useRef, useState } from 'react'

export function useMutation() {
  const pending = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>()

  async function run<T>(request: () => Promise<T>, onSuccess: (value: T) => void) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError(undefined)
    try {
      onSuccess(await request())
    } catch (failure) {
      setError(failure)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  return { busy, error, clearError: () => setError(undefined), run }
}
