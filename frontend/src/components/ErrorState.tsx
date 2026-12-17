import { Button } from './ui'

interface ErrorStateProps {
  message: string
  onRetry: () => void
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="error-state" data-state="error" role="alert">
      <p>{message}</p>
      <Button variant="secondary" size="sm" onClick={onRetry}>Повторить</Button>
    </div>
  )
}
