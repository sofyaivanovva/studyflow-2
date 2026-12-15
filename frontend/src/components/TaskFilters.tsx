import type { FormEvent } from 'react'
import { ValidationErrorState } from './ValidationErrorState'

interface TaskFiltersProps {
  courseId: string
  limit: number
  courseError?: string
  limitError?: string
  formError?: string
  onCourseChange: (value: string) => void
  onApply: (limit: number) => void
  onReset: () => void
}

export function isValidCourseId(value: string) {
  return /^0*[1-9][0-9]*$/.test(value)
}

export function TaskFilters({
  courseId, limit, courseError, limitError, formError, onCourseChange, onApply, onReset,
}: TaskFiltersProps) {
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
          aria-invalid={Boolean(courseError)}
          aria-describedby={courseError ? 'course-filter-error' : undefined}
        />
        {courseError && <ValidationErrorState id="course-filter-error" message={courseError} />}
      </div>
      <div className="field filter-limit">
        <label htmlFor="page-limit">На странице</label>
        <select
          id="page-limit"
          value={limit}
          onChange={(event) => onApply(Number(event.currentTarget.value))}
          aria-invalid={Boolean(limitError)}
          aria-describedby={limitError ? 'page-limit-error' : undefined}
        >
          {limits.map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
        {limitError && <ValidationErrorState id="page-limit-error" message={limitError} />}
      </div>
      {formError && <div className="filter-form-error"><ValidationErrorState message={formError} /></div>}
      <div className="filter-actions">
        <button className="button button--secondary" type="submit">Применить</button>
        <button className="button button--quiet" type="button" onClick={onReset}>Сбросить</button>
      </div>
    </form>
  )
}
