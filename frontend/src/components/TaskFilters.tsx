import type { FormEvent } from 'react'
import { isTaskStatus, statusLabels } from '../types/tasks'
import type { Course, TaskFiltersValue } from '../types/tasks'
import { ValidationErrorState } from './ValidationErrorState'
import { Button, Input, Select } from './ui'

type TaskFiltersProps = Pick<TaskFiltersValue, 'courseId' | 'limit'> & {
  courses: readonly Course[]
  status?: TaskFiltersValue['status']
  statusError?: string
  onStatusChange: (value: TaskFiltersValue['status']) => void
  courseError?: string
  limitError?: string
  formError?: string
  onCourseChange: (value: string) => void
  onApply: (limit: TaskFiltersValue['limit']) => void
  onReset: () => void
}

export function TaskFilters({
  courseId, limit, courses, status, statusError, onStatusChange,
  courseError, limitError, formError, onCourseChange, onApply, onReset,
}: TaskFiltersProps) {
  const limits = Array.from(new Set([10, 20, 50, 100, limit])).sort((first, second) => first - second)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onApply(limit)
  }

  return (
    <form className="filters" aria-label="Фильтры задач" onSubmit={submit} noValidate>
      <Input
        id="course-filter"
        label="Дисциплина (ID)"
        inputMode="numeric"
        list="course-filter-options"
        placeholder="Все дисциплины"
        value={courseId}
        error={courseError}
        onChange={(event) => onCourseChange(event.currentTarget.value)}
      />
      <datalist id="course-filter-options">
        {courses.map(course => <option key={course.id} value={course.id}>{course.name}</option>)}
      </datalist>
      <Select label="Статус" id="status-filter" value={status ?? ''} error={statusError}
        onChange={event => {
          const value = event.currentTarget.value
          onStatusChange(isTaskStatus(value) ? value : undefined)
        }}>
        <option value="">Все статусы</option>
        {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </Select>
      <Select
        id="page-limit"
        label="На странице"
        value={limit}
        error={limitError}
        onChange={(event) => onApply(Number(event.currentTarget.value))}
      >
        {limits.map((size) => <option key={size} value={size}>{size}</option>)}
      </Select>
      <div className="filter-actions">
        <Button type="submit">Применить</Button>
        <Button variant="secondary" onClick={onReset}>Сбросить</Button>
      </div>
      {formError && <div className="filter-form-error"><ValidationErrorState message={formError} /></div>}
    </form>
  )
}
