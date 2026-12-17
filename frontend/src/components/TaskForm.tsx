import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { invalidCourseIdMessage, isValidCourseId } from '../types/courseId'
import { ValidationErrorState } from './ValidationErrorState'

export function TaskForm({ initialCourseId, onClose }: { initialCourseId: string; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [courseId, setCourseId] = useState(initialCourseId)
  const [checked, setChecked] = useState(false)
  const error = checked && !isValidCourseId(courseId.trim()) ? invalidCourseIdMessage : ''

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    dialog.showModal()
    return () => dialog.close()
  }, [])

  function checkDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setChecked(true)
  }

  function closeDraft() {
    dialogRef.current?.close()
    onClose()
  }

  return (
    <dialog
      className="task-dialog"
      ref={dialogRef}
      aria-labelledby="task-dialog-title"
      onCancel={(event) => { event.preventDefault(); closeDraft() }}
    >
      <div className="dialog-header">
        <h2 id="task-dialog-title">Создать задачу</h2>
        <button className="button button--quiet close-button" type="button" aria-label="Закрыть" onClick={closeDraft}>×</button>
      </div>
      <form className="draft-form" noValidate onSubmit={checkDraft}>
        <div className="field">
          <label htmlFor="draft-course">Дисциплина (ID)</label>
          <input
            id="draft-course"
            autoFocus
            type="text"
            inputMode="numeric"
            value={courseId}
            onChange={(event) => { setCourseId(event.currentTarget.value); setChecked(false) }}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'draft-course-error' : undefined}
          />
          {error && <ValidationErrorState message={error} id="draft-course-error" />}
        </div>
        <div className="field">
          <label htmlFor="draft-title">Название</label>
          <input id="draft-title" type="text" />
        </div>
        <div className="field">
          <label htmlFor="draft-deadline">Дедлайн</label>
          <input id="draft-deadline" type="datetime-local" />
        </div>
        <p className="draft-note" id="draft-note">
          {checked && !error ? 'ID дисциплины заполнен корректно. ' : ''}
          Сохранение станет доступно после согласования операции создания.
        </p>
        <div className="dialog-actions">
          <button className="button button--quiet" type="button" onClick={closeDraft}>Отмена</button>
          <button className="button button--secondary" type="submit">Проверить поля</button>
          <button className="button button--primary" type="button" disabled aria-describedby="draft-note">Сохранить</button>
        </div>
      </form>
    </dialog>
  )
}
