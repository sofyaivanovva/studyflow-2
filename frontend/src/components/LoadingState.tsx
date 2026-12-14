export function LoadingState() {
  return (
    <div className="loading-state" data-state="loading" role="status">
      <p>Загружаем задачи…</p>
      <div className="skeleton" aria-hidden="true"><span /><span /><span /></div>
    </div>
  )
}
