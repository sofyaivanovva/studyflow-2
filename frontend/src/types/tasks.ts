import type { components, paths } from '../api/types'

export type Task = components['schemas']['Task']
export type Course = components['schemas']['CourseResponse']
export type TaskStatus = Task['status']
export type TaskSummary = components['schemas']['TaskSummary']

export const statusLabels = {
  todo: 'К выполнению',
  in_progress: 'В работе',
  done: 'Выполнено',
} satisfies Record<TaskStatus, string>

export function isTaskStatus(value: unknown): value is TaskStatus {
  return typeof value === 'string' && Object.hasOwn(statusLabels, value)
}

export type TaskListQuery = NonNullable<paths['/api/tasks']['get']['parameters']['query']>

export type TaskFiltersValue = Required<Pick<TaskListQuery, 'limit' | 'offset'>> & {
  courseId: string
  status?: TaskListQuery['status']
}

export interface TaskPage {
  tasks: Task[]
  total: number
  filters: TaskFiltersValue
}
