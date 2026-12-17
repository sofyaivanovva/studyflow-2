import { ApiError, deleteTask } from '../api/client'
import { useMutation } from '../api/useMutation'
import type { Task } from '../types/tasks'
import { Button, Modal } from './ui'
import { ValidationErrorState } from './ValidationErrorState'

export function TaskDeleteDialog({ task, onClose, onDeleted }: {
  task: Task
  onClose: () => void
  onDeleted: () => void
}) {
  const { busy, error, run } = useMutation()
  const close = () => { if (!busy) onClose() }

  return (
    <Modal open title="Удалить задачу?" loading={busy} onClose={close} footer={(
      <div className="dialog-actions">
        <Button variant="secondary" disabled={busy} onClick={close}>Отмена</Button>
        <Button variant="danger" loading={busy} onClick={() => void run(() => deleteTask(task.id), onDeleted)}>
          Удалить задачу
        </Button>
      </div>
    )}>
      <p>Задача «{task.title}» будет удалена.</p>
      {error != null && <ValidationErrorState message={error instanceof ApiError ? error.message : 'Не удалось удалить задачу.'} />}
    </Modal>
  )
}
