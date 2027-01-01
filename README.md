# EduCost AI

Education finance transparency prototype that helps students estimate the full cost of higher education and understand the repayment implications of borrowing before they commit.

> **Build status: Phases 0–6 complete — Full MVP implemented.** All five modules (Overview, Education Cost, Loan Calculator, University Comparison, Education Loan Planner, Financial Risk Report) are fully functional and share one centralized, LocalStorage-persisted scenario state. Print/PDF support via `@media print` stylesheet. Vercel deployment ready with no serverless functions required.

## Stack

- React 19 + TypeScript (strict) + Vite 8
- Tailwind CSS v4 via `@tailwindcss/vite`
- Lightweight hash-based routing (no router dependency)
- Vitest for unit tests
- Oxlint

No database, authentication, payment processing, state-management library or external university integration is included.

## Getting started

Requires Node.js 20+ and npm (developed with Node 24).

```bash
npm install
npm run dev
```

Open the URL printed by Vite (default `http://localhost:5173`).

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run type-check` | Strict TypeScript check for the app, config and `/api` functions |
| `npm run lint` | Lint the project with Oxlint |
| `npm run test` | Run the Vitest unit test suite once |
| `npm run test:watch` | Run Vitest in watch mode while developing |
| `npm run build` | Type-check and build the production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |

## What works

### Shared foundation (Phase 0–1)

- **Shared scenario state** (`src/state/`): one React context/provider and pure reducer hold `AppState` (scenario + comparison options + planner state) for every module page. Derived totals are never stored.
- **Education Cost Calculator** (`#/education-cost`): university name, course name, course duration, annual tuition, accommodation, food & living, transportation, books & equipment, other/miscellaneous annual costs, and one-time costs. Results update live as you type.
- **Pure cost engine** (`src/lib/calculations/educationCost.ts`):
  - Annual recurring cost = sum of the six annual categories.
  - Per-category totals = annual amount × course duration.
  - One-time costs are added once, never multiplied.
  - Total education cost = annual recurring cost × duration + one-time costs.
- **Validation**: negative amounts, non-numeric drafts, non-positive durations, durations above 15 years and non-finite values are flagged inline. Calculation pauses and the summary shows a clear empty/error state until inputs are valid.
- **INR formatting**: all money uses `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })`; values keep full precision internally and are rounded only for display.
- **Persistence**: scenario and comparison inputs are saved to `localStorage` under the versioned key `educost-ai:scenario:v1`. Planner state is session-only. Corrupted, outdated or structurally invalid stored data falls back to a clean scenario with a visible notice; unavailable storage is handled without crashing. While an input is invalid, the last valid snapshot is kept.
- **Sample scenario**: "Load sample scenario" fills illustrative, clearly labelled figures. The page shows "Sample data — edit these values", the header shows a "Sample data" badge, and editing any field switches the scenario to `user-entered`.
- **Reset**: "Reset demo" clears the scenario, comparison options and session messages. It asks for confirmation when data has been entered.

### Loan & EMI Calculator (Phase 2)

- **Loan Calculator** (`#/loan-calculator`): live EMI estimate with:
  - **Principal source** — `Linked to education cost` derives `max(0, total education cost − student contribution)` from the shared scenario; `Manual override` lets you enter your own principal. Switching to manual seeds the field once from the current requirement; it is never silently forced back to match education costs. Overrides are labelled as user-entered in the summary, the page notice and Overview.
  - **Loan terms** — annual interest rate (0–30%), repayment tenure in years (whole months only, up to 50 years), moratorium period (0–120 whole months) and moratorium treatment (`none` or `simple-interest-estimate`).
  - **Inputs** are clearly labelled with hints, inline validation messages, `aria-invalid` and described-by wiring.
- **Pure loan engine** (`src/lib/calculations/loan.ts`) — deterministic TypeScript:
  - Reducing-balance EMI: monthly rate `r = annualInterestRate / 100 / 12`, `n = tenureYears × 12`; for `r > 0`, `EMI = P × r × (1 + r)^n / ((1 + r)^n − 1)`; for `r = 0`, `EMI = P / n`; zero principal gives zero EMI, totals and an empty schedule.
  - Total repayment = `EMI × n`; total interest = total repayment − loan principal (includes moratorium interest).
  - Monthly amortization schedule: `interest = openingBalance × r`, principal paid is the payment minus interest, closing balance is clamped at zero, and the final payment is adjusted to clear the remaining balance exactly.
  - Moratorium: `none` adds no interest; `simple-interest-estimate` adds `P × annualRate × (moratoriumMonths / 12)` to the repayment principal before the standard EMI. The simplified estimate is shown with the fixed disclosure: "Simplified estimate. Actual moratorium interest, compounding, disbursement timing and capitalization depend on lender terms."
  - `evaluateScenarioLoan` is the single shared evaluation used by the Loan page and Overview; invalid inputs pause the calculation with a reason instead of producing partial or fake figures.
- **Results**:
  - Prominent EMI summary card with total interest, total repayment, moratorium interest/repayment principal when applicable, repayment duration, and an accessible principal-vs-interest stacked bar with amounts and shares.
  - Repayment schedule with a **Yearly summary** (default, partial final year supported) and a **Monthly schedule** toggle, scrollable accessible tables, zero-principal empty state and paused state.
  - Assumptions & method panel documenting the principal source, EMI formula, schedule rounding, moratorium treatment and estimate-only disclaimer.

### University Cost Comparison (Phase 3)

- **Comparison page** (`#/university-comparison`): add up to three university/course options using the same education cost engine as the main calculator.
- **Side-by-side table**: compares total education cost, loan requirement, duration, and per-option breakdown.
- **Active scenario integration**: "Add current scenario" button adds the active scenario to comparison with one click.
- **Lowest-cost indicator**: highlights the option with the lowest total education cost.
- **Active scenario summary**: shows the active scenario's EMI, total interest, total repayment, and loan principal alongside comparison options.
- **Sample data badges**: each option clearly labelled as sample or user-entered.

### Education Loan Planner (Phase 4)

- **Loan Planner** (`#/loan-planner`): plan your education loan with transparent repayment comparisons and a what-if simulator.
- **Loan Breakdown**: shows total education cost, student contribution, required loan principal, interest rate, tenure, and contribution percentage from the current scenario.
- **Repayment Strategy Comparison**: compares 5, 7, and 10-year tenures with monthly EMI, total interest, total repayment, and interest as % of principal. Lowest-interest option highlighted.
- **What-If Simulator**: interactive controls for student contribution, annual interest rate, loan tenure, and optional annual prepayment. Shows simulated loan figures with prepayment estimates. Reset button restores scenario values.
- **Recommended Loan Plan**: identifies the lowest-total-interest option among the tested strategies, with clear trade-off explanations (longer tenure → lower EMI, higher total interest; shorter tenure → higher EMI, lower total interest) and the user's simulated plan if they modified inputs.

### Financial Risk Report (Phase 5)

- **Report page** (`#/financial-report`): transparent, printable summary of costs, borrowing, and risk assessment.
- **Overall risk classification**: Low / Moderate / High badge derived from deterministic rules.
- **Education cost breakdown**: per-category totals (tuition, accommodation, food, transport, books, other, one-time).
- **Loan burden analysis**: principal, rate, tenure, EMI, total interest, total repayment, moratorium interest.
- **EMI-to-income ratio**: calculated when expected income provided; shows "not provided" state with link to Loan Calculator.
- **Risk observations**: rule-based observations with severity (Info/Warning/Concern) and plain-language explanations.
- **Assumptions & limitations**: documented calculation assumptions and estimate-only disclaimers.
- **Print/Save as PDF**: `window.print()` with `@media print` stylesheet hiding navigation and controls.

### Overview (Phase 0–6)

- **Overview page** (`#/overview`): shows total estimated education cost plus derived loan metrics — estimated loan requirement, estimated monthly EMI and total interest — from the same shared evaluation, with sample badge, manual-override notice, paused states and quick links to all five modules.
- **Legacy snapshots**: Phase 1 saved data without `principalMode` is upgraded on load (`principal: 0` → linked, positive principal → manual override) before validation; genuinely invalid stored data still falls back to a clean scenario with a recovery notice.

## Completed phases

| Phase | Scope | Status |
| --- | --- | --- |
| 0 | Repository inspection, scaffold, shell, navigation, shared types | Complete |
| 1 | Shared state and Education Cost Calculator | Complete |
| 2 | Education Loan & EMI Calculator | Complete |
| 3 | University Cost Comparison | Complete |
| 4 | Education Loan Planner | Complete |
| 5 | Financial Risk Report and print layout | Complete |
| 6 | Integration, quality pass and deployment preparation | Complete |

## Project structure

```text
educost-ai/
├── public/
│   └── favicon.svg
├── src/
│   ├── app/
│   │   ├── App.tsx                 # ScenarioProvider + route switch
│   │   └── navigation.ts           # Navigation metadata, statuses and hash parsing
│   ├── components/
│   │   ├── AppShell.tsx            # Responsive shell, header, sidebar, mobile nav
│   │   ├── BrandMark.tsx
│   │   ├── MetricCard.tsx          # Reusable summary metric tile
│   │   ├── NavIcon.tsx
│   │   ├── NumberField.tsx         # Numeric input with draft parsing + validation display
│   │   ├── ResetDemoButton.tsx     # Shared reset action with confirmation
│   │   ├── SampleBadge.tsx         # Header/result sample provenance badge
│   │   └── TextField.tsx           # Text input
│   ├── data/
│   │   └── sampleScenario.ts       # Default state, illustrative sample, equality helpers
│   ├── features/
│   │   ├── overview/OverviewPage.tsx
│   │   ├── education-cost/
│   │   │   ├── EducationCostPage.tsx
│   │   │   ├── CostSummary.tsx     # Live total, metric cards and detailed breakdown
│   │   │   └── expenseFields.ts    # Field labels/hints mapped to shared interface
│   │   ├── loan-calculator/
│   │   │   ├── LoanCalculatorPage.tsx  # Inputs, linked/manual principal, moratorium, notices
│   │   │   ├── LoanSummaryCard.tsx     # EMI hero, totals, duration and paused states
│   │   │   ├── PrincipalVsInterestBar.tsx  # Accessible stacked bar with shares
│   │   │   ├── RepaymentSchedule.tsx   # Yearly summary / monthly schedule tables
│   │   │   └── LoanAssumptions.tsx     # Formulas, moratorium disclosure and disclaimers
│   │   ├── university-comparison/
│   │   │   ├── UniversityComparisonPage.tsx
│   │   │   ├── ComparisonTable.tsx
│   │   │   ├── ComparisonOptionCard.tsx
│   │   │   └── EmptyComparison.tsx
│   │   ├── loan-planner/LoanPlannerPage.tsx
│   │   └── risk-report/FinancialReportPage.tsx
│   ├── hooks/
│   │   └── useHashRoute.ts
│   ├── lib/
│   │   ├── advisor/
│   │   │   └── rules.ts             # Rule-based financial analysis engine
│   │   ├── calculations/
│   │   │   ├── educationCost.ts
│   │   │   ├── educationCost.test.ts
│   │   │   ├── loan.ts              # Pure EMI, moratorium, schedule and scenario evaluation
│   │   │   ├── loan.test.ts
│   │   │   ├── risk.ts              # Deterministic risk assessment engine
│   │   │   └── risk.test.ts
│   │   ├── currency.ts             # INR formatter
│   │   ├── currency.test.ts
│   │   ├── format.ts               # Duration and month formatters
│   │   ├── format.test.ts
│   │   ├── storage.ts              # Versioned, validated LocalStorage persistence + legacy upgrade
│   │   ├── storage.test.ts
│   │   ├── validation.ts           # Validation + stored-data schema guards
│   │   └── validation.test.ts
│   ├── state/
│   │   ├── ScenarioProvider.tsx    # Owns AppState, persists scenario/comparison inputs
│   │   ├── scenarioContext.ts      # Context + useScenario hook
│   │   ├── scenarioReducer.ts      # Pure reducer
│   │   └── scenarioReducer.test.ts
│   ├── types/
│   │   └── finance.ts              # Shared single-source-of-truth data model
│   ├── index.css                   # Tailwind import, design tokens, print stylesheet
│   └── main.tsx
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── vercel.json
└── vite.config.ts
```

### Data model notes

- `StudentScenario` carries a `dataSource: DataSource` field (`'sample' | 'user-entered'`) so sample provenance is persisted and reflected in the header, page banner and summary (added in Phase 1).
- `LoanInputs` carries `principalMode: 'linked' | 'manual'` (added in Phase 2). In `linked` mode `principal` stays `0` and the effective principal is derived from the shared education cost and `studentContribution`; in `manual` mode `principal` holds the explicit user-entered override. Legacy Phase 1 snapshots without `principalMode` are upgraded on load before validation.

## Environment variables

No environment variables are required. All analysis runs entirely client-side using deterministic rules — no API keys or external services required.

## Demo

Try the live prototype: **https://educost-ai.vercel.app**

## Deployment

- Import this `educost-ai` directory as a Vercel project (or any static hosting). Vercel detects Vite automatically: build command `npm run build`, output directory `dist`.
- No serverless functions required — the application runs entirely client-side.
- Routing uses URL hashes, so no SPA rewrite rules are required.

## Known limitations

- The cost calculator has no add/remove row UI yet; one-time expenses are a single combined amount.
- Loan figures are deterministic prototype estimates: reducing-balance EMI with a 0–30% annual rate, 1 month–50 years tenure (whole months) and 0–120 moratorium months. Processing fees, insurance, taxes, prepayment, floating rates and lender-specific schedules are not modelled.
- Moratorium support is limited to `none` and the simplified `simple-interest-estimate`; it does not compound monthly and does not model disbursement timing. Actual lender terms vary.
- Persistence is local to one browser/device and is not synced. Values with invalid inputs are not saved (the last valid snapshot is kept).
- Unit tests cover the cost, loan, and risk engines, validation, storage persistence/recovery/legacy upgrade, reducer/reset and formatting. Browser checks are run manually with Playwright against the production preview; no e2e suite is checked into this repository.
- The Education Loan Planner uses deterministic rule-based analysis — it does not connect to any external AI service or LLM.

All values are estimates based on user inputs. See the EduCost AI documentation pack (`01_PRODUCT_REQUIREMENTS.md` through `12_DEFINITION_OF_DONE.md`) for the full specification.