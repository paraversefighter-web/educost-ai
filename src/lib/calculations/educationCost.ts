import type { ExpenseInputs } from '../../types/finance'
import {
  hasEducationCostErrors,
  validateEducationCostInputs,
  type EducationCostValidationErrors,
} from '../validation'

export interface EducationCostBreakdown {
  /** Sum of all annual recurring expense categories for one year. */
  annualRecurringCost: number
  /** Tuition per year multiplied by course duration. */
  tuitionTotal: number
  accommodationTotal: number
  foodTotal: number
  transportTotal: number
  booksAndEquipmentTotal: number
  otherTotal: number
  /** Annual recurring cost multiplied by course duration. */
  recurringTotal: number
  /** One-time costs added once, never multiplied by duration. */
  oneTimeCosts: number
  /** Total education cost = recurringTotal + oneTimeCosts. */
  totalEducationCost: number
}

function sumAnnualRecurringCost(expenses: ExpenseInputs): number {
  return (
    expenses.tuitionPerYear +
    expenses.accommodationPerYear +
    expenses.foodPerYear +
    expenses.transportPerYear +
    expenses.booksAndEquipmentPerYear +
    expenses.otherPerYear
  )
}

/**
 * Pure education cost engine shared by every module.
 *
 * Total Education Cost = (Annual Recurring Expenses × Course Duration)
 *                        + One-Time Expenses
 *
 * Invalid inputs (negative/non-finite amounts or non-positive/non-finite
 * duration) throw a RangeError. Callers that render UI should validate with
 * `validateEducationCostInputs` first so they can show messages instead.
 */
export function calculateEducationCost(
  durationYears: number,
  expenses: ExpenseInputs,
): EducationCostBreakdown {
  const errors: EducationCostValidationErrors = validateEducationCostInputs(
    durationYears,
    expenses,
  )

  if (hasEducationCostErrors(errors)) {
    throw new RangeError('Education cost inputs are invalid.')
  }

  const annualRecurringCost = sumAnnualRecurringCost(expenses)
  const recurringTotal = annualRecurringCost * durationYears
  const oneTimeCosts = expenses.oneTimeCosts
  const totalEducationCost = recurringTotal + oneTimeCosts

  const breakdown: EducationCostBreakdown = {
    annualRecurringCost,
    tuitionTotal: expenses.tuitionPerYear * durationYears,
    accommodationTotal: expenses.accommodationPerYear * durationYears,
    foodTotal: expenses.foodPerYear * durationYears,
    transportTotal: expenses.transportPerYear * durationYears,
    booksAndEquipmentTotal: expenses.booksAndEquipmentPerYear * durationYears,
    otherTotal: expenses.otherPerYear * durationYears,
    recurringTotal,
    oneTimeCosts,
    totalEducationCost,
  }

  if (
    !Number.isFinite(annualRecurringCost) ||
    !Number.isFinite(recurringTotal) ||
    !Number.isFinite(totalEducationCost)
  ) {
    throw new RangeError('Education cost result is not a finite number.')
  }

  return breakdown
}
