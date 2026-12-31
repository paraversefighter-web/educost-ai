import type { ReactNode } from 'react'

interface MetricCardProps {
  label: string
  value: ReactNode
  hint?: string
  className?: string
  tone?: 'default' | 'brand' | 'amber'
}

const TONE_CLASSES = {
  default: 'border-line bg-surface-subtle text-ink',
  brand: 'border-brand/15 bg-brand-soft text-brand-strong',
  amber: 'border-amber-200 bg-amber-50 text-amber-900',
} as const

export function MetricCard({
  label,
  value,
  hint,
  className = '',
  tone = 'default',
}: MetricCardProps) {
  return (
    <div className={`min-w-0 rounded-xl border p-4 ${TONE_CLASSES[tone]} ${className}`}>
      <p className="text-xs font-medium uppercase tracking-[0.12em] text-ink-muted">{label}</p>
      <p className="mt-1.5 text-xl font-semibold tabular-nums tracking-tight">{value}</p>
      {hint ? <p className="mt-1 text-xs leading-5 text-ink-muted">{hint}</p> : null}
    </div>
  )
}
