import type { components, paths } from './types'

type HealthResponse = paths['/api/health']['get']['responses']['200']['content']['application/json']
type TaskListOperation = paths['/api/tasks']['get']
type TaskListQuery = NonNullable<TaskListOperation['parameters']['query']>
type TaskListResponse = TaskListOperation['responses']['200']
type TaskListBody = TaskListResponse['content']['application/json']
type TaskListHeaders = TaskListResponse['headers']
type ErrorBody = components['schemas']['Error']
type RequestPath = keyof paths | `${keyof paths}?${string}`

// bigint сохраняет точное значение ID из SQLite int64 в URL.
type TaskListRequest = Omit<TaskListQuery, 'course_id'> & {
  course_id?: TaskListQuery['course_id'] | bigint
}

const apiPrefix = import.meta.env.VITE_API_PREFIX ?? '/api'
const configuredUrl = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '')
const baseUrl = configuredUrl.endsWith(apiPrefix) ? configuredUrl.slice(0, -apiPrefix.length) : configuredUrl
const timeoutMs = 10_000
const totalCountHeader: keyof TaskListHeaders = 'X-Total-Count'
const disconnectedMessage = 'Нет связи с сервером.'

type TaskFilterField = keyof TaskListQuery

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly field?: TaskFilterField,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}

function isTask(value: unknown): value is TaskListBody[number] {
  return isRecord(value)
    && isPositiveInteger(value.id)
    && isPositiveInteger(value.course_id)
    && (
      value.due_at === null
      || (typeof value.due_at === 'string' && value.due_at.endsWith('Z') && Number.isFinite(Date.parse(value.due_at)))
    )
}

function isErrorBody(value: unknown): value is ErrorBody {
  return isRecord(value) && typeof value.detail === 'string' && typeof value.code === 'string'
}

function isHealthResponse(value: unknown): value is HealthResponse {
  return isRecord(value) && value.status === 'ok'
    && typeof value.version === 'string'
    && typeof value.uptime_seconds === 'number'
    && Number.isSafeInteger(value.uptime_seconds) && value.uptime_seconds >= 0
    && typeof value.timestamp === 'string' && value.timestamp.endsWith('Z')
    && Number.isFinite(Date.parse(value.timestamp))
}

function taskFilterField(status: number, code: string, detail: string): TaskFilterField | undefined {
  if (status === 404 && code === 'COURSE_NOT_FOUND') return 'course_id'
  if (status !== 422 || code !== 'VALIDATION_ERROR') return undefined

  const field = detail.match(/^(course_id|limit|offset)(?=[:\s]|$)/)?.[1]
  if (field === 'course_id' || field === 'limit' || field === 'offset') return field
}

function responseError(status: number, data: unknown): ApiError {
  if (isErrorBody(data)) {
    const { detail, code } = data
    return new ApiError(detail, status, code, taskFilterField(status, code, detail))
  }

  switch (status) {
    case 404: return new ApiError('Не найдено.', status)
    case 422: return new ApiError('Проверьте введённые значения.', status)
    case 502: return new ApiError(disconnectedMessage, status)
    default: return new ApiError('Сервер не смог выполнить запрос.', status)
  }
}

async function request(path: RequestPath, signal: AbortSignal) {
  const timeout = AbortSignal.timeout(timeoutMs)
  try {
    const url = configuredUrl ? `${baseUrl}${apiPrefix}${path.slice('/api'.length)}` : path
    const response = await fetch(url, { signal: AbortSignal.any([signal, timeout]) })
    if (response.status === 204) return { response, data: undefined }

    let data: unknown
    try {
      data = await response.json()
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
      if (response.ok) throw new ApiError('Сервер вернул некорректный JSON.', response.status)
    }

    if (response.ok) return { response, data }
    throw responseError(response.status, data)
  } catch (error) {
    if (signal.aborted || error instanceof ApiError) throw error
    if (timeout.aborted) throw new ApiError('Сервер не ответил за 10 секунд.', 0)
    if (error instanceof TypeError) throw new ApiError(disconnectedMessage, 0)
    throw error
  }
}

export async function checkHealth(signal: AbortSignal): Promise<HealthResponse> {
  const { response, data } = await request('/api/health', signal)
  if (!isHealthResponse(data)) {
    throw new ApiError('Сервер вернул статус в неожиданном формате.', response.status)
  }
  return data
}

export async function listTasks(
  query: TaskListRequest,
  signal: AbortSignal,
): Promise<{ tasks: TaskListBody; total: TaskListHeaders['X-Total-Count'] }> {
  const params = new URLSearchParams()
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined) params.set(name, String(value))
  }

  const { response, data } = await request(params.size ? `/api/tasks?${params}` : '/api/tasks', signal)
  const totalHeader = response.headers.get(totalCountHeader)
  const total = totalHeader !== null && /^\d+$/.test(totalHeader) ? Number(totalHeader) : NaN

  if (!Number.isSafeInteger(total) || total < 0 || !Array.isArray(data) || !data.every(isTask)) {
    throw new ApiError('Сервер вернул список в неожиданном формате.', response.status)
  }

  return { tasks: data, total }
}
