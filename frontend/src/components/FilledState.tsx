import type { TaskTableProps } from './TaskTable'
import { DeadlineTime } from './DeadlineTime'
import { statusLabels } from '../types/tasks'
import { Badge, Button } from './ui'

type FilledStateProps = Pick<TaskTableProps, 'tasks' | 'previous' | 'onEdit' | 'onDelete' | 'courseNames'>

export function FilledState({ tasks, previous, onEdit, onDelete, courseNames }: FilledStateProps) {
  return (
    <div data-state="filled">
      {previous && <p className="previous-label">Предыдущая выдача</p>}
      <div className="table-wrap">
        <table aria-label="Учебные задачи">
          <thead>
            <tr>
              <th scope="col">Задача</th>
              <th scope="col">Дисциплина</th>
              <th scope="col">Статус</th>
              <th scope="col">Дедлайн</th>
              {(onEdit || onDelete) && <th scope="col">Действия</th>}
            </tr>
          </thead>
          <tbody>
            {tasks.map((task) => (
              <tr key={task.id}>
                <th scope="row">{task.title}</th>
                <td><span className="course-id">{courseNames?.get(task.course_id) ?? `#${task.course_id}`}</span></td>
                <td><Badge tone={task.status === 'done' ? 'success' : task.status === 'in_progress' ? 'warning' : 'neutral'}>
                  {statusLabels[task.status]}
                </Badge></td>
                <td>{task.due_at
                  ? <DeadlineTime value={task.due_at} />
                  : <span className="muted">Без срока</span>}
                </td>
                {(onEdit || onDelete) && (
                  <td>
                    <div className="task-row-actions">
                      {onEdit && (
                        <Button variant="secondary" size="sm" disabled={previous}
                          aria-label={`Изменить задачу ${task.id}`} onClick={() => onEdit(task.id)}>
                          Изменить
                        </Button>
                      )}
                      {onDelete && (
                        <Button variant="danger" size="sm" disabled={previous}
                          aria-label={`Удалить задачу ${task.id}`} onClick={() => onDelete(task.id)}>
                          Удалить
                        </Button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
