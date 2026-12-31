import { createContext, useContext } from 'react'
import type { ExpenseField } from '../lib/validation'
import type {
  AdvisorMessage,
  EducationOption,
  LoanPrincipalMode,
  MoratoriumTreatment,
  StudentScenario,
} from '../types/finance'

export interface ScenarioContextValue {
  scenario: StudentScenario
  comparisonOptions: EducationOption[]
  advisorMessages: AdvisorMessage[]
  /** Set once on load when saved data was recovered or persistence is unavailable. */
  storageNotice: string | null
  /** Increments when sample data is loaded or the demo is reset so form drafts re-sync. */
  scenarioRevision: number
  setInstitutionName: (value: string) => void
  setCourseName: (value: string) => void
  setDurationYears: (value: number) => void
  setExpense: (field: ExpenseField, value: number) => void
  setStudentContribution: (value: number) => void
  setPrincipalMode: (mode: LoanPrincipalMode) => void
  setLoanPrincipal: (value: number) => void
  setAnnualInterestRate: (value: number) => void
  setTenureYears: (value: number) => void
  setMoratoriumMonths: (value: number) => void
  setMoratoriumTreatment: (treatment: MoratoriumTreatment) => void
  loadSampleScenario: () => void
  resetDemoData: () => void
  // Comparison options actions
  addComparisonOption: (option: EducationOption) => void
  updateComparisonOption: (id: string, option: Partial<EducationOption>) => void
  removeComparisonOption: (id: string) => void
  addCurrentScenarioToComparison: () => void
  // Advisor messages actions
  setAdvisorMessages: (messages: AdvisorMessage[]) => void
  addAdvisorMessage: (message: AdvisorMessage) => void
  clearAdvisorMessages: () => void
}

export const ScenarioContext = createContext<ScenarioContextValue | null>(null)

export function useScenario(): ScenarioContextValue {
  const context = useContext(ScenarioContext)

  if (!context) {
    throw new Error('useScenario must be used within a ScenarioProvider.')
  }

  return context
}
