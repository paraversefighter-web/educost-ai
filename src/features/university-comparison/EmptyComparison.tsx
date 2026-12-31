import { useState } from 'react'
import { NumberField } from '../../components/NumberField'
import { TextField } from '../../components/TextField'
import { calculateEducationCost } from '../../lib/calculations/educationCost'
import { formatINR } from '../../lib/currency'
import { formatDuration } from '../../lib/format'
import { hasEducationCostErrors, validateEducationCostInputs } from '../../lib/validation'
import type { ExpenseInputs } from '../../types/finance'

interface EmptyComparisonProps {
  onAddOption: (option: {
    id: string
    institutionName: string
    courseName: string
    durationYears: number
    expenses: ExpenseInputs
    dataSource: 'user-entered' | 'sample'
  }) => void
  disabled: boolean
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

export function EmptyComparison({ onAddOption, disabled }: EmptyComparisonProps) {
  const [draft, setDraft] = useState({
    institutionName: '',
    courseName: '',
    durationYears: 1,
    expenses: {
      tuitionPerYear: 0,
      accommodationPerYear: 0,
      foodPerYear: 0,
      transportPerYear: 0,
      booksAndEquipmentPerYear: 0,
      otherPerYear: 0,
      oneTimeCosts: 0,
    },
  })

  const draftErrors = validateEducationCostInputs(draft.durationYears, draft.expenses)
  const draftHasErrors = hasEducationCostErrors(draftErrors)
  const draftBreakdown = draftHasErrors ? null : calculateEducationCost(draft.durationYears, draft.expenses)
  const draftLoanRequirement = draftBreakdown ? Math.max(0, draftBreakdown.totalEducationCost - 0) : null

  function handleSave() {
    if (draftHasErrors) return
    if (!draft.institutionName.trim() || !draft.courseName.trim()) return
    onAddOption({
      id: crypto.randomUUID(),
      institutionName: draft.institutionName,
      courseName: draft.courseName,
      durationYears: draft.durationYears,
      expenses: { ...draft.expenses },
      dataSource: 'user-entered',
    })
  }

  function handleUpdate(field: keyof typeof draft, value: string | number) {
    setDraft((prev) => ({ ...prev, [field]: value }))
  }

  function handleExpenseChange(field: keyof ExpenseInputs, value: number) {
    setDraft((prev) => ({
      ...prev,
      expenses: { ...prev.expenses, [field]: value },
    }))
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-dashed border-line bg-surface-subtle p-8 text-center">
        <svg
          viewBox="0 0 24 24"
          className="mx-auto h-12 w-12 text-ink-muted"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3.5 5 6v5.5c0 4.2 2.8 7.5 7 9 4.2-1.5 7-4.8 7-9V6l-7-2.5Z" />
          <path d="m9.2 12.2 1.9 1.9 3.8-4" />
        </svg>
        <h2 className="mt-4 text-xl font-semibold text-ink">No options to compare</h2>
        <p className="mt-2 max-w-md mx-auto text-sm leading-6 text-ink-muted">
          Add your first university or course option to start comparing. You can compare up to
          three options side by side.
        </p>
      </div>

      <section
        aria-labelledby="empty-option-heading"
        className="rounded-2xl border border-line bg-surface shadow-card"
      >
        <div className="flex flex-col gap-3 border-b border-line/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="min-w-0">
            <h2 id="empty-option-heading" className="text-base font-semibold text-ink">
              Add your first option
            </h2>
            <p className="mt-0.5 text-sm leading-6 text-ink-muted">
              Enter the institution, course and expense details below.
            </p>
          </div>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="empty-option-institution"
              label="University / institution name"
              value={draft.institutionName}
              onValueChange={(value) => handleUpdate('institutionName', value)}
              placeholder="e.g. Your university or college"
              {...(!draft.institutionName.trim() ? { error: 'Enter an institution name' } : {})}
            />
            <TextField
              id="empty-option-course"
              label="Course / program name"
              value={draft.courseName}
              onValueChange={(value) => handleUpdate('courseName', value)}
              placeholder="e.g. B.Tech Computer Science"
              {...(!draft.courseName.trim() ? { error: 'Enter a course name' } : {})}
            />
            <NumberField
              id="empty-option-duration"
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
            aria-labelledby="empty-option-annual-expenses-heading"
            className="rounded-xl border border-line bg-surface-subtle p-4"
          >
            <h3 id="empty-option-annual-expenses-heading" className="text-sm font-semibold text-ink">
              Annual recurring expenses
            </h3>
            <p className="mt-1 text-xs leading-5 text-ink-muted">
              Recurring costs charged every year. Each is multiplied by your course duration.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {EXPENSE_CONFIGS.map((config) => (
                <NumberField
                  key={config.field}
                  id={`empty-option-${config.field}`}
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
            aria-labelledby="empty-option-one-time-heading"
            className="rounded-xl border border-line bg-surface-subtle p-4"
          >
            <h3 id="empty-option-one-time-heading" className="text-sm font-semibold text-ink">
              One-time expenses
            </h3>
            <p className="mt-1 text-xs leading-5 text-ink-muted">
              Paid once — never multiplied by course duration.
            </p>
            <div className="mt-4">
              <NumberField
                id={`empty-option-${ONE_TIME_CONFIG.field}`}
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
              Please fix the highlighted inputs before adding.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={draftHasErrors || !draft.institutionName.trim() || !draft.courseName.trim() || disabled}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-strong disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Add option
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}