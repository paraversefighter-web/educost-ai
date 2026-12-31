import type { AppState, ExpenseInputs, StudentScenario } from '../types/finance'

export const SAMPLE_DATA_LABEL =
  'Sample data — illustrative figures, not verified university or lender data.'

function createZeroExpenses(): ExpenseInputs {
  return {
    tuitionPerYear: 0,
    accommodationPerYear: 0,
    foodPerYear: 0,
    transportPerYear: 0,
    booksAndEquipmentPerYear: 0,
    otherPerYear: 0,
    oneTimeCosts: 0,
  }
}

/** Clean default used on first load, after a reset, or when saved data is invalid. */
export function createDefaultScenario(): StudentScenario {
  return {
    institutionName: '',
    courseName: '',
    durationYears: 1,
    expenses: createZeroExpenses(),
    studentContribution: 0,
    expectedMonthlyIncome: null,
    loan: {
      principal: 0,
      principalMode: 'linked',
      annualInterestRate: 9,
      tenureYears: 5,
      moratoriumMonths: 0,
      moratoriumTreatment: 'none',
    },
    dataSource: 'user-entered',
  }
}

/**
 * One illustrative sample scenario. Figures are round, plausible placeholders
 * for an Indian four-year course — clearly marked as sample and never verified.
 */
export function createSampleScenario(): StudentScenario {
  return {
    institutionName: 'Sample Institute of Technology (illustrative)',
    courseName: 'B.Tech Computer Science (sample)',
    durationYears: 4,
    expenses: {
      tuitionPerYear: 250000,
      accommodationPerYear: 120000,
      foodPerYear: 60000,
      transportPerYear: 24000,
      booksAndEquipmentPerYear: 15000,
      otherPerYear: 20000,
      oneTimeCosts: 50000,
    },
    studentContribution: 300000,
    expectedMonthlyIncome: null,
    loan: {
      principal: 0,
      principalMode: 'linked',
      annualInterestRate: 9.5,
      tenureYears: 10,
      moratoriumMonths: 0,
      moratoriumTreatment: 'none',
    },
    dataSource: 'sample',
  }
}

export function createDefaultAppState(): AppState {
  return {
    scenario: createDefaultScenario(),
    comparisonOptions: [],
    advisorMessages: [],
  }
}

export function createSampleAppState(): AppState {
  return {
    scenario: createSampleScenario(),
    comparisonOptions: [],
    advisorMessages: [],
  }
}

function isSameExpenses(a: ExpenseInputs, b: ExpenseInputs): boolean {
  return (
    a.tuitionPerYear === b.tuitionPerYear &&
    a.accommodationPerYear === b.accommodationPerYear &&
    a.foodPerYear === b.foodPerYear &&
    a.transportPerYear === b.transportPerYear &&
    a.booksAndEquipmentPerYear === b.booksAndEquipmentPerYear &&
    a.otherPerYear === b.otherPerYear &&
    a.oneTimeCosts === b.oneTimeCosts
  )
}

/** Value comparison used to decide whether destructive actions need confirmation. */
export function isSameScenario(a: StudentScenario, b: StudentScenario): boolean {
  return (
    a.institutionName === b.institutionName &&
    a.courseName === b.courseName &&
    a.durationYears === b.durationYears &&
    isSameExpenses(a.expenses, b.expenses) &&
    a.studentContribution === b.studentContribution &&
    (a.expectedMonthlyIncome ?? null) === (b.expectedMonthlyIncome ?? null) &&
    a.loan.principal === b.loan.principal &&
    a.loan.principalMode === b.loan.principalMode &&
    a.loan.annualInterestRate === b.loan.annualInterestRate &&
    a.loan.tenureYears === b.loan.tenureYears &&
    a.loan.moratoriumMonths === b.loan.moratoriumMonths &&
    a.loan.moratoriumTreatment === b.loan.moratoriumTreatment &&
    a.dataSource === b.dataSource
  )
}
