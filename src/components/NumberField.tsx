import { useState } from 'react'

interface NumberFieldProps {
  id: string
  label: string
  value: number
  onValueChange: (value: number) => void
  /** Validation message from the shared validation layer. */
  error?: string | null
  hint?: string
  prefix?: string
  suffix?: string
  placeholder?: string
}

function formatNumberForEditing(value: number): string {
  return Number.isFinite(value) ? String(value) : ''
}

/**
 * Parses a typed draft into a number. Blank input is treated as zero so clearing
 * a field never produces NaN. Non-numeric drafts return `null` and are flagged
 * locally without touching shared state. Negative numbers are passed through so
 * the shared validator can flag them consistently.
 */
function parseDraft(raw: string): number | null {
  const cleaned = raw.replace(/[,\s₹]/g, '')

  if (cleaned === '') {
    return 0
  }
  if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(cleaned)) {
    return null
  }

  const parsed = Number(cleaned)
  return Number.isFinite(parsed) ? parsed : null
}

export function NumberField({
  id,
  label,
  value,
  onValueChange,
  error = null,
  hint,
  prefix,
  suffix,
  placeholder,
}: NumberFieldProps) {
  // The parent remounts these fields (via a revision key) when sample data is
  // loaded or the scenario is reset, so the draft only needs to track typing.
  const [text, setText] = useState(() => formatNumberForEditing(value))
  const [parseError, setParseError] = useState<string | null>(null)

  const message = parseError ?? error
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = `${id}-error`
  const describedBy = message ? errorId : hintId

  function handleChange(next: string) {
    setText(next)

    const parsed = parseDraft(next)
    if (parsed === null) {
      setParseError('Enter a valid number.')
      return
    }

    setParseError(null)
    onValueChange(parsed)
  }

  function handleBlur() {
    const parsed = parseDraft(text)
    if (parsed === null) {
      setParseError('Enter a valid number.')
      return
    }

    setParseError(null)
    setText(formatNumberForEditing(value))
  }

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <div
        className={`mt-1.5 flex items-center rounded-xl border bg-surface transition-colors focus-within:ring-2 ${
          message
            ? 'border-red-300 focus-within:border-red-400 focus-within:ring-red-100'
            : 'border-line hover:border-ink-muted/35 focus-within:border-brand focus-within:ring-brand/15'
        }`}
      >
        {prefix ? (
          <span
            aria-hidden="true"
            className="pl-3.5 text-sm font-medium text-ink-muted"
          >
            {prefix}
          </span>
        ) : null}
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={text}
          onChange={(event) => handleChange(event.target.value)}
          onBlur={handleBlur}
          placeholder={placeholder}
          aria-invalid={message ? true : undefined}
          aria-describedby={describedBy}
          className={`w-full min-w-0 bg-transparent py-2.5 text-base font-medium tabular-nums text-ink placeholder:font-normal placeholder:text-ink-muted/50 focus:outline-none ${
            prefix ? 'pl-2' : 'pl-3.5'
          } pr-3`}
        />
        {suffix ? (
          <span className="whitespace-nowrap pr-3.5 text-xs font-medium text-ink-muted">
            {suffix}
          </span>
        ) : null}
      </div>
      {message ? (
        <p id={errorId} className="mt-1.5 text-xs font-medium leading-5 text-red-700">
          {message}
        </p>
      ) : hint ? (
        <p id={hintId} className="mt-1.5 text-xs leading-5 text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
