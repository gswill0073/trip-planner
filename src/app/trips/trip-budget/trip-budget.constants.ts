import type { ExpenseCategory } from './trip-budget.models';

export const EXPENSE_CATEGORIES: Record<ExpenseCategory, string> = {
  transport: 'Flights and transport',
  lodging: 'Lodging',
  food: 'Food and drink',
  activity: 'Activities and tickets',
  other: 'Other',
};

export const MAX_BUDGET_AMOUNT = 1_000_000_000;
