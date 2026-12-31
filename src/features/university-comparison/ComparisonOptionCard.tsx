import { useState } from 'react'
import { NumberField } from '../../components/NumberField'
import { TextField } from '../../components/TextField'
import { calculateEducationCost } from '../../lib/calculations/educationCost'
import { formatINR } from '../../lib/currency'
import { formatDuration } from '../../lib/format'
import { hasEducationCostErrors, validateEducationCostInputs } from '../../lib/validation'
import type { ExpenseInputs } from '../../types/finance'

interface ComparisonOptionCardProps {
  option: {
    id: string
    institutionName: string
    courseName: string
    durationYears: number
    expenses: ExpenseInputs
    dataSource: 'user-entered' | 'sample'
  }
  isNew?: boolean
  onSave: (option: {
    id: string
    institutionName: string
    courseName: string
    durationYears: number
    expenses: ExpenseInputs
    dataSource: 'user-entered' | 'sample'
  }) => void
  onCancel: () => void
  onUpdate?: (id: string, option: Partial<{
    institutionName: string
    courseName: string
    durationYears: number
    expenses: ExpenseInputs
    dataSource: 'user-entered' | 'sample'
  }>) => void
  onRemove?: (id: string) => void
}

const EXPENSE_CONFIGS = [
  { field: 'tuitionPerYear' as const, label: 'Tuition fees', hint: 'Course or program tuition charged each year.', prefix: '₹', suffix: '/ year' },
  { field: 'accommodationPerYear' as const, label: 'Accommodation', hint: 'Hostel, rent and housing costs per year.', prefix: '₹', suffix: '/ year' },
  { field: 'foodPerYear' as const, label: 'Food & living', hint: 'Meals, groceries and daily living costs per year.', prefix: '₹', suffix: '/ year' },
  { field: 'transportPerYear' as const, label: 'Transportation', hint: 'Commuting and travel costs per year.', prefix: '₹', suffix: '/ year' },
  { field: 'booksAndEquipmentPerYear' as const, label: 'Books & equipment', hint: 'Textbooks, laptop, lab equipment and supplies per year.', prefix: '₹', suffix: '/ year' },
  { field: 'otherPerYear' as const, label: 'Other / miscellaneous', hint: 'Any other recurring expense you expect each year.', prefix: '₹', suffix: '/ year' },
] as const

const ONE_TIME_CONFIG = {
  field: 'oneTimeCosts' as const,
  label: 'One-time expenses',
  hint: 'Admission fees, deposits or setup costs paid once — not multiplied by course duration.',
  prefix: '₹',
  suffix: 'once',
} as const

export function ComparisonOptionCard({
  option,
  isNew = false,
  onSave,
  onCancel,
  onUpdate,
  onRemove,
}: ComparisonOptionCardProps) {
  const [draft, setDraft] = useState({
    institutionName: option.institutionName,
    courseName: option.courseName,
    durationYears: option.durationYears,
    expenses: { ...option.expenses },
  })

  const draftErrors = validateEducationCostInputs(draft.durationYears, draft.expenses)
  const draftHasErrors = hasEducationCostErrors(draftErrors)
  const draftBreakdown = draftHasErrors ? null : calculateEducationCost(draft.durationYears, draft.expenses)
  const draftLoanRequirement = draftBreakdown ? Math.max(0, draftBreakdown.totalEducationCost - 0) : null

  function handleSave() {
    if (draftHasErrors) return
    onSave({
      ...option,
      institutionName: draft.institutionName,
      courseName: draft.courseName,
      durationYears: draft.durationYears,
      expenses: draft.expenses,
    })
  }

  function handleCancel() {
    onCancel()
  }

  function handleUpdate(field: keyof typeof draft, value: string | number) {
    setDraft((prev) => ({ ...prev, [field]: value }))
    if (onUpdate) {
      onUpdate(option.id, { [field]: value })
    }
  }

  function handleExpenseChange(field: keyof ExpenseInputs, value: number) {
    setDraft((prev) => ({
      ...prev,
      expenses: { ...prev.expenses, [field]: value },
    }))
    if (onUpdate) {
      onUpdate(option.id, { expenses: { ...draft.expenses, [field]: value } })
    }
  }

  return (
    <section
      aria-labelledby={`option-${option.id}-heading`}
      className="rounded-2xl border border-line bg-surface shadow-card"
    >
      <div className="flex flex-col gap-3 border-b border-line/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0">
          <h2 id={`option-${option.id}-heading`} className="text-base font-semibold text-ink">
            {isNew ? 'New option' : draft.institutionName || 'Unnamed option'}
          </h2>
          <p className="mt-0.5 text-sm leading-6 text-ink-muted">
            {isNew ? 'Enter details to add this option to the comparison.' : draft.courseName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isNew ? (
            <>
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center justify-center rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-brand/40 hover:text-brand"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={draftHasErrors || !draft.institutionName.trim() || !draft.courseName.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-strong disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Add option
              </button>
            </>
          ) : (
            <>
              {onRemove && (
                <button
                  type="button"
                  onClick={() => onRemove(option.id)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-100"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 4v5h5" />
                    <path d="M5.5 9A8 8 0 1 1 4.6 14" />
                  </svg>
                  Remove
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id={`option-${option.id}-institution`}
            label="University / institution name"
            value={draft.institutionName}
            onValueChange={(value) => handleUpdate('institutionName', value)}
            placeholder="e.g. Your university or college"
            {...(!draft.institutionName.trim() && !isNew ? { error: 'Enter an institution name' } : {})}
          />
          <TextField
            id={`option-${option.id}-course`}
            label="Course / program name"
            value={draft.courseName}
            onValueChange={(value) => handleUpdate('courseName', value)}
            placeholder="e.g. B.Tech Computer Science"
            {...(!draft.courseName.trim() && !isNew ? { error: 'Enter a course name' } : {})}
          />
          <NumberField
            id={`option-${option.id}-duration`}
            label="Course duration"
            value={draft.durationYears}
            onValueChange={(value) => handleUpdate('durationYears', value)}
            error={draftErrors.durationYears}
            hint="Total years of study. Greater than 0 and at most 15."
            suffix="years"
            placeholder="4"
          />
        </div>

        <section
          aria-labelledby={`option-${option.id}-annual-expenses-heading`}
          className="rounded-xl border border-line bg-surface-subtle p-4"
        >
          <h3 id={`option-${option.id}-annual-expenses-heading`} className="text-sm font-semibold text-ink">
            Annual recurring expenses
          </h3>
          <p className="mt-1 text-xs leading-5 text-ink-muted">
            Recurring costs charged every year. Each is multiplied by your course duration.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {EXPENSE_CONFIGS.map((config) => (
              <NumberField
                key={config.field}
                id={`option-${option.id}-${config.field}`}
                label={config.label}
                value={draft.expenses[config.field]}
                onValueChange={(value) => handleExpenseChange(config.field, value)}
                error={draftErrors.expenses[config.field]}
                hint={config.hint}
                prefix={config.prefix}
                suffix={config.suffix}
                placeholder="0"
              />
            ))}
          </div>
        </section>

        <section
          aria-labelledby={`option-${option.id}-one-time-heading`}
          className="rounded-xl border border-line bg-surface-subtle p-4"
        >
          <h3 id={`option-${option.id}-one-time-heading`} className="text-sm font-semibold text-ink">
            One-time expenses
          </h3>
          <p className="mt-1 text-xs leading-5 text-ink-muted">
            Paid once — never multiplied by course duration.
          </p>
          <div className="mt-4">
            <NumberField
              id={`option-${option.id}-${ONE_TIME_CONFIG.field}`}
              label={ONE_TIME_CONFIG.label}
              value={draft.expenses.oneTimeCosts}
              onValueChange={(value) => handleExpenseChange('oneTimeCosts', value)}
              error={draftErrors.expenses.oneTimeCosts}
              hint={ONE_TIME_CONFIG.hint}
              prefix={ONE_TIME_CONFIG.prefix}
              suffix={ONE_TIME_CONFIG.suffix}
              placeholder="0"
            />
          </div>
        </section>

        {draftBreakdown && (
          <div className="rounded-xl border border-brand/20 bg-brand-soft px-4 py-3">
            <p className="text-sm font-semibold text-brand-strong">Estimated cost breakdown</p>
            <dl className="mt-2 grid gap-x-8 gap-y-2 md:grid-cols-2">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-ink-muted">Annual recurring</dt>
                <dd className="text-right font-medium tabular-nums text-ink">{formatINR(draftBreakdown.annualRecurringCost)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-ink-muted">Duration</dt>
                <dd className="text-right font-medium tabular-nums text-ink">{formatDuration(draft.durationYears)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-ink-muted">Recurring total</dt>
                <dd className="text-right font-medium tabular-nums text-ink">{formatINR(draftBreakdown.recurringTotal)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-ink-muted">One-time costs</dt>
                <dd className="text-right font-medium tabular-nums text-ink">{formatINR(draftBreakdown.oneTimeCosts)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-t border-brand/30 pt-2">
                <dt className="font-medium text-ink">Total education cost</dt>
                <dd className="text-right text-base font-semibold tabular-nums text-brand-strong">{formatINR(draftBreakdown.totalEducationCost)}</dd>
              </div>
              {draftLoanRequirement !== null && draftLoanRequirement > 0 && (
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-ink-muted">Est. loan need (no contribution)</dt>
                  <dd className="text-right font-medium tabular-nums text-ink">{formatINR(draftLoanRequirement)}</dd>
                </div>
              )}
            </dl>
          </div>
        )}

        {draftHasErrors && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm leading-6 text-red-800">
            Please fix the highlighted inputs before saving.
          </p>
        )}
      </div>
    </section>
  )
}