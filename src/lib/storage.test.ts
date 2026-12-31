import { describe, expect, it } from 'vitest'
import {
  createDefaultAppState,
  createSampleAppState,
  createSampleScenario,
} from '../data/sampleScenario'
import type { AppState, EducationOption } from '../types/finance'
import {
  STORAGE_KEY,
  STORAGE_VERSION,
  clearAppState,
  loadAppState,
  saveAppState,
  type StorageLike,
} from './storage'

class MemoryStorage implements StorageLike {
  private readonly data = new Map<string, string>()

  getItem(key: string): string | null {
    return this.data.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value)
  }

  removeItem(key: string): void {
    this.data.delete(key)
  }

  has(key: string): boolean {
    return this.data.has(key)
  }
}

function makeSampleWithOption(): AppState {
  const sample = createSampleAppState()
  const option: EducationOption = {
    id: 'option-1',
    institutionName: sample.scenario.institutionName,
    courseName: sample.scenario.courseName,
    durationYears: sample.scenario.durationYears,
    expenses: sample.scenario.expenses,
    dataSource: 'sample',
  }

  return {
    scenario: { ...sample.scenario, dataSource: 'user-entered' },
    comparisonOptions: [option],
    advisorMessages: [
      { id: 'message-1', role: 'user', content: 'session only question', createdAt: 1000 },
    ],
  }
}

describe('LocalStorage persistence', () => {
  it('saves and restores the scenario and comparison options under a versioned key', () => {
    const storage = new MemoryStorage()
    const state = makeSampleWithOption()

    expect(saveAppState(storage, state)).toBe(true)

    const raw = storage.getItem(STORAGE_KEY)
    expect(raw).not.toBeNull()
    expect(raw).toContain(`"version":${STORAGE_VERSION}`)
    // Advisor messages are session-only and never persisted.
    expect(raw).not.toContain('session only question')

    const loaded = loadAppState(storage)
    expect(loaded.status).toBe('loaded')
    expect(loaded.state.scenario).toEqual(state.scenario)
    expect(loaded.state.comparisonOptions).toEqual(state.comparisonOptions)
    expect(loaded.state.advisorMessages).toEqual([])
  })

  it('persists the sample marker so a reloaded sample stays labelled', () => {
    const storage = new MemoryStorage()
    const sample = createSampleAppState()

    expect(saveAppState(storage, sample)).toBe(true)

    const loaded = loadAppState(storage)
    expect(loaded.status).toBe('loaded')
    expect(loaded.state.scenario.dataSource).toBe('sample')
    expect(loaded.state.scenario).toEqual(sample.scenario)
  })

  it('returns a clean default state when nothing has been saved', () => {
    const storage = new MemoryStorage()
    const loaded = loadAppState(storage)

    expect(loaded.status).toBe('empty')
    expect(loaded.state).toEqual(createDefaultAppState())
  })

  it('handles unavailable storage without throwing', () => {
    const loaded = loadAppState(null)
    expect(loaded.status).toBe('unavailable')
    expect(loaded.state).toEqual(createDefaultAppState())
    expect(saveAppState(null, createDefaultAppState())).toBe(false)
    expect(clearAppState(null)).toBe(false)
  })

  it('handles a storage implementation that throws', () => {
    const blocked: StorageLike = {
      getItem() {
        throw new Error('Storage blocked')
      },
      setItem() {
        throw new Error('Storage blocked')
      },
      removeItem() {
        throw new Error('Storage blocked')
      },
    }

    expect(loadAppState(blocked)).toEqual({
      state: createDefaultAppState(),
      status: 'unavailable',
    })
    expect(saveAppState(blocked, createSampleAppState())).toBe(false)
    expect(clearAppState(blocked)).toBe(false)
  })

  it('recovers from unparseable JSON', () => {
    const storage = new MemoryStorage()
    storage.setItem(STORAGE_KEY, '{"version": 1, "scenario": ')

    const loaded = loadAppState(storage)

    expect(loaded.status).toBe('recovered')
    expect(loaded.state).toEqual(createDefaultAppState())
  })

  it.each([
    ['wrong version', { version: 2, scenario: createSampleScenario(), comparisonOptions: [] }],
    ['missing scenario', { version: 1, comparisonOptions: [] }],
    ['missing comparison options', { version: 1, scenario: createSampleScenario() }],
    [
      'zero course duration',
      {
        version: 1,
        scenario: { ...createSampleScenario(), durationYears: 0 },
        comparisonOptions: [],
      },
    ],
    [
      'negative expense',
      {
        version: 1,
        scenario: {
          ...createSampleScenario(),
          expenses: { ...createSampleScenario().expenses, tuitionPerYear: -500 },
        },
        comparisonOptions: [],
      },
    ],
    [
      'invalid loan interest rate',
      {
        version: 1,
        scenario: {
          ...createSampleScenario(),
          loan: { ...createSampleScenario().loan, annualInterestRate: 45 },
        },
        comparisonOptions: [],
      },
    ],
    [
      'string amount instead of number',
      {
        version: 1,
        scenario: {
          ...createSampleScenario(),
          expenses: {
            ...createSampleScenario().expenses,
            foodPerYear: '60000',
          },
        },
        comparisonOptions: [],
      },
    ],
    [
      'more than three comparison options',
      {
        version: 1,
        scenario: createSampleScenario(),
        comparisonOptions: [1, 2, 3, 4].map((index) => ({
          id: `option-${index}`,
          institutionName: 'Test',
          courseName: 'Course',
          durationYears: 2,
          expenses: createSampleScenario().expenses,
          dataSource: 'user-entered',
        })),
      },
    ],
  ])('rejects invalid stored data: %s', (_label, payload) => {
    const storage = new MemoryStorage()
    storage.setItem(STORAGE_KEY, JSON.stringify(payload))

    const loaded = loadAppState(storage)

    expect(loaded.status).toBe('recovered')
    expect(loaded.state).toEqual(createDefaultAppState())
  })

  it('keeps the last valid saved snapshot when the live scenario is invalid', () => {
    const storage = new MemoryStorage()
    const valid = createSampleAppState()
    expect(saveAppState(storage, valid)).toBe(true)

    const invalid: AppState = {
      ...valid,
      scenario: {
        ...valid.scenario,
        expenses: { ...valid.scenario.expenses, tuitionPerYear: -1 },
      },
    }

    expect(saveAppState(storage, invalid)).toBe(false)

    const loaded = loadAppState(storage)
    expect(loaded.status).toBe('loaded')
    expect(loaded.state.scenario).toEqual(valid.scenario)
  })

  it('restores defaults after reset is saved', () => {
    const storage = new MemoryStorage()
    expect(saveAppState(storage, createSampleAppState())).toBe(true)

    const resetState = createDefaultAppState()
    expect(saveAppState(storage, resetState)).toBe(true)

    const loaded = loadAppState(storage)
    expect(loaded.status).toBe('loaded')
    expect(loaded.state.scenario).toEqual(resetState.scenario)
    expect(loaded.state.comparisonOptions).toEqual([])
    expect(loaded.state.advisorMessages).toEqual([])
  })

  it('clears the persisted snapshot', () => {
    const storage = new MemoryStorage()
    saveAppState(storage, createSampleAppState())

    expect(clearAppState(storage)).toBe(true)
    expect(storage.has(STORAGE_KEY)).toBe(false)
    expect(loadAppState(storage).status).toBe('empty')
  })

  it('persists and restores a manual principal override with its mode', () => {
    const storage = new MemoryStorage()
    const sample = createSampleAppState()
    const manualState: AppState = {
      ...sample,
      scenario: {
        ...sample.scenario,
        dataSource: 'user-entered',
        loan: { ...sample.scenario.loan, principalMode: 'manual', principal: 900_000 },
      },
    }

    expect(saveAppState(storage, manualState)).toBe(true)
    expect(storage.getItem(STORAGE_KEY)).toContain('"principalMode":"manual"')

    const loaded = loadAppState(storage)
    expect(loaded.status).toBe('loaded')
    expect(loaded.state.scenario.loan.principalMode).toBe('manual')
    expect(loaded.state.scenario.loan.principal).toBe(900_000)
    expect(loaded.state.scenario).toEqual(manualState.scenario)
  })

  it('persists moratorium settings alongside the linked principal mode', () => {
    const storage = new MemoryStorage()
    const sample = createSampleAppState()
    const moratoriumState: AppState = {
      ...sample,
      scenario: {
        ...sample.scenario,
        dataSource: 'user-entered',
        loan: {
          ...sample.scenario.loan,
          principalMode: 'linked',
          principal: 0,
          moratoriumMonths: 6,
          moratoriumTreatment: 'simple-interest-estimate',
        },
      },
    }

    expect(saveAppState(storage, moratoriumState)).toBe(true)

    const loaded = loadAppState(storage)
    expect(loaded.status).toBe('loaded')
    expect(loaded.state.scenario.loan).toEqual(moratoriumState.scenario.loan)
  })

  it('rejects stored manual snapshots with invalid principal or principal mode', () => {
    const sample = createSampleScenario()
    const base = {
      version: STORAGE_VERSION,
      comparisonOptions: [],
    }

    const invalidPayloads: Array<[string, unknown]> = [
      [
        'negative manual principal',
        {
          ...base,
          scenario: {
            ...sample,
            loan: { ...sample.loan, principalMode: 'manual', principal: -1 },
          },
        },
      ],
      [
        'unknown principal mode',
        {
          ...base,
          scenario: {
            ...sample,
            loan: { ...sample.loan, principalMode: 'auto', principal: 0 },
          },
        },
      ],
      [
        'non-numeric manual principal',
        {
          ...base,
          scenario: {
            ...sample,
            loan: { ...sample.loan, principalMode: 'manual', principal: '900000' },
          },
        },
      ],
    ]

    for (const [_label, payload] of invalidPayloads) {
      const storage = new MemoryStorage()
      storage.setItem(STORAGE_KEY, JSON.stringify(payload))

      const loaded = loadAppState(storage)
      expect(loaded.status).toBe('recovered')
      expect(loaded.state).toEqual(createDefaultAppState())
    }
  })

  describe('legacy Phase 1 snapshots without principalMode', () => {
    function makeLegacyPayload(loanOverrides: Record<string, unknown>) {
      const sample = createSampleScenario()
      return {
        version: STORAGE_VERSION,
        scenario: {
          ...sample,
          loan: {
            annualInterestRate: sample.loan.annualInterestRate,
            tenureYears: sample.loan.tenureYears,
            moratoriumMonths: sample.loan.moratoriumMonths,
            moratoriumTreatment: sample.loan.moratoriumTreatment,
            ...loanOverrides,
          },
        },
        comparisonOptions: [],
      }
    }

    it('upgrades a legacy snapshot with zero principal to linked mode', () => {
      const storage = new MemoryStorage()
      storage.setItem(STORAGE_KEY, JSON.stringify(makeLegacyPayload({ principal: 0 })))

      const loaded = loadAppState(storage)

      expect(loaded.status).toBe('loaded')
      expect(loaded.state.scenario.loan.principalMode).toBe('linked')
      expect(loaded.state.scenario.loan.principal).toBe(0)
      expect(loaded.state.scenario.studentContribution).toBe(300_000)
      expect(loaded.state.scenario.loan.annualInterestRate).toBe(9.5)
    })

    it('upgrades a legacy snapshot with a positive principal to an explicit manual override', () => {
      const storage = new MemoryStorage()
      storage.setItem(STORAGE_KEY, JSON.stringify(makeLegacyPayload({ principal: 750_000 })))

      const loaded = loadAppState(storage)

      expect(loaded.status).toBe('loaded')
      expect(loaded.state.scenario.loan.principalMode).toBe('manual')
      expect(loaded.state.scenario.loan.principal).toBe(750_000)
    })

    it('defaults a missing legacy principal to zero linked mode', () => {
      const storage = new MemoryStorage()
      storage.setItem(STORAGE_KEY, JSON.stringify(makeLegacyPayload({})))

      const loaded = loadAppState(storage)

      expect(loaded.status).toBe('loaded')
      expect(loaded.state.scenario.loan.principalMode).toBe('linked')
      expect(loaded.state.scenario.loan.principal).toBe(0)
    })

    it('still rejects legacy snapshots with an invalid principal', () => {
      for (const principal of [-1, '750000', null]) {
        const storage = new MemoryStorage()
        storage.setItem(STORAGE_KEY, JSON.stringify(makeLegacyPayload({ principal })))

        const loaded = loadAppState(storage)
        expect(loaded.status).toBe('recovered')
        expect(loaded.state).toEqual(createDefaultAppState())
      }
    })
  })
})
