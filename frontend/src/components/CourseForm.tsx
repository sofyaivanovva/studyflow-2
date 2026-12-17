import { useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError, createCourse } from '../api/client'
import { useMutation } from '../api/useMutation'
import type { Course } from '../types/tasks'
import { Button, Input, Modal } from './ui'
import { ValidationErrorState } from './ValidationErrorState'

export function CourseForm({ onClose, onSaved }: { onClose: () => void; onSaved: (course: Course) => void }) {
  const [name, setName] = useState('')
  const [checked, setChecked] = useState(false)
  const { busy, error, clearError, run } = useMutation()
  const length = [...name.trim()].length
  const valid = length >= 1 && length <= 100
  const apiError = error instanceof ApiError ? error : null

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setChecked(true)
    if (valid) void run(() => createCourse({ name: name.trim() }), onSaved)
  }

  const close = () => { if (!busy) onClose() }

  return (
    <Modal open title="Добавить дисциплину" loading={busy} onClose={close}>
      <form className="draft-form" noValidate onSubmit={submit}>
        <Input label="Название дисциплины" required disabled={busy} value={name}
          error={checked && !valid ? 'Введите название от 1 до 100 символов.' : apiError?.field === 'name' ? apiError.message : undefined}
          onChange={event => { setName(event.currentTarget.value); clearError() }} />
        {error != null && apiError?.field !== 'name' && (
          <ValidationErrorState message={apiError?.message ?? 'Не удалось добавить дисциплину.'} />
        )}
        <div className="dialog-actions">
          <Button variant="secondary" disabled={busy} onClick={close}>Отмена</Button>
          <Button type="submit" loading={busy}>Добавить</Button>
        </div>
      </form>
    </Modal>
  )
}
