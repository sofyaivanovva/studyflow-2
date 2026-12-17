import type { ReactNode } from 'react'

export type BadgeProps = {
  className?: string
  tone?: 'neutral' | 'success' | 'warning' | 'danger'
  children: ReactNode
}

export function Badge({ className, tone = 'neutral', children }: BadgeProps) {
  const classes = ['sf-ui-badge', `sf-ui-badge--${tone}`, className]
  return <span className={classes.filter(Boolean).join(' ')}>{children}</span>
}
