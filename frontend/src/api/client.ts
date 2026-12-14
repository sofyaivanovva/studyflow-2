import type { Task, TaskFiltersValue, TaskPage } from '../types/tasks'

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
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

function isTask(value: unknown): value is Task {
  return isRecord(value)
    && isPositiveInteger(value.id)
    && isPositiveInteger(value.course_id)
    && (
      value.due_at === null
      || (typeof value.due_at === 'string' && Number.isFinite(Date.parse(value.due_at)))
    )
}

async function request(path: string, signal: AbortSignal): Promise<Response> {
  const response = await fetch(path, { signal })
  if (response.ok) return response

  const body: unknown = await response.json().catch(() => null)
  if (isRecord(body) && typeof body.detail === 'string' && typeof body.code === 'string') {
    throw new ApiError(body.detail, response.status, body.code)
  }

  throw new ApiError('Сервер не смог выполнить запрос.', response.status)
}

export async function checkHealth(signal: AbortSignal): Promise<boolean> {
  const response = await request('/api/health', signal)
  const data: unknown = await response.json()
  return isRecord(data) && data.status === 'ok'
}

export async function listTasks(filters: TaskFiltersValue, signal: AbortSignal): Promise<TaskPage> {
  const params = new URLSearchParams({ limit: String(filters.limit), offset: String(filters.offset) })
  if (filters.courseId) params.set('course_id', filters.courseId)

  const response = await request(`/api/tasks?${params}`, signal)
  const totalHeader = response.headers.get('X-Total-Count')
  const total = totalHeader === null ? NaN : Number(totalHeader)
  const data: unknown = await response.json()

  if (!Number.isSafeInteger(total) || total < 0 || !Array.isArray(data) || !data.every(isTask)) {
    throw new ApiError('Сервер вернул список в неожиданном формате.', response.status)
  }

  return { tasks: data, total, filters }
}
