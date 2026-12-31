import { useEffect, useMemo, useReducer, useState, type ReactNode } from 'react'
import {
  getBrowserStorage,
  loadAppState,
  saveAppState,
  type StorageLike,
  type StorageLoadResult,
} from '../lib/storage'
import { ScenarioContext, type ScenarioContextValue } from './scenarioContext'
import { scenarioReducer } from './scenarioReducer'

interface BootState {
  storage: StorageLike | null
  load: StorageLoadResult
}

function getStorageNotice(status: StorageLoadResult['status']): string | null {
  if (status === 'recovered') {
    return 'Saved data could not be read or was invalid, so a clean scenario was loaded.'
  }
  if (status === 'unavailable') {
    return 'Local saving is unavailable in this browser. Your changes will last only until you refresh.'
  }
  return null
}

/**
 * Owns the single shared AppState. Scenario and comparison inputs are persisted
 * to versioned LocalStorage whenever they are valid; advisor messages remain
 * session-only. Derived totals are never stored here.
 */
export function ScenarioProvider({ children }: { children: ReactNode }) {
  const [boot] = useState<BootState>(() => {
    const storage = getBrowserStorage()
    return { storage, load: loadAppState(storage) }
  })
  const [state, dispatch] = useReducer(scenarioReducer, boot.load.state)
  const [storageNotice] = useState(() => getStorageNotice(boot.load.status))
  const [scenarioRevision, setScenarioRevision] = useState(0)

  useEffect(() => {
    saveAppState(boot.storage, state)
  }, [boot.storage, state])

  const value = useMemo<ScenarioContextValue>(
    () => ({
      scenario: state.scenario,
      comparisonOptions: state.comparisonOptions,
      advisorMessages: state.advisorMessages,
      storageNotice,
      scenarioRevision,
      setInstitutionName: (value) => dispatch({ type: 'scenario/set-institution', value }),
      setCourseName: (value) => dispatch({ type: 'scenario/set-course', value }),
      setDurationYears: (value) => dispatch({ type: 'scenario/set-duration', value }),
      setExpense: (field, value) => dispatch({ type: 'scenario/set-expense', field, value }),
      setStudentContribution: (value) =>
        dispatch({ type: 'scenario/set-student-contribution', value }),
      setPrincipalMode: (mode) => dispatch({ type: 'scenario/set-principal-mode', mode }),
      setLoanPrincipal: (value) => dispatch({ type: 'scenario/set-loan-principal', value }),
      setAnnualInterestRate: (value) =>
        dispatch({ type: 'scenario/set-annual-interest-rate', value }),
      setTenureYears: (value) => dispatch({ type: 'scenario/set-tenure-years', value }),
      setMoratoriumMonths: (value) =>
        dispatch({ type: 'scenario/set-moratorium-months', value }),
      setMoratoriumTreatment: (treatment) =>
        dispatch({ type: 'scenario/set-moratorium-treatment', treatment }),
      loadSampleScenario: () => {
        dispatch({ type: 'scenario/load-sample' })
        setScenarioRevision((revision) => revision + 1)
      },
      resetDemoData: () => {
        dispatch({ type: 'app/reset' })
        setScenarioRevision((revision) => revision + 1)
      },
      // Comparison options actions
      addComparisonOption: (option) => dispatch({ type: 'comparison/add-option', option }),
      updateComparisonOption: (id, option) =>
        dispatch({ type: 'comparison/update-option', id, option }),
      removeComparisonOption: (id) => dispatch({ type: 'comparison/remove-option', id }),
      addCurrentScenarioToComparison: () =>
        dispatch({ type: 'comparison/add-current-scenario' }),
      // Advisor messages actions
      setAdvisorMessages: (messages) => dispatch({ type: 'advisor/set-messages', messages }),
      addAdvisorMessage: (message) => dispatch({ type: 'advisor/add-message', message }),
      clearAdvisorMessages: () => dispatch({ type: 'advisor/clear-messages' }),
    }),
    [state, storageNotice, scenarioRevision],
  )

  return <ScenarioContext.Provider value={value}>{children}</ScenarioContext.Provider>
}
