import { useId } from 'react'
import type { ReactNode } from 'react'

export type FieldProps = {
  className?: string
  label: string
  hint?: string
  error?: string
  disabled?: boolean
}

type FieldControlProps = {
  id: string
  'aria-describedby'?: string
  'aria-invalid'?: true
}

type FieldLayoutProps = Pick<FieldProps, 'label' | 'hint' | 'error'> & {
  id?: string
  required?: boolean
  describedBy?: string
  children: (controlProps: FieldControlProps) => ReactNode
}

export function Field({ label, hint, error, id, required, describedBy, children }: FieldLayoutProps) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  const hintId = hint ? `${fieldId}-hint` : undefined
  const errorId = error ? `${fieldId}-error` : undefined
  const description = [describedBy, hintId, errorId].filter(Boolean).join(' ')

  return (
    <div className="sf-ui-field">
      <label className="sf-ui-field__label" htmlFor={fieldId}>
        {label}
        {required && <span className="sf-ui-field__required" aria-hidden="true"> *</span>}
      </label>
      {children({
        id: fieldId,
        'aria-describedby': description || undefined,
        'aria-invalid': error ? true : undefined,
      })}
      {hintId && <p className="sf-ui-field__hint" id={hintId}>{hint}</p>}
      {errorId && <p className="sf-ui-field__error" id={errorId}>{error}</p>}
    </div>
  )
}
