export interface MoneyAmount {
  amount: number;
  currency: string;
}

export type ExpenseCategory = 'transport' | 'lodging' | 'food' | 'activity' | 'other';

export interface TripExpense extends MoneyAmount {
  id: string;
  name: string;
  category: ExpenseCategory;
}

export interface BudgetActivity extends MoneyAmount {
  id: string;
  name: string;
  stop: string;
}

export interface BudgetTargetStatus extends MoneyAmount {
  planned: number;
  difference: number;
}

export type BudgetView =
  { kind: 'details' } | { kind: 'expense'; expense?: TripExpense } | { kind: 'target' };
