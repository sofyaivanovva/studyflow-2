import { useEffect, useState } from 'react'

export type Loader<T> = (signal: AbortSignal) => Promise<T>

type Result<T> =
  | { status: 'loading' | 'idle'; data?: T }
  | { status: 'ready'; data: T }
  | { status: 'error'; data?: T; error: unknown }

type Completion<T> = {
  load: Loader<T>
  attempt: number
  result: Result<T>
}

export function useRequest<T>(load: Loader<T> | null) {
  const [attempt, setAttempt] = useState(0)
  const [completion, setCompletion] = useState<Completion<T>>()

  useEffect(() => {
    if (!load) return

    const controller = new AbortController()
    load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setCompletion({ load, attempt, result: { status: 'ready', data } })
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setCompletion((previous) => ({
            load,
            attempt,
            result: { status: 'error', error, data: previous?.result.data },
          }))
        }
      })
    return () => controller.abort()
  }, [load, attempt])

  let result: Result<T> = { status: 'idle' }
  if (load) {
    result = completion?.load === load && completion.attempt === attempt
      ? completion.result
      : { status: 'loading', data: completion?.result.data }
  }

  return { result, retry: () => setAttempt((previous) => previous + 1) }
}
