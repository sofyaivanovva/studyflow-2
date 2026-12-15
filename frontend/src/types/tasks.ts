import type { components } from '../api/types'

export type Task = components['schemas']['Task']

export interface TaskFiltersValue {
  courseId: string
  limit: number
  offset: number
}

export interface TaskPage {
  tasks: Task[]
  total: number
  filters: TaskFiltersValue
}
