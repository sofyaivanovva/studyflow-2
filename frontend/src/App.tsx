import { checkHealth } from './api/client'
import { useRequest } from './api/useRequest'
import { PartialLoadingState } from './components/PartialLoadingState'
import { TasksPage } from './pages/TasksPage'

export function App() {
  const health = useRequest(checkHealth)
  const available = health.result.status === 'ready' && health.result.data

  return (
    <>
      <header className="site-header">
        <div className="header-content">
          <a href="/" className="brand">
            <span className="brand-icon" aria-hidden="true"><span /></span>
            StudyFlow
          </a>
          <div className="api-indicator">
            {health.result.status === 'loading' ? (
              <PartialLoadingState>Проверяем API…</PartialLoadingState>
            ) : (
              <>
                <span role="status" className={`status-pill ${available ? 'status-pill--available' : 'status-pill--unavailable'}`}>
                  <span aria-hidden="true" />{available ? 'API доступен' : 'API недоступен'}
                </span>
                {!available && <button className="button button--quiet" aria-label="Повторить проверку API" onClick={health.retry}>Повторить</button>}
              </>
            )}
          </div>
        </div>
      </header>
      <TasksPage />
    </>
  )
}
