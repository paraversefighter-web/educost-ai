import { AppShell } from '../components/AppShell'
import { AiAdvisorPage } from '../features/ai-advisor/AiAdvisorPage'
import { EducationCostPage } from '../features/education-cost/EducationCostPage'
import { LoanCalculatorPage } from '../features/loan-calculator/LoanCalculatorPage'
import { OverviewPage } from '../features/overview/OverviewPage'
import { FinancialReportPage } from '../features/risk-report/FinancialReportPage'
import { UniversityComparisonPage } from '../features/university-comparison/UniversityComparisonPage'
import { useHashRoute } from '../hooks/useHashRoute'
import { ScenarioProvider } from '../state/ScenarioProvider'
import type { RouteId } from './navigation'

function renderRoute(routeId: RouteId) {
  switch (routeId) {
    case 'overview':
      return <OverviewPage />
    case 'education-cost':
      return <EducationCostPage />
    case 'loan-calculator':
      return <LoanCalculatorPage />
    case 'university-comparison':
      return <UniversityComparisonPage />
    case 'ai-advisor':
      return <AiAdvisorPage />
    case 'financial-report':
      return <FinancialReportPage />
  }
}

export default function App() {
  const routeId = useHashRoute()

  return (
    <ScenarioProvider>
      <AppShell routeId={routeId}>{renderRoute(routeId)}</AppShell>
    </ScenarioProvider>
  )
}
