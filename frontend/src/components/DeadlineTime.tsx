const formatter = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })

export function DeadlineTime({ value }: { value: string }) {
  return <time dateTime={value}>{formatter.format(new Date(value))}</time>
}
