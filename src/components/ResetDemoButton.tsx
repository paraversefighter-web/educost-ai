import { createDefaultScenario, isSameScenario } from '../data/sampleScenario'
import { useScenario } from '../state/scenarioContext'

interface ResetDemoButtonProps {
  className?: string
}

/** Shared reset action. Asks for confirmation before discarding entered data. */
export function ResetDemoButton({ className = '' }: ResetDemoButtonProps) {
  const { scenario, comparisonOptions, advisorMessages, resetDemoData } = useScenario()

  function handleReset() {
    const hasEnteredData =
      !isSameScenario(scenario, createDefaultScenario()) ||
      comparisonOptions.length > 0 ||
      advisorMessages.length > 0

    if (hasEnteredData) {
      const confirmed = window.confirm(
        'Reset demo data? This clears the scenario and comparison values you have entered and restores the defaults. This cannot be undone.',
      )
      if (!confirmed) {
        return
      }
    }

    resetDemoData()
  }

  return (
    <button
      type="button"
      onClick={handleReset}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-brand/40 hover:bg-brand-soft/50 hover:text-brand-strong ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 4v5h5" />
        <path d="M5.5 9A8 8 0 1 1 4.6 14" />
      </svg>
      Reset demo
    </button>
  )
}
