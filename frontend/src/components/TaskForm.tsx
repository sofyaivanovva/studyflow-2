import { useState } from 'react'
import type { FormEvent } from 'react'

import { ApiError, createTask, updateTask } from '../api/client'
import { useMutation } from '../api/useMutation'
import { isTaskStatus, statusLabels } from '../types/tasks'
import type { Course, Task, TaskStatus } from '../types/tasks'
import { Button, Input, Modal, Select } from './ui'
import { ValidationErrorState } from './ValidationErrorState'

type TaskFormProps = {
  courses: readonly Course[]
  initialCourseId: string
  initialStatus?: TaskStatus
  task?: Task
  onClose: () => void
  onSaved: (task: Task) => void
}

function localDeadline(value?: string | null) {
  if (!value) return ''
  const date = new Date(value)
  const localTime = date.getTime() - date.getTimezoneOffset() * 60_000
  return new Date(localTime).toISOString().slice(0, 16)
}

export function TaskForm({ courses, initialCourseId, initialStatus, task, onClose, onSaved }: TaskFormProps) {
  const [courseId, setCourseId] = useState(task ? String(task.course_id) : initialCourseId)
  const [title, setTitle] = useState(task?.title ?? '')
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? initialStatus ?? 'todo')
  const [deadline, setDeadline] = useState(localDeadline(task?.due_at))
  const [checked, setChecked] = useState(false)
  const { busy, error, clearError, run } = useMutation()

  const normalizedTitle = title.trim()
  const validTitle = [...normalizedTitle].length >= 1 && [...normalizedTitle].length <= 200
  const course = courses.find(candidate => String(candidate.id) === courseId)
  const date = deadline ? new Date(deadline) : null
  const invalidDate = date !== null && !Number.isFinite(date.getTime())
  const serverError = error instanceof ApiError ? error : null
  const fieldError = (name: string) => serverError?.field === name ? serverError.message : undefined

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setChecked(true)
    if (!course || !validTitle || invalidDate) return
    const values = { course_id: course.id, title: normalizedTitle, status }
    const dueAt = date?.toISOString() ?? null
    void run(() => task
      ? updateTask(task.id, { ...values, ...(deadline !== localDeadline(task.due_at) && { due_at: dueAt }) })
      : createTask({ ...values, due_at: dueAt }), onSaved)
  }

  function close() {
    if (!busy) onClose()
  }

  return (
    <Modal open title={task ? 'Редактировать задачу' : 'Создать задачу'} loading={busy} onClose={close}>
      <form className="draft-form" noValidate onChange={clearError} onSubmit={submit}>
        <Input label="Название" required disabled={busy} value={title}
          error={checked && !validTitle ? 'Введите название от 1 до 200 символов.' : fieldError('title')}
          onChange={event => setTitle(event.currentTarget.value)} />
        <Select label="Дисциплина" required disabled={busy} value={courseId}
          error={checked && !course ? 'Выберите дисциплину.' : fieldError('course_id')}
          onChange={event => setCourseId(event.currentTarget.value)}>
          <option value="">Выберите дисциплину</option>
          {courses.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </Select>
        <Select label="Статус" disabled={busy} value={status} error={fieldError('status')} onChange={event => {
          const value = event.currentTarget.value
          if (isTaskStatus(value)) setStatus(value)
        }}>
          {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>
        <Input label="Дедлайн" type="datetime-local" disabled={busy} value={deadline}
          hint="Время в часовом поясе устройства"
          error={checked && invalidDate ? 'Укажите дату и время.' : fieldError('due_at')}
          onChange={event => setDeadline(event.currentTarget.value)} />
        {error != null && !serverError?.field && (
          <ValidationErrorState message={serverError?.message ?? 'Не удалось сохранить задачу.'} />
        )}
        <div className="dialog-actions">
          <Button variant="secondary" disabled={busy} onClick={close}>Отмена</Button>
          <Button type="submit" loading={busy}>Сохранить</Button>
        </div>
      </form>
    </Modal>
  )
}
