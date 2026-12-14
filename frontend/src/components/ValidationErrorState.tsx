export function ValidationErrorState({ id, message }: { id?: string; message: string }) {
  return (
    <p id={id} className="validation-state" data-state="validation-error" role="alert">
      {message}
    </p>
  )
}
