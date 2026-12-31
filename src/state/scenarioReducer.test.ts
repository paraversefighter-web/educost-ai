import { describe, expect, it } from 'vitest'
import {
  createDefaultAppState,
  createSampleAppState,
  createSampleScenario,
} from '../data/sampleScenario'
import { calculateEducationCost } from '../lib/calculations/educationCost'
import type { AppState, EducationOption } from '../types/finance'
import { scenarioReducer } from './scenarioReducer'

const sampleOption: EducationOption = {
  id: 'option-1',
  institutionName: 'Another Institute',
  courseName: 'BSc Economics',
  durationYears: 3,
  expenses: createDefaultAppState().scenario.expenses,
  dataSource: 'user-entered',
}

describe('scenarioReducer', () => {
  it('resets the scenario, comparison options and advisor messages to defaults', () => {
    const dirtyState: AppState = {
      scenario: createSampleScenario(),
      comparisonOptions: [sampleOption],
      advisorMessages: [
        { id: 'message-1', role: 'assistant', content: 'An earlier answer', createdAt: 1 },
      ],
    }

    const resetState = scenarioReducer(dirtyState, { type: 'app/reset' })

    expect(resetState).toEqual(createDefaultAppState())
    expect(resetState.scenario.dataSource).toBe('user-entered')
    expect(resetState.comparisonOptions).toEqual([])
    expect(resetState.advisorMessages).toEqual([])
  })

  it('updates an expense without mutating state and marks edited sample data as user-entered', () => {
    const state = createSampleAppState()

    const next = scenarioReducer(state, {
      type: 'scenario/set-expense',
      field: 'tuitionPerYear',
      value: 300000,
    })

    expect(next.scenario.expenses.tuitionPerYear).toBe(300000)
    expect(next.scenario.expenses.foodPerYear).toBe(state.scenario.expenses.foodPerYear)
    expect(next.scenario.dataSource).toBe('user-entered')
    expect(next.scenario.studentContribution).toBe(state.scenario.studentContribution)

    // Original state is untouched.
    expect(state.scenario.dataSource).toBe('sample')
    expect(state.scenario.expenses.tuitionPerYear).toBe(250000)

    // Derived total reflects the change through the shared engine.
    const annualRecurring = 300000 + 120000 + 60000 + 24000 + 15000 + 20000
    expect(
      calculateEducationCost(next.scenario.durationYears, next.scenario.expenses)
        .totalEducationCost,
    ).toBe(annualRecurring * 4 + 50000)
  })

  it('updates institution, course and duration in the shared scenario', () => {
    const initial = createDefaultAppState()

    let next = scenarioReducer(initial, {
      type: 'scenario/set-institution',
      value: 'Test University',
    })
    next = scenarioReducer(next, { type: 'scenario/set-course', value: 'BSc Economics' })
    next = scenarioReducer(next, { type: 'scenario/set-duration', value: 3 })

    expect(next.scenario.institutionName).toBe('Test University')
    expect(next.scenario.courseName).toBe('BSc Economics')
    expect(next.scenario.durationYears).toBe(3)
    expect(next.scenario.dataSource).toBe('user-entered')
    expect(initial.scenario.institutionName).toBe('')
  })

  it('loads the sample scenario and leaves comparison options untouched', () => {
    const state: AppState = { ...createDefaultAppState(), comparisonOptions: [sampleOption] }

    const next = scenarioReducer(state, { type: 'scenario/load-sample' })

    expect(next.scenario).toEqual(createSampleScenario())
    expect(next.scenario.dataSource).toBe('sample')
    expect(next.comparisonOptions).toEqual([sampleOption])
  })

  it('updates student contribution and loan terms without mutating the original state', () => {
    const state = createSampleAppState()

    let next = scenarioReducer(state, {
      type: 'scenario/set-student-contribution',
      value: 450_000,
    })
    next = scenarioReducer(next, { type: 'scenario/set-annual-interest-rate', value: 8.5 })
    next = scenarioReducer(next, { type: 'scenario/set-tenure-years', value: 7 })
    next = scenarioReducer(next, { type: 'scenario/set-moratorium-months', value: 6 })
    next = scenarioReducer(next, {
      type: 'scenario/set-moratorium-treatment',
      treatment: 'simple-interest-estimate',
    })

    expect(next.scenario.studentContribution).toBe(450_000)
    expect(next.scenario.loan.annualInterestRate).toBe(8.5)
    expect(next.scenario.loan.tenureYears).toBe(7)
    expect(next.scenario.loan.moratoriumMonths).toBe(6)
    expect(next.scenario.loan.moratoriumTreatment).toBe('simple-interest-estimate')
    expect(next.scenario.dataSource).toBe('user-entered')

    // The original sample state is untouched.
    expect(state.scenario.dataSource).toBe('sample')
    expect(state.scenario.studentContribution).toBe(300_000)
    expect(state.scenario.loan.annualInterestRate).toBe(9.5)
    expect(state.scenario.loan.tenureYears).toBe(10)
    expect(state.scenario.loan.moratoriumMonths).toBe(0)
    expect(state.scenario.loan.moratoriumTreatment).toBe('none')
  })

  it('seeds manual mode from the current linked requirement and discards it when returning to linked', () => {
    const sampleState = createSampleAppState()

    const manual = scenarioReducer(sampleState, {
      type: 'scenario/set-principal-mode',
      mode: 'manual',
    })

    expect(manual.scenario.loan.principalMode).toBe('manual')
    expect(manual.scenario.loan.principal).toBe(1_706_000)
    expect(manual.scenario.dataSource).toBe('user-entered')
    expect(sampleState.scenario.loan.principalMode).toBe('linked')
    expect(sampleState.scenario.loan.principal).toBe(0)

    const edited = scenarioReducer(manual, {
      type: 'scenario/set-loan-principal',
      value: 900_000,
    })
    expect(edited.scenario.loan.principal).toBe(900_000)

    // Once manual, cost edits must never silently overwrite the override.
    const costChanged = scenarioReducer(edited, {
      type: 'scenario/set-expense',
      field: 'tuitionPerYear',
      value: 300_000,
    })
    expect(costChanged.scenario.loan.principalMode).toBe('manual')
    expect(costChanged.scenario.loan.principal).toBe(900_000)

    const linkedAgain = scenarioReducer(costChanged, {
      type: 'scenario/set-principal-mode',
      mode: 'linked',
    })
    expect(linkedAgain.scenario.loan.principalMode).toBe('linked')
    expect(linkedAgain.scenario.loan.principal).toBe(0)
  })

  it('seeds manual mode from the updated requirement after cost or contribution changes', () => {
    const state = createSampleAppState()
    const changed = scenarioReducer(state, {
      type: 'scenario/set-student-contribution',
      value: 450_000,
    })

    const manual = scenarioReducer(changed, {
      type: 'scenario/set-principal-mode',
      mode: 'manual',
    })

    // 20,06,000 − 4,50,000 = 15,56,000.
    expect(manual.scenario.loan.principal).toBe(1_556_000)
  })

  it('seeds manual mode with zero when no linked requirement can be resolved', () => {
    const initial = createDefaultAppState() // zero cost, zero contribution → requirement 0
    const manual = scenarioReducer(initial, {
      type: 'scenario/set-principal-mode',
      mode: 'manual',
    })
    expect(manual.scenario.loan.principalMode).toBe('manual')
    expect(manual.scenario.loan.principal).toBe(0)

    const invalidCostState: AppState = {
      ...initial,
      scenario: { ...initial.scenario, durationYears: 0 },
    }
    const manualFromInvalid = scenarioReducer(invalidCostState, {
      type: 'scenario/set-principal-mode',
      mode: 'manual',
    })
    expect(manualFromInvalid.scenario.loan.principalMode).toBe('manual')
    expect(manualFromInvalid.scenario.loan.principal).toBe(0)
  })

  it('returns the same state when selecting the active principal mode', () => {
    const sampleState = createSampleAppState()

    expect(
      scenarioReducer(sampleState, { type: 'scenario/set-principal-mode', mode: 'linked' }),
    ).toBe(sampleState)

    const manual = scenarioReducer(sampleState, {
      type: 'scenario/set-principal-mode',
      mode: 'manual',
    })
    expect(
      scenarioReducer(manual, { type: 'scenario/set-principal-mode', mode: 'manual' }),
    ).toBe(manual)
  })

  it('restores linked principal mode on reset and sample load', () => {
    const sampleState = createSampleAppState()
    const manual = scenarioReducer(sampleState, {
      type: 'scenario/set-principal-mode',
      mode: 'manual',
    })
    const edited = scenarioReducer(manual, {
      type: 'scenario/set-loan-principal',
      value: 500_000,
    })

    expect(scenarioReducer(edited, { type: 'scenario/load-sample' }).scenario).toEqual(
      createSampleScenario(),
    )
    expect(scenarioReducer(edited, { type: 'app/reset' }).scenario.loan).toEqual(
      createDefaultAppState().scenario.loan,
    )
  })
})
