import { Button } from './ui'

interface EmptyStateProps {
  filtered: boolean
  hasResults: boolean
  onReset?: () => void
}

export function EmptyState({ filtered, hasResults, onReset }: EmptyStateProps) {
  if (hasResults) {
    return <p className="empty-state" data-state="empty" role="status">На этой странице нет задач.</p>
  }

  return (
    <div className="empty-state" data-state="empty" role="status">
      <p>{filtered ? 'Нет задач по выбранной дисциплине.' : 'Задач пока нет.'}</p>
      {filtered && onReset && <Button variant="secondary" size="sm" onClick={onReset}>Сбросить фильтр</Button>}
    </div>
  )
}
