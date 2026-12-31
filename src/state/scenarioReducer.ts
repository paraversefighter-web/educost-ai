import { createDefaultAppState, createSampleScenario } from '../data/sampleScenario'
import { resolveLoanPrincipal } from '../lib/calculations/loan'
import type { ExpenseField } from '../lib/validation'
import type {
  AdvisorMessage,
  AppState,
  EducationOption,
  LoanPrincipalMode,
  MoratoriumTreatment,
  StudentScenario,
} from '../types/finance'

export type ScenarioAction =
  | { type: 'scenario/set-institution'; value: string }
  | { type: 'scenario/set-course'; value: string }
  | { type: 'scenario/set-duration'; value: number }
  | { type: 'scenario/set-expense'; field: ExpenseField; value: number }
  | { type: 'scenario/set-student-contribution'; value: number }
  | { type: 'scenario/set-principal-mode'; mode: LoanPrincipalMode }
  | { type: 'scenario/set-loan-principal'; value: number }
  | { type: 'scenario/set-annual-interest-rate'; value: number }
  | { type: 'scenario/set-tenure-years'; value: number }
  | { type: 'scenario/set-moratorium-months'; value: number }
  | { type: 'scenario/set-moratorium-treatment'; treatment: MoratoriumTreatment }
  | { type: 'scenario/load-sample' }
  | { type: 'app/reset' }
  // Comparison options actions
  | { type: 'comparison/add-option'; option: EducationOption }
  | { type: 'comparison/update-option'; id: string; option: Partial<EducationOption> }
  | { type: 'comparison/remove-option'; id: string }
  | { type: 'comparison/add-current-scenario' }
  // Advisor messages actions
  | { type: 'advisor/set-messages'; messages: AdvisorMessage[] }
  | { type: 'advisor/add-message'; message: AdvisorMessage }
  | { type: 'advisor/clear-messages' }

/** Applies an edit to the active scenario and marks it as user-entered data. */
function updateScenario(
  state: AppState,
  update: (scenario: StudentScenario) => StudentScenario,
): AppState {
  return {
    ...state,
    scenario: {
      ...update(state.scenario),
      dataSource: 'user-entered',
    },
  }
}

/**
 * Pure reducer for the one shared app state. Only source inputs live here;
 * derived totals are always recomputed by the calculation functions.
 * Any edit to the active scenario marks it as user-entered data.
 */
export function scenarioReducer(state: AppState, action: ScenarioAction): AppState {
  switch (action.type) {
    case 'scenario/set-institution':
      return updateScenario(state, (scenario) => ({
        ...scenario,
        institutionName: action.value,
      }))
    case 'scenario/set-course':
      return updateScenario(state, (scenario) => ({
        ...scenario,
        courseName: action.value,
      }))
    case 'scenario/set-duration':
      return updateScenario(state, (scenario) => ({
        ...scenario,
        durationYears: action.value,
      }))
    case 'scenario/set-expense':
      return updateScenario(state, (scenario) => ({
        ...scenario,
        expenses: {
          ...scenario.expenses,
          [action.field]: action.value,
        },
      }))
    case 'scenario/set-student-contribution':
      return updateScenario(state, (scenario) => ({
        ...scenario,
        studentContribution: action.value,
      }))
    case 'scenario/set-principal-mode': {
      if (action.mode === state.scenario.loan.principalMode) {
        return state
      }

      return updateScenario(state, (scenario) => ({
        ...scenario,
        loan: {
          ...scenario.loan,
          principalMode: action.mode,
          // Entering manual mode starts from the current linked requirement so
          // the override is an explicit, visible starting point. Returning to
          // linked mode discards the override and derives the amount again.
          principal:
            action.mode === 'manual'
              ? (resolveLoanPrincipal(scenario).effectivePrincipal ?? 0)
              : 0,
        },
      }))
    }
    case 'scenario/set-loan-principal':
      return updateScenario(state, (scenario) => ({
        ...scenario,
        loan: { ...scenario.loan, principal: action.value },
      }))
    case 'scenario/set-annual-interest-rate':
      return updateScenario(state, (scenario) => ({
        ...scenario,
        loan: { ...scenario.loan, annualInterestRate: action.value },
      }))
    case 'scenario/set-tenure-years':
      return updateScenario(state, (scenario) => ({
        ...scenario,
        loan: { ...scenario.loan, tenureYears: action.value },
      }))
    case 'scenario/set-moratorium-months':
      return updateScenario(state, (scenario) => ({
        ...scenario,
        loan: { ...scenario.loan, moratoriumMonths: action.value },
      }))
    case 'scenario/set-moratorium-treatment':
      return updateScenario(state, (scenario) => ({
        ...scenario,
        loan: { ...scenario.loan, moratoriumTreatment: action.treatment },
      }))
    case 'scenario/load-sample':
      return {
        ...state,
        scenario: createSampleScenario(),
      }
    case 'app/reset':
      return createDefaultAppState()
    // Comparison options actions
    case 'comparison/add-option': {
      if (state.comparisonOptions.length >= 3) {
        return state
      }
      return {
        ...state,
        comparisonOptions: [...state.comparisonOptions, action.option],
      }
    }
    case 'comparison/update-option': {
      return {
        ...state,
        comparisonOptions: state.comparisonOptions.map((opt) =>
          opt.id === action.id ? { ...opt, ...action.option } : opt,
        ),
      }
    }
    case 'comparison/remove-option': {
      return {
        ...state,
        comparisonOptions: state.comparisonOptions.filter((opt) => opt.id !== action.id),
      }
    }
    case 'comparison/add-current-scenario': {
      if (state.comparisonOptions.length >= 3) {
        return state
      }
      const newOption: EducationOption = {
        id: crypto.randomUUID(),
        institutionName: state.scenario.institutionName,
        courseName: state.scenario.courseName,
        durationYears: state.scenario.durationYears,
        expenses: { ...state.scenario.expenses },
        dataSource: state.scenario.dataSource,
      }
      return {
        ...state,
        comparisonOptions: [...state.comparisonOptions, newOption],
      }
    }
    case 'advisor/set-messages': {
      return {
        ...state,
        advisorMessages: action.messages,
      }
    }
    case 'advisor/add-message': {
      return {
        ...state,
        advisorMessages: [...state.advisorMessages, action.message],
      }
    }
    case 'advisor/clear-messages': {
      return {
        ...state,
        advisorMessages: [],
      }
    }
  }
}
