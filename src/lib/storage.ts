import { createDefaultAppState } from '../data/sampleScenario'
import type { AppState, EducationOption, StudentScenario } from '../types/finance'
import {
  MAX_COMPARISON_OPTIONS,
  isValidEducationOption,
  isValidStudentScenario,
} from './validation'

export const STORAGE_KEY = 'educost-ai:scenario:v1'
export const STORAGE_VERSION = 1

/** Minimal subset of the Web Storage API so persistence is testable without a browser. */
export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** Only scenario inputs and comparison inputs are persisted — never chat messages or secrets. */
export interface PersistedAppStateV1 {
  version: typeof STORAGE_VERSION
  scenario: StudentScenario
  comparisonOptions: EducationOption[]
}

export type StorageLoadStatus = 'loaded' | 'empty' | 'recovered' | 'unavailable'

export interface StorageLoadResult {
  state: AppState
  status: StorageLoadStatus
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Phase 1 snapshots stored a fixed `principal: 0` and had no `principalMode`.
 * They are upgraded in memory before validation so a saved Phase 1 scenario
 * survives the Phase 2 data-model extension without a storage version bump.
 * Anything else with a malformed shape is left untouched and rejected.
 */
function upgradeLegacySnapshot(value: unknown): unknown {
  if (!isRecord(value) || value.version !== STORAGE_VERSION || !isRecord(value.scenario)) {
    return value
  }

  const loan = value.scenario.loan
  if (!isRecord(loan) || loan.principalMode !== undefined) {
    return value
  }

  const legacyPrincipal = loan.principal
  const hasUsablePrincipal =
    legacyPrincipal === undefined ||
    (typeof legacyPrincipal === 'number' && Number.isFinite(legacyPrincipal) && legacyPrincipal >= 0)
  if (!hasUsablePrincipal) {
    return value
  }

  const principal = legacyPrincipal ?? 0
  const upgraded: Record<string, unknown> = {
    ...value,
    scenario: {
      ...value.scenario,
      loan: {
        ...loan,
        principal,
        principalMode: principal > 0 ? 'manual' : 'linked',
      },
    },
  }

  // Phase 3: add comparisonOptions if missing (legacy snapshots from Phase 1/2)
  if (upgraded.comparisonOptions === undefined) {
    upgraded.comparisonOptions = []
  }

  return upgraded
}

function isPersistedAppStateV1(value: unknown): value is PersistedAppStateV1 {
  if (!isRecord(value)) {
    return false
  }

  if (value.version !== STORAGE_VERSION || !isValidStudentScenario(value.scenario)) {
    return false
  }

  const options = value.comparisonOptions
  return (
    Array.isArray(options) &&
    options.length <= MAX_COMPARISON_OPTIONS &&
    options.every((option) => isValidEducationOption(option))
  )
}

function cloneExpenses(expenses: StudentScenario['expenses']): StudentScenario['expenses'] {
  return {
    tuitionPerYear: expenses.tuitionPerYear,
    accommodationPerYear: expenses.accommodationPerYear,
    foodPerYear: expenses.foodPerYear,
    transportPerYear: expenses.transportPerYear,
    booksAndEquipmentPerYear: expenses.booksAndEquipmentPerYear,
    otherPerYear: expenses.otherPerYear,
    oneTimeCosts: expenses.oneTimeCosts,
  }
}

function cloneScenario(scenario: StudentScenario): StudentScenario {
  return {
    institutionName: scenario.institutionName,
    courseName: scenario.courseName,
    durationYears: scenario.durationYears,
    expenses: cloneExpenses(scenario.expenses),
    studentContribution: scenario.studentContribution,
    expectedMonthlyIncome: scenario.expectedMonthlyIncome ?? null,
    loan: {
      principal: scenario.loan.principal,
      principalMode: scenario.loan.principalMode,
      annualInterestRate: scenario.loan.annualInterestRate,
      tenureYears: scenario.loan.tenureYears,
      moratoriumMonths: scenario.loan.moratoriumMonths,
      moratoriumTreatment: scenario.loan.moratoriumTreatment,
    },
    dataSource: scenario.dataSource,
  }
}

function cloneOption(option: EducationOption): EducationOption {
  return {
    id: option.id,
    institutionName: option.institutionName,
    courseName: option.courseName,
    durationYears: option.durationYears,
    expenses: cloneExpenses(option.expenses),
    dataSource: option.dataSource,
  }
}

export function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined') {
      return null
    }
    return window.localStorage
  } catch {
    return null
  }
}

/**
 * Reads the versioned LocalStorage snapshot safely. Any missing, unreadable,
 * unparseable or invalid snapshot falls back to a clean default scenario, and
 * advisor messages always start empty for the new session.
 */
export function loadAppState(storage: StorageLike | null): StorageLoadResult {
  if (!storage) {
    return { state: createDefaultAppState(), status: 'unavailable' }
  }

  let raw: string | null
  try {
    raw = storage.getItem(STORAGE_KEY)
  } catch {
    return { state: createDefaultAppState(), status: 'unavailable' }
  }

  if (raw === null) {
    return { state: createDefaultAppState(), status: 'empty' }
  }

  try {
    const parsed: unknown = upgradeLegacySnapshot(JSON.parse(raw))
    if (!isPersistedAppStateV1(parsed)) {
      return { state: createDefaultAppState(), status: 'recovered' }
    }

    return {
      state: {
        scenario: cloneScenario(parsed.scenario),
        comparisonOptions: parsed.comparisonOptions.map(cloneOption),
        advisorMessages: [],
      },
      status: 'loaded',
    }
  } catch {
    return { state: createDefaultAppState(), status: 'recovered' }
  }
}

/**
 * Persists only valid snapshots. While a user is mid-edit with an invalid
 * value (for example a negative amount), the last valid snapshot is kept.
 */
export function saveAppState(storage: StorageLike | null, state: AppState): boolean {
  if (!storage) {
    return false
  }

  const hasValidOptions =
    state.comparisonOptions.length <= MAX_COMPARISON_OPTIONS &&
    state.comparisonOptions.every((option) => isValidEducationOption(option))

  if (!isValidStudentScenario(state.scenario) || !hasValidOptions) {
    return false
  }

  const payload: PersistedAppStateV1 = {
    version: STORAGE_VERSION,
    scenario: cloneScenario(state.scenario),
    comparisonOptions: state.comparisonOptions.map(cloneOption),
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload))
    return true
  } catch {
    return false
  }
}

export function clearAppState(storage: StorageLike | null): boolean {
  if (!storage) {
    return false
  }

  try {
    storage.removeItem(STORAGE_KEY)
    return true
  } catch {
    return false
  }
}
