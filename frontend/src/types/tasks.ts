export interface Task {
  id: number
  course_id: number
  due_at: string | null
}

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
