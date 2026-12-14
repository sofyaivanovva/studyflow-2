import type { Task } from '../types/tasks'

const dateFormatter = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })

export function formatDeadline(value: string) {
  return dateFormatter.format(new Date(value))
}

export function TaskTable({ tasks }: { tasks: Task[] }) {
  return (
    <div className="table-wrap">
      <table aria-label="Учебные задачи">
        <thead>
          <tr>
            <th scope="col">ID задачи</th>
            <th scope="col">Дисциплина (ID)</th>
            <th scope="col">Дедлайн</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => (
            <tr key={task.id}>
              <th scope="row"><span className="task-id">#{task.id}</span></th>
              <td><span className="course-id">{task.course_id}</span></td>
              <td>{task.due_at
                ? <time dateTime={task.due_at}>{formatDeadline(task.due_at)}</time>
                : <span className="muted">Без срока</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
