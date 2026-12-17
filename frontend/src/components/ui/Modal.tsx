import { useId, useLayoutEffect, useRef } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

import { Button } from './Button'

export type ModalProps = {
  className?: string
  open: boolean
  title: string
  children: ReactNode
  footer?: ReactNode
  loading?: boolean
  onClose: () => void
}

function wrapTabFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== 'Tab' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return

  const dialog = event.currentTarget
  const candidates = dialog.querySelectorAll<HTMLElement>(
    'a[href], button, input, select, textarea, summary, iframe, [contenteditable], [tabindex]',
  )
  const stops = Array.from(candidates).filter(element => (
    (element.tabIndex >= 0 || (element.isContentEditable && !element.hasAttribute('tabindex'))) &&
    !element.matches(':disabled, input[type="hidden"]') &&
    !element.closest('[inert], [hidden]') &&
    element.checkVisibility?.({ visibilityProperty: true }) !== false
  ))
  const tabOrder = (element: HTMLElement) => element.tabIndex > 0 ? element.tabIndex : Number.MAX_SAFE_INTEGER
  stops.sort((first, second) => tabOrder(first) - tabOrder(second))

  const first = stops[0]
  const last = stops.at(-1)
  const boundary = event.shiftKey ? first : last
  const next = event.shiftKey ? last : first
  if (next && dialog.ownerDocument.activeElement === boundary) {
    event.preventDefault()
    next.focus()
  }
}

export function Modal({ className, open, title, children, footer, loading, onClose }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const pointerStartedOnOverlay = useRef(false)
  const titleId = useId()

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!open || !dialog) return

    const trigger = document.activeElement
    dialog.showModal()
    if (!dialog.contains(document.activeElement)) dialog.querySelector('button')?.focus()

    return () => {
      dialog.close()
      pointerStartedOnOverlay.current = false
      if (trigger instanceof HTMLElement && trigger.isConnected) {
        trigger.focus({ preventScroll: true })
      }
    }
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      className="sf-ui-modal"
      aria-labelledby={titleId}
      aria-modal="true"
      onKeyDown={wrapTabFocus}
      onCancel={event => {
        event.preventDefault()
        onClose()
      }}
      onPointerDown={event => {
        pointerStartedOnOverlay.current = event.target === event.currentTarget
      }}
      onClick={event => {
        if (pointerStartedOnOverlay.current && event.target === event.currentTarget) onClose()
        pointerStartedOnOverlay.current = false
      }}
    >
      <div className={['sf-ui-modal__panel', className].filter(Boolean).join(' ')}>
        <header className="sf-ui-modal__header">
          <h2 id={titleId}>{title}</h2>
          <Button variant="secondary" size="sm" aria-label="Закрыть" onClick={onClose}>×</Button>
        </header>
        <div className="sf-ui-modal__body" aria-busy={loading || undefined}>{children}</div>
        {footer != null && <footer className="sf-ui-modal__footer">{footer}</footer>}
      </div>
    </dialog>
  )
}
