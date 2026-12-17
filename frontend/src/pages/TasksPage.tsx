import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, listTasks } from '../api/client'
import { useRequest } from '../api/useRequest'
import { EmptyState } from '../components/EmptyState'
import { ErrorState } from '../components/ErrorState'
import { FilledState } from '../components/FilledState'
import { LoadingState } from '../components/LoadingState'
import { PartialLoadingState } from '../components/PartialLoadingState'
import { TaskFilters } from '../components/TaskFilters'
import { TaskForm } from '../components/TaskForm'
import { DeadlineTime } from '../components/DeadlineTime'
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

function upcomingDeadlines(page: TaskPage | undefined) {
  return page?.tasks.filter((task) => task.due_at !== null).slice(0, 3) ?? []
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
  const openDraftButton = useRef<HTMLButtonElement>(null)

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
  const secondaryLoader = useCallback((signal: AbortSignal) => loadTaskPage({
    courseId: filters.courseId, limit: filters.limit, offset: 0,
  }, signal), [filters.courseId, filters.limit])
  const secondary = useRequest(filters.offset > 0 ? secondaryLoader : null)
  const firstPage = filters.offset > 0 ? secondary.result : result
  const deadlines = upcomingDeadlines(firstPage.status === 'ready' ? firstPage.data : undefined)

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

  function closeDraft() {
    setDraftOpen(false)
    openDraftButton.current?.focus()
  }

  const apiError = result.status === 'error' && result.error instanceof ApiError ? result.error : null
  const courseRejected = courseId === filters.courseId && apiError?.field === 'course_id'
  const courseError = invalidCourse
    ? invalidCourseIdMessage
    : courseRejected ? apiError?.message : undefined
  const requestInvalid = apiError?.status === 422 || apiError?.code === 'COURSE_NOT_FOUND'
  const limitError = apiError?.field === 'limit' ? apiError.message : undefined
  const formError = requestInvalid && apiError?.field !== 'course_id' && !limitError
    ? apiError?.message : undefined
  const page = result.data
  const canGoBack = filters.offset > 0 && result.status === 'ready'
  const canGoForward = result.status === 'ready' && filters.offset + filters.limit < result.data.total

  return (
    <main className="workspace">
      <div className="page-heading">
        <h1>Учебные задачи</h1>
        <button className="button button--primary" ref={openDraftButton} onClick={() => setDraftOpen(true)}>
          <span aria-hidden="true">+</span> Создать задачу
        </button>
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
        <h2 id="deadlines-title">Сроки первой страницы</h2>
        {firstPage.status === 'loading' && (
          <PartialLoadingState>Загружаем сроки…</PartialLoadingState>
        )}
        {firstPage.status === 'ready' && (deadlines.length ? (
          <ul className="deadline-list">
            {deadlines.map((task) => (
              <li key={task.id}>
                <span className="task-id">#{task.id}</span>
                {task.due_at && <DeadlineTime value={task.due_at} />}
              </li>
            ))}
          </ul>
        ) : <p className="muted">Назначенных сроков нет.</p>)}
        {firstPage.status === 'error' && (
          filters.offset > 0
            ? <ErrorState message={firstPage.error instanceof ApiError ? firstPage.error.message : 'Не удалось загрузить сроки.'} onRetry={secondary.retry} />
            : <p className="muted">Сроки появятся после загрузки списка.</p>
        )}
      </section>

      <section className="tasks-panel panel" aria-labelledby="tasks-title">
        <div className="panel-heading">
          <h2 id="tasks-title">Список задач</h2>
          {page && <span className="result-count">Всего: {page.total}</span>}
        </div>
        {result.status === 'loading' && (page?.tasks.length
          ? <PartialLoadingState>Обновляем список…</PartialLoadingState>
          : <LoadingState />)}
        {result.status === 'error' && !requestInvalid && (
          <ErrorState message={apiError?.message ?? 'Не удалось загрузить задачи.'} onRetry={retry} />
        )}
        {page && (page.tasks.length > 0
          ? <FilledState tasks={page.tasks} previous={result.status !== 'ready'} />
          : result.status === 'ready' && <EmptyState filtered={Boolean(filters.courseId)} hasResults={page.total > 0} onReset={() => navigate(defaults)} />)}
        {page && (
          <nav className="pagination" aria-label="Страницы задач">
            <button className="button button--secondary" disabled={!canGoBack}
              onClick={() => navigate({ ...filters, offset: Math.max(0, filters.offset - filters.limit) })}>
              Назад
            </button>
            <span aria-live="polite">{visibleRange(page)}</span>
            <button className="button button--secondary" disabled={!canGoForward}
              onClick={() => navigate({ ...filters, offset: filters.offset + filters.limit })}>
              Далее
            </button>
          </nav>
        )}
      </section>
      {draftOpen && <TaskForm initialCourseId={filters.courseId} onClose={closeDraft} />}
    </main>
  )
}
