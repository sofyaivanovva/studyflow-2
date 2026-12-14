import type { ReactNode } from 'react'

export function PartialLoadingState({ children }: { children: ReactNode }) {
  return (
    <div className="partial-state" data-state="partial-loading" role="status">
      <span className="spinner" aria-hidden="true" />
      {children}
    </div>
  )
}
