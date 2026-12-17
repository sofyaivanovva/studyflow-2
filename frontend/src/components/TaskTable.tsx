import type { Task } from '../types/tasks'
import { EmptyState } from './EmptyState'
import { ErrorState } from './ErrorState'
import { FilledState } from './FilledState'
import { LoadingState } from './LoadingState'
import { PartialLoadingState } from './PartialLoadingState'

export type TaskTableProps = {
  tasks: readonly Task[]
  loading: boolean
  error?: string
  onRetry: () => void
  onEdit?: (id: Task['id']) => void
  onDelete?: (id: Task['id']) => void
  courseNames?: ReadonlyMap<Task['course_id'], string>
  previous?: boolean
  filtered?: boolean
  total?: number
  onReset?: () => void
}

export function TaskTable({
  tasks, loading, error, onRetry, onEdit, onDelete, courseNames, previous = false, filtered = false,
  total = 0, onReset,
}: TaskTableProps) {
  if (loading && !tasks.length) return <LoadingState />
  if (!loading && !error && !tasks.length) {
    return <EmptyState filtered={filtered} hasResults={total > 0} onReset={onReset} />
  }

  return (
    <>
      {loading && <PartialLoadingState>Обновляем список…</PartialLoadingState>}
      {error && <ErrorState message={error} onRetry={onRetry} />}
      {tasks.length > 0 && (
        <FilledState
          tasks={tasks}
          courseNames={courseNames}
          previous={previous || loading || Boolean(error)}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      )}
    </>
  )
}
