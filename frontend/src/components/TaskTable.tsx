import type { Task } from '../types/tasks'
import { DeadlineTime } from './DeadlineTime'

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
                ? <DeadlineTime value={task.due_at} />
                : <span className="muted">Без срока</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
