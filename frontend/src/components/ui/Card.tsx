import type { ReactNode } from 'react'

export type CardProps = {
  className?: string
  header?: ReactNode
  children: ReactNode
  footer?: ReactNode
}

export function Card({ className, header, children, footer }: CardProps) {
  return (
    <div className={['sf-ui-card', className].filter(Boolean).join(' ')}>
      {header != null && <div className="sf-ui-card__header">{header}</div>}
      <div className="sf-ui-card__body">{children}</div>
      {footer != null && <div className="sf-ui-card__footer">{footer}</div>}
    </div>
  )
}
