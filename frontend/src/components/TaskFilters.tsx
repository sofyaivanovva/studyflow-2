import type { FormEvent } from 'react'
import { ValidationErrorState } from './ValidationErrorState'

interface TaskFiltersProps {
  courseId: string
  limit: number
  error?: string
  onCourseChange: (value: string) => void
  onApply: (limit: number) => void
  onReset: () => void
}

export function isValidCourseId(value: string) {
  return /^0*[1-9][0-9]*$/.test(value)
}

export function TaskFilters({ courseId, limit, error, onCourseChange, onApply, onReset }: TaskFiltersProps) {
  const limits = Array.from(new Set([10, 20, 50, 100, limit])).sort((first, second) => first - second)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onApply(limit)
  }

  return (
    <form className="filters" aria-label="Фильтры задач" onSubmit={submit} noValidate>
      <div className="field filter-course">
        <label htmlFor="course-filter">Дисциплина (ID)</label>
        <input
          id="course-filter"
          inputMode="numeric"
          type="text"
          placeholder="Все дисциплины"
          value={courseId}
          onChange={(event) => onCourseChange(event.currentTarget.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'course-filter-error' : undefined}
        />
        {error && <ValidationErrorState id="course-filter-error" message={error} />}
      </div>
      <div className="field filter-limit">
        <label htmlFor="page-limit">На странице</label>
        <select id="page-limit" value={limit} onChange={(event) => onApply(Number(event.currentTarget.value))}>
          {limits.map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
      </div>
      <div className="filter-actions">
        <button className="button button--secondary" type="submit">Применить</button>
        <button className="button button--quiet" type="button" onClick={onReset}>Сбросить</button>
      </div>
    </form>
  )
}
