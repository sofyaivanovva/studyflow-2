import { statusLabels } from '../types/tasks'
import type { TaskStatus, TaskSummary } from '../types/tasks'

export function StatusSummary({ data }: { data: TaskSummary }) {
  return (
    <dl className="status-summary">
      <div><dt>Всего задач</dt><dd>{data.total}</dd></div>
      {(Object.keys(statusLabels) as TaskStatus[]).map(status => (
        <div key={status}><dt>{statusLabels[status]}</dt><dd>{data[status]}</dd></div>
      ))}
    </dl>
  )
}
