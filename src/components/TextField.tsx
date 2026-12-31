interface TextFieldProps {
  id: string
  label: string
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  hint?: string
  error?: string
  maxLength?: number
}

export function TextField({
  id,
  label,
  value,
  onValueChange,
  placeholder,
  hint,
  error,
  maxLength = 80,
}: TextFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = error ? errorId : hintId

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <div
        className={`mt-1.5 flex items-center rounded-xl border bg-surface transition-colors focus-within:ring-2 ${
          error
            ? 'border-red-300 focus-within:border-red-400 focus-within:ring-red-100'
            : 'border-line hover:border-ink-muted/35 focus-within:border-brand focus-within:ring-brand/15'
        }`}
      >
        <input
          id={id}
          type="text"
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="w-full min-w-0 bg-transparent py-2.5 text-sm text-ink placeholder:font-normal placeholder:text-ink-muted/60 focus:outline-none pl-3.5 pr-3"
        />
      </div>
      {error ? (
        <p id={errorId} className="mt-1.5 text-xs font-medium leading-5 text-red-700">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="mt-1.5 text-xs leading-5 text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
