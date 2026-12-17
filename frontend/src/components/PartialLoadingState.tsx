import type { ReactNode } from 'react'
import { Spinner } from './ui'

export function PartialLoadingState({ children }: { children: ReactNode }) {
  return (
    <div className="partial-state" data-state="partial-loading" role="status">
      <Spinner size="sm" decorative />
      {children}
    </div>
  )
}
