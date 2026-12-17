export type SpinnerProps = { className?: string; size?: 'sm' | 'md' | 'lg' } & (
  | { decorative: true; label?: never }
  | { decorative?: false; label: string }
)

export function Spinner({ className, size = 'md', decorative, label }: SpinnerProps) {
  const classes = ['sf-ui-spinner', `sf-ui-spinner--${size}`, className]

  return (
    <span
      className={classes.filter(Boolean).join(' ')}
      role={decorative ? undefined : 'status'}
      aria-hidden={decorative || undefined}
    >
      <span className="sf-ui-spinner__ring" aria-hidden="true" />
      {!decorative && <span className="sf-ui-visually-hidden">{label}</span>}
    </span>
  )
}
