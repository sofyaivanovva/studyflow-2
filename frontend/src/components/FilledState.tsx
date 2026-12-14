import type { Task } from '../types/tasks'
import { TaskTable } from './TaskTable'

export function FilledState({ tasks, previous }: { tasks: Task[]; previous: boolean }) {
  return (
    <div data-state="filled" className={previous ? 'previous-results' : undefined}>
      {previous && <p className="previous-label">Предыдущая выдача</p>}
      <TaskTable tasks={tasks} />
    </div>
  )
}
