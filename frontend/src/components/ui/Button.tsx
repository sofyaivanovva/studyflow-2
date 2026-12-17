import type { ComponentPropsWithoutRef } from 'react'

import { Spinner } from './Spinner'

export type ButtonProps = Omit<ComponentPropsWithoutRef<'button'>, 'disabled'> & {
  variant?: 'primary' | 'secondary' | 'danger'
  size?: 'sm' | 'md'
  disabled?: boolean
  loading?: boolean
}

export function Button({
  variant = 'primary', size = 'md', type = 'button', disabled, loading,
  className, children, ...props
}: ButtonProps) {
  const classes = ['sf-ui-button', `sf-ui-button--${variant}`, `sf-ui-button--${size}`, className]

  return (
    <button
      {...props}
      type={type}
      className={classes.filter(Boolean).join(' ')}
      disabled={disabled || loading}
      aria-busy={loading || props['aria-busy']}
    >
      {loading && <Spinner decorative size="sm" />}
      {children}
    </button>
  )
}
