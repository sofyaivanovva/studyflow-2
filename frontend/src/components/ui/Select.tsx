import type { ComponentPropsWithoutRef, ReactNode } from 'react'

import { Field } from './Field'
import type { FieldProps } from './Field'
import { Spinner } from './Spinner'

export type SelectProps = FieldProps &
  Omit<ComponentPropsWithoutRef<'select'>, keyof FieldProps | 'children'> & {
    children: ReactNode
    loading?: boolean
  }

export function Select({
  label, hint, error, loading, disabled, className, id, required, children, ...props
}: SelectProps) {
  return (
    <Field label={label} hint={hint} error={error} id={id} required={required} describedBy={props['aria-describedby']}>
      {controlProps => (
        <>
          <select
            {...props}
            {...controlProps}
            className={['sf-ui-control', className].filter(Boolean).join(' ')}
            required={required}
            disabled={disabled || loading}
            aria-busy={loading || props['aria-busy']}
            aria-invalid={controlProps['aria-invalid'] ?? props['aria-invalid']}
          >
            {children}
          </select>
          {loading && <Spinner label={`Загрузка вариантов: ${label}`} size="sm" />}
        </>
      )}
    </Field>
  )
}
