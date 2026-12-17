import { listTasks } from './client'
import type { Task } from '../types/tasks'

export async function loadUpcomingDeadlines(courseId: bigint | undefined, signal: AbortSignal): Promise<Task[]> {
  const now = Date.now()
  const upcoming: Task[] = []
  let offset = 0

  while (upcoming.length < 3) {
    const { tasks, total } = await listTasks({ course_id: courseId, limit: 100, offset }, signal)
    for (const task of tasks) {
      if (task.due_at === null) return upcoming
      if (Date.parse(task.due_at) >= now) upcoming.push(task)
      if (upcoming.length === 3) return upcoming
    }
    offset += tasks.length
    if (tasks.length === 0 || offset >= total) break
  }

  return upcoming
}
