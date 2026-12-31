import type { EducationCostBreakdown } from '../../lib/calculations/educationCost'
import type { AnnualExpenseField, ExpenseField } from '../../lib/validation'

type CategoryTotalKey =
  | 'tuitionTotal'
  | 'accommodationTotal'
  | 'foodTotal'
  | 'transportTotal'
  | 'booksAndEquipmentTotal'
  | 'otherTotal'

export interface AnnualExpenseFieldConfig {
  readonly field: AnnualExpenseField
  readonly label: string
  readonly summaryLabel: string
  readonly totalKey: CategoryTotalKey
  readonly hint: string
}

export const ANNUAL_EXPENSE_CONFIGS: readonly AnnualExpenseFieldConfig[] = [
  {
    field: 'tuitionPerYear',
    label: 'Tuition fees',
    summaryLabel: 'Tuition',
    totalKey: 'tuitionTotal',
    hint: 'Course or program tuition charged each year.',
  },
  {
    field: 'accommodationPerYear',
    label: 'Accommodation',
    summaryLabel: 'Accommodation',
    totalKey: 'accommodationTotal',
    hint: 'Hostel, rent and housing costs per year.',
  },
  {
    field: 'foodPerYear',
    label: 'Food & living',
    summaryLabel: 'Food & living',
    totalKey: 'foodTotal',
    hint: 'Meals, groceries and daily living costs per year.',
  },
  {
    field: 'transportPerYear',
    label: 'Transportation',
    summaryLabel: 'Transportation',
    totalKey: 'transportTotal',
    hint: 'Commuting and travel costs per year.',
  },
  {
    field: 'booksAndEquipmentPerYear',
    label: 'Books & equipment',
    summaryLabel: 'Books & equipment',
    totalKey: 'booksAndEquipmentTotal',
    hint: 'Textbooks, laptop, lab equipment and supplies per year.',
  },
  {
    field: 'otherPerYear',
    label: 'Other / miscellaneous',
    summaryLabel: 'Other / miscellaneous',
    totalKey: 'otherTotal',
    hint: 'Any other recurring expense you expect each year.',
  },
]

export interface OneTimeExpenseFieldConfig {
  readonly field: Extract<ExpenseField, 'oneTimeCosts'>
  readonly label: string
  readonly hint: string
}

export const ONE_TIME_EXPENSE_CONFIG: OneTimeExpenseFieldConfig = {
  field: 'oneTimeCosts',
  label: 'One-time expenses',
  hint: 'Admission fees, deposits or setup costs paid once — not multiplied by course duration.',
}

export function getCategoryTotal(
  breakdown: EducationCostBreakdown,
  config: AnnualExpenseFieldConfig,
): number {
  return breakdown[config.totalKey]
}
