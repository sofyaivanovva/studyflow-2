import type { components, paths } from './types'
import { isTaskStatus } from '../types/tasks'
import type { TaskListQuery } from '../types/tasks'

type HealthResponse = paths['/api/health']['get']['responses']['200']['content']['application/json']
type TaskListOperation = paths['/api/tasks']['get']
type TaskListResponse = TaskListOperation['responses']['200']
type TaskListBody = TaskListResponse['content']['application/json']
type TaskListHeaders = TaskListResponse['headers']
type ErrorBody = components['schemas']['Error']
type RequestPath = keyof paths | `/api/tasks/${number}` | `${keyof paths}?${string}`
type TaskCreate = paths['/api/tasks']['post']['requestBody']['content']['application/json']
type TaskPatch = paths['/api/tasks/{task_id}']['patch']['requestBody']['content']['application/json']
type TaskId = paths['/api/tasks/{task_id}']['delete']['parameters']['path']['task_id']
type CourseCreate = paths['/api/courses']['post']['requestBody']['content']['application/json']
type Course = paths['/api/courses']['post']['responses']['201']['content']['application/json']
type TaskSummary = paths['/api/tasks/summary']['get']['responses']['200']['content']['application/json']
type SummaryQuery = NonNullable<paths['/api/tasks/summary']['get']['parameters']['query']>
type SummaryCourseId = SummaryQuery['course_id'] | bigint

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

const errorFields = ['course_id', 'status', 'limit', 'offset', 'title', 'due_at', 'name'] as const
type ErrorField = typeof errorFields[number]

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly field?: ErrorField,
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
    && typeof value.title === 'string'
    && isTaskStatus(value.status)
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

function errorField(status: number, code: string, detail: string): ErrorField | undefined {
  if (status === 404 && code === 'COURSE_NOT_FOUND') return 'course_id'
  if (status !== 422 || code !== 'VALIDATION_ERROR') return undefined

  const prefix = detail.split(/[:\s]/, 1)[0]
  return errorFields.find((field) => field === prefix)
}

function responseError(status: number, data: unknown): ApiError {
  if (isErrorBody(data)) {
    const { detail, code } = data
    return new ApiError(detail.replace(/^\w+: /, ''), status, code, errorField(status, code, detail))
  }

  switch (status) {
    case 404: return new ApiError('Не найдено.', status)
    case 422: return new ApiError('Проверьте введённые значения.', status)
    case 502: return new ApiError(disconnectedMessage, status)
    default: return new ApiError('Сервер не смог выполнить запрос.', status)
  }
}

async function request(path: RequestPath, signal?: AbortSignal, options?: RequestInit) {
  const timeout = AbortSignal.timeout(timeoutMs)
  try {
    const url = configuredUrl ? `${baseUrl}${apiPrefix}${path.slice('/api'.length)}` : path
    const response = await fetch(url, { ...options, signal: signal ? AbortSignal.any([signal, timeout]) : timeout })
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
    if (signal?.aborted || error instanceof ApiError) throw error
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

function jsonBody(method: 'POST' | 'PATCH', body: TaskCreate | TaskPatch | CourseCreate): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
}

async function taskMutation(path: RequestPath, method: 'POST' | 'PATCH', body: TaskCreate | TaskPatch) {
  const { response, data } = await request(path, undefined, jsonBody(method, body))
  if (!isTask(data)) throw new ApiError('Сервер вернул задачу в неожиданном формате.', response.status)
  return data
}

export function createTask(body: TaskCreate) {
  return taskMutation('/api/tasks', 'POST', body)
}

export function updateTask(id: TaskId, body: TaskPatch) {
  return taskMutation(`/api/tasks/${id}`, 'PATCH', body)
}

export async function deleteTask(id: TaskId): Promise<void> {
  const { response } = await request(`/api/tasks/${id}`, undefined, { method: 'DELETE' })
  if (response.status !== 204) throw new ApiError('Сервер вернул неожиданный статус удаления.', response.status)
}

export async function summarizeTasks(courseId: SummaryCourseId, signal: AbortSignal): Promise<TaskSummary> {
  const path = courseId === undefined ? '/api/tasks/summary' : `/api/tasks/summary?course_id=${courseId}` as const
  const { response, data } = await request(path, signal)
  if (isRecord(data) && isCount(data.todo) && isCount(data.in_progress) && isCount(data.done)
    && data.total === data.todo + data.in_progress + data.done) {
    return { todo: data.todo, in_progress: data.in_progress, done: data.done, total: data.total }
  }
  throw new ApiError('Сервер вернул сводку в неожиданном формате.', response.status)
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function isCourse(value: unknown): value is Course {
  return isRecord(value) && isPositiveInteger(value.id) && typeof value.name === 'string'
}

export async function listCourses(signal: AbortSignal): Promise<Course[]> {
  const { response, data } = await request('/api/courses', signal)
  if (Array.isArray(data) && data.every(isCourse)) return data
  throw new ApiError('Сервер вернул дисциплины в неожиданном формате.', response.status)
}

export async function createCourse(body: CourseCreate): Promise<Course> {
  const { response, data } = await request('/api/courses', undefined, jsonBody('POST', body))
  if (isCourse(data)) return data
  throw new ApiError('Сервер вернул дисциплину в неожиданном формате.', response.status)
}
