interface ModulePlaceholderProps {
  moduleNumber: number
  phaseLabel: string
  title: string
  description: string
  intro: string
  capabilities: readonly string[]
}

/**
 * Temporary preview shown in Phase 0 for each product module. It only explains
 * the planned scope and intentionally contains no inputs, results or controls
 * that could be mistaken for working functionality.
 */
export function ModulePlaceholder({
  moduleNumber,
  phaseLabel,
  title,
  description,
  intro,
  capabilities,
}: ModulePlaceholderProps) {
  return (
    <div className="mx-auto max-w-3xl space-y-7">
      <header>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
            Module {String(moduleNumber).padStart(2, '0')}
          </p>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
            Planned for {phaseLabel}
          </span>
        </div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-ink-muted sm:text-lg sm:leading-8">
          {description}
        </p>
      </header>

      <section
        aria-labelledby="module-scope-heading"
        className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-8"
      >
        <h2 id="module-scope-heading" className="text-base font-semibold text-ink">
          What this module will cover
        </h2>
        <p className="mt-2 text-sm leading-6 text-ink-muted">{intro}</p>
        <ul className="mt-5 space-y-3 border-t border-line/80 pt-5">
          {capabilities.map((capability) => (
            <li key={capability} className="flex items-start gap-3 text-sm leading-6 text-ink">
              <svg
                viewBox="0 0 20 20"
                className="mt-0.5 h-4 w-4 shrink-0 text-brand"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="10"
                  cy="10"
                  r="8"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  opacity="0.35"
                />
                <path
                  d="m6.6 10.2 2.2 2.2 4.6-4.9"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>{capability}</span>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-label="Module status"
        className="flex flex-col gap-4 rounded-2xl border border-line bg-surface-subtle p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
      >
        <p className="max-w-xl text-sm leading-6 text-ink-muted">
          <span className="font-medium text-ink">Not built yet.</span> This page previews
          the planned scope. No inputs or results are shown here, so nothing can be
          mistaken for a calculated answer.
        </p>
        <a
          href="#/overview"
          className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-brand/40 hover:text-brand sm:self-auto"
        >
          <span aria-hidden="true">←</span>
          Back to overview
        </a>
      </section>
    </div>
  )
}
