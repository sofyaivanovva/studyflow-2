import { useCallback, useEffect, useState } from 'react'
import { ApiError, listTasks } from '../api/client'
import { loadUpcomingDeadlines } from '../api/upcomingDeadlines'
import { useRequest } from '../api/useRequest'
import { ErrorState } from '../components/ErrorState'
import { DeadlineTime } from '../components/DeadlineTime'
import { PartialLoadingState } from '../components/PartialLoadingState'
import { TaskFilters } from '../components/TaskFilters'
import { TaskForm } from '../components/TaskForm'
import { TaskTable } from '../components/TaskTable'
import { ValidationErrorState } from '../components/ValidationErrorState'
import { Button, Card } from '../components/ui'
import { invalidCourseIdMessage, isValidCourseId } from '../types/courseId'
import type { TaskFiltersValue, TaskPage } from '../types/tasks'

const defaults: TaskFiltersValue = { courseId: '', limit: 20, offset: 0 }

function readFilters(): TaskFiltersValue {
  const params = new URLSearchParams(window.location.search)
  const limit = Number(params.get('limit'))
  const offset = Number(params.get('offset'))
  return {
    courseId: params.get('course_id') ?? '',
    limit: Number.isInteger(limit) && limit >= 1 && limit <= 100 ? limit : defaults.limit,
    offset: Number.isSafeInteger(offset) && offset >= 0 ? offset : defaults.offset,
  }
}

function writeFilters(filters: TaskFiltersValue) {
  const url = new URL(window.location.href)
  for (const [name, value] of Object.entries({
    course_id: filters.courseId,
    limit: filters.limit === defaults.limit ? '' : String(filters.limit),
    offset: filters.offset === defaults.offset ? '' : String(filters.offset),
  })) {
    if (value) url.searchParams.set(name, value)
    else url.searchParams.delete(name)
  }
  if (url.href !== window.location.href) window.history.pushState(null, '', url)
}

function visibleRange(page: TaskPage) {
  const first = page.filters.offset + 1
  const last = page.filters.offset + page.tasks.length
  return page.tasks.length ? `${first}–${last} из ${page.total}` : `0 из ${page.total}`
}

async function loadTaskPage(filters: TaskFiltersValue, signal: AbortSignal): Promise<TaskPage> {
  if (filters.courseId && !isValidCourseId(filters.courseId)) {
    throw new ApiError(invalidCourseIdMessage, 422, 'VALIDATION_ERROR', 'course_id')
  }
  const courseId = filters.courseId ? BigInt(filters.courseId) : undefined
  const page = await listTasks({ course_id: courseId, limit: filters.limit, offset: filters.offset }, signal)
  return { ...page, filters }
}

export function TasksPage() {
  const [filters, setFilters] = useState(readFilters)
  const [courseId, setCourseId] = useState(filters.courseId)
  const [invalidCourse, setInvalidCourse] = useState(false)
  const [draftOpen, setDraftOpen] = useState(false)

  useEffect(() => {
    function restoreFilters() {
      const previous = readFilters()
      setFilters(previous)
      setCourseId(previous.courseId)
      setInvalidCourse(false)
    }
    window.addEventListener('popstate', restoreFilters)
    return () => window.removeEventListener('popstate', restoreFilters)
  }, [])

  const loadTasks = useCallback((signal: AbortSignal) => loadTaskPage(filters, signal), [filters])
  const { result, retry } = useRequest(loadTasks)
  const loadDeadlines = useCallback((signal: AbortSignal) => loadUpcomingDeadlines(
    filters.courseId ? BigInt(filters.courseId) : undefined, signal,
  ), [filters.courseId])
  const { result: deadlines, retry: retryDeadlines } = useRequest(
    !filters.courseId || isValidCourseId(filters.courseId) ? loadDeadlines : null,
  )

  function navigate(next: TaskFiltersValue) {
    writeFilters(next)
    setFilters(next)
    setCourseId(next.courseId)
    setInvalidCourse(false)
  }

  function apply(limit: number) {
    const value = courseId.trim()
    if (value && !isValidCourseId(value)) {
      setInvalidCourse(true)
      return
    }
    navigate({ courseId: value, limit, offset: 0 })
  }

  const apiError = result.status === 'error' && result.error instanceof ApiError ? result.error : null
  const courseRejected = courseId === filters.courseId && apiError?.field === 'course_id'
  const courseError = invalidCourse
    ? invalidCourseIdMessage
    : courseRejected ? apiError?.message : undefined
  const requestInvalid = apiError?.status === 422 || apiError?.code === 'COURSE_NOT_FOUND'
  const limitError = apiError?.field === 'limit' ? apiError.message : undefined
  const offsetError = apiError?.field === 'offset' ? apiError.message : undefined
  const formError = requestInvalid && !apiError?.field ? apiError?.message : undefined
  const page = result.data
  const canGoBack = filters.offset > 0 && result.status === 'ready'
  const canGoForward = result.status === 'ready' && filters.offset + filters.limit < result.data.total

  return (
    <main className="workspace">
      <div className="page-heading">
        <h1>Учебные задачи</h1>
        <Button onClick={() => setDraftOpen(true)}>
          <span aria-hidden="true">+</span> Создать задачу
        </Button>
      </div>
      <TaskFilters
        courseId={courseId}
        limit={filters.limit}
        courseError={courseError}
        limitError={limitError}
        formError={formError}
        onCourseChange={(value) => { setCourseId(value); setInvalidCourse(false) }}
        onApply={apply}
        onReset={() => navigate(defaults)}
      />

      <section className="deadlines panel" aria-labelledby="deadlines-title">
        <h2 id="deadlines-title">Ближайшие дедлайны</h2>
        {deadlines.status === 'loading' && (
          <PartialLoadingState>Загружаем сроки…</PartialLoadingState>
        )}
        {deadlines.status === 'ready' && (deadlines.data.length ? (
          <ul className="deadline-list">
            {deadlines.data.map((task) => (
              <li key={task.id}>
                <span className="task-id">#{task.id}</span>
                {task.due_at && <DeadlineTime value={task.due_at} />}
              </li>
            ))}
          </ul>
        ) : <p className="muted">Предстоящих дедлайнов нет.</p>)}
        {deadlines.status === 'error' && (
          <ErrorState
            message={deadlines.error instanceof ApiError ? deadlines.error.message : 'Не удалось загрузить сроки.'}
            onRetry={retryDeadlines}
          />
        )}
      </section>

      <section aria-labelledby="tasks-title">
        <Card className="tasks-panel">
          <div className="panel-heading">
            <h2 id="tasks-title">Список задач</h2>
            {page && <span className="result-count">Всего: {page.total}</span>}
          </div>
          {(!requestInvalid || Boolean(page?.tasks.length)) && (
            <TaskTable
              tasks={page?.tasks ?? []}
              total={page?.total}
              filtered={Boolean(filters.courseId)}
              loading={result.status === 'loading'}
              error={result.status === 'error' && !requestInvalid ? apiError?.message ?? 'Не удалось загрузить задачи.' : undefined}
              previous={result.status !== 'ready'}
              onRetry={retry}
              onReset={() => navigate(defaults)}
            />
          )}
          {offsetError && <ValidationErrorState id="task-offset-error" message={offsetError} />}
          {page && (
            <nav className="pagination" aria-label="Страницы задач" aria-describedby={offsetError ? 'task-offset-error' : undefined}>
              <Button variant="secondary" disabled={!canGoBack}
                onClick={() => navigate({ ...filters, offset: Math.max(0, filters.offset - filters.limit) })}>
                Назад
              </Button>
              <span aria-live="polite">{visibleRange(page)}</span>
              <Button variant="secondary" disabled={!canGoForward}
                onClick={() => navigate({ ...filters, offset: filters.offset + filters.limit })}>
                Далее
              </Button>
            </nav>
          )}
        </Card>
      </section>
      {draftOpen && <TaskForm initialCourseId={filters.courseId} onClose={() => setDraftOpen(false)} />}
    </main>
  )
}
