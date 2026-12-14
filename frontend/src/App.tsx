import { useEffect, useState } from 'react'

import { checkHealth } from './api/client'

export function App() {
  const [status, setStatus] = useState('Проверяем API…')

  useEffect(() => {
    const controller = new AbortController()

    checkHealth(controller.signal)
      .then((healthy) => setStatus(healthy ? 'API доступен' : 'API недоступен'))
      .catch(() => {
        if (!controller.signal.aborted) {
          setStatus('API недоступен')
        }
      })

    return () => controller.abort()
  }, [])

  return (
    <main>
      <h1>StudyFlow</h1>
      <p>Учебный трекер дедлайнов</p>
      <p role="status">{status}</p>
    </main>
  )
}
