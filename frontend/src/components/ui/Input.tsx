import type { ComponentPropsWithoutRef } from 'react'

import { Field } from './Field'
import type { FieldProps } from './Field'

export type InputProps = FieldProps &
  Omit<ComponentPropsWithoutRef<'input'>, keyof FieldProps | 'children'>

export function Input({ label, hint, error, className, id, required, ...props }: InputProps) {
  return (
    <Field label={label} hint={hint} error={error} id={id} required={required} describedBy={props['aria-describedby']}>
      {controlProps => (
        <input
          {...props}
          {...controlProps}
          className={['sf-ui-control', className].filter(Boolean).join(' ')}
          required={required}
          aria-invalid={controlProps['aria-invalid'] ?? props['aria-invalid']}
        />
      )}
    </Field>
  )
}
