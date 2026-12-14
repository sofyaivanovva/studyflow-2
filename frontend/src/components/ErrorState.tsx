interface ErrorStateProps {
  message: string
  onRetry: () => void
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="error-state" data-state="error" role="alert">
      <p>{message}</p>
      <button className="button button--quiet" onClick={onRetry}>Повторить</button>
    </div>
  )
}
