import { useEffect, useRef, type ReactNode } from 'react'
import { NAVIGATION_ITEMS, getNavigationItem, type RouteId } from '../app/navigation'
import { useScenario } from '../state/scenarioContext'
import { BrandMark } from './BrandMark'
import { NavIcon } from './NavIcon'
import { ResetDemoButton } from './ResetDemoButton'
import { SampleBadge } from './SampleBadge'

interface AppShellProps {
  routeId: RouteId
  children: ReactNode
}

export function AppShell({ routeId, children }: AppShellProps) {
  const mainRef = useRef<HTMLElement>(null)
  const currentItem = getNavigationItem(routeId)
  const { scenario } = useScenario()
  const isSample = scenario.dataSource === 'sample'

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    mainRef.current?.focus({ preventScroll: true })
  }, [routeId])

  return (
    <div className="min-h-screen bg-canvas text-ink lg:flex">
      <a
        href="#main-content"
        onClick={(event) => {
          event.preventDefault()
          mainRef.current?.focus()
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 flex-col border-r border-line bg-surface lg:flex">
        <div className="px-6 pb-6 pt-7">
          <a href="#/overview" className="flex items-center gap-3 rounded-xl">
            <BrandMark className="h-10 w-10" />
            <span className="min-w-0">
              <span className="block text-lg font-semibold leading-tight tracking-tight text-ink">
                EduCost AI
              </span>
              <span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
                Education finance
              </span>
            </span>
          </a>
          <p className="mt-4 text-sm leading-6 text-ink-muted">
            Understand your education costs before you borrow.
          </p>
        </div>

        <nav aria-label="Primary" className="flex-1 overflow-y-auto px-4 pb-4">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
            Workspace
          </p>
          <ul className="space-y-1">
            {NAVIGATION_ITEMS.map((item) => {
              const isActive = item.id === routeId

              return (
                <li key={item.id}>
                  <a
                    href={item.hash}
                    aria-current={isActive ? 'page' : undefined}
                    className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-brand-soft text-brand-strong'
                        : 'text-ink-muted hover:bg-canvas hover:text-ink'
                    }`}
                  >
                    <NavIcon name={item.icon} className="h-5 w-5 shrink-0" />
                    <span className="flex-1">{item.label}</span>
                    {item.moduleNumber !== null ? (
                      <span
                        aria-hidden="true"
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] ${
                          isActive
                            ? 'bg-white/80 text-brand-strong'
                            : 'bg-canvas text-ink-muted group-hover:bg-white'
                        }`}
                      >
                        {String(item.moduleNumber).padStart(2, '0')}
                      </span>
                    ) : null}
                  </a>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="m-4 rounded-2xl border border-line bg-canvas p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
            Prototype
          </p>
          <p className="mt-1.5 text-sm leading-5 text-ink-muted">
            All figures are estimates based on the inputs you provide — not verified
            fee data or financial advice.
          </p>
        </div>
      </aside>

      <div className="flex min-h-screen flex-1 flex-col lg:pl-72">
        <header className="z-20 border-b border-line bg-surface/95 backdrop-blur-sm lg:sticky lg:top-0">
          <div className="flex items-center justify-between gap-3 px-4 pt-4 lg:hidden">
            <a
              href="#/overview"
              className="flex items-center gap-2.5 rounded-lg"
              aria-label="EduCost AI — overview"
            >
              <BrandMark className="h-9 w-9" />
              <span className="text-lg font-semibold tracking-tight text-ink">EduCost AI</span>
            </a>
            <ResetDemoButton className="shrink-0" />
          </div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-4 pb-3 pt-1.5 lg:hidden">
            <p className="text-xs leading-5 text-ink-muted">
              Understand your education costs before you borrow.
            </p>
            {isSample ? <SampleBadge /> : null}
          </div>

          <nav aria-label="Primary" className="border-t border-line/80 lg:hidden">
            <ul className="flex gap-1 overflow-x-auto px-3 py-2">
              {NAVIGATION_ITEMS.map((item) => {
                const isActive = item.id === routeId

                return (
                  <li key={item.id} className="shrink-0">
                    <a
                      href={item.hash}
                      aria-current={isActive ? 'page' : undefined}
                      className={`block whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-brand text-white shadow-sm'
                          : 'text-ink-muted hover:bg-canvas hover:text-ink'
                      }`}
                    >
                      {item.label}
                    </a>
                  </li>
                )
              })}
            </ul>
          </nav>

          <div className="hidden h-16 items-center justify-between gap-4 px-10 lg:flex">
            <div className="flex items-center gap-2.5 text-sm">
              <span className="font-medium text-ink-muted">Workspace</span>
              <span aria-hidden="true" className="text-ink-muted/50">
                /
              </span>
              <span className="font-semibold text-ink">{currentItem.label}</span>
            </div>
            <div className="flex items-center gap-3">
              {isSample ? <SampleBadge /> : null}
              <ResetDemoButton />
            </div>
          </div>
        </header>

        <main
          id="main-content"
          ref={mainRef}
          tabIndex={-1}
          className="flex-1 px-4 py-6 focus:outline-none sm:px-6 sm:py-8 lg:px-10 lg:py-10"
        >
          <div className="mx-auto w-full max-w-5xl">{children}</div>
        </main>

        <footer className="border-t border-line/80 px-4 py-5 text-xs leading-5 text-ink-muted sm:px-6 lg:px-10">
          <div className="mx-auto flex max-w-5xl flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <p>EduCost AI · Education finance transparency prototype</p>
            <p>Estimates only. Not financial advice.</p>
          </div>
        </footer>
      </div>
    </div>
  )
}
