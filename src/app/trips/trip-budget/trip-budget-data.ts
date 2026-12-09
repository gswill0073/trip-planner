import type { Trip } from '../data/trip.models';
import { legStops } from '../data/trip-utils';
import { MAX_BUDGET_AMOUNT } from './trip-budget.constants';
import type { BudgetActivity, BudgetTargetStatus, MoneyAmount } from './trip-budget.models';

function currencyScale(currency: string): number {
  const formatter = new Intl.NumberFormat('en', { style: 'currency', currency });
  return 10 ** (formatter.resolvedOptions().maximumFractionDigits ?? 2);
}

export function moneyStep(currency: string): number {
  return 1 / currencyScale(currency);
}

export function isAllowedAmount(amount: number, currency: string): boolean {
  if (!Number.isFinite(amount) || amount < 0 || amount > MAX_BUDGET_AMOUNT) return false;
  const scale = currencyScale(currency);
  return Math.round(amount * scale) / scale === amount;
}

export function pricedActivities(trip: Trip): BudgetActivity[] {
  return trip.legs.flatMap((leg) =>
    legStops(leg).flatMap((stop) =>
      stop.activities.flatMap(({ id, name, cost, currency }) =>
        cost === null ? [] : [{ id, name, amount: cost, currency, stop: stop.place.name }],
      ),
    ),
  );
}

export function budgetTotals(prices: ReadonlyArray<MoneyAmount>): MoneyAmount[] {
  const totals = new Map<string, number>();
  for (const { amount, currency } of prices) {
    const minorUnits = Math.round(amount * currencyScale(currency));
    totals.set(currency, (totals.get(currency) ?? 0) + minorUnits);
  }
  return [...totals]
    .map(([currency, minorUnits]) => ({
      amount: minorUnits / currencyScale(currency),
      currency,
    }))
    .sort((a, b) => a.currency.localeCompare(b.currency));
}

export function budgetTargetStatus(
  target: MoneyAmount,
  totals: readonly MoneyAmount[],
): BudgetTargetStatus {
  const planned = totals.find((total) => total.currency === target.currency)?.amount ?? 0;
  const scale = currencyScale(target.currency);
  const difference = (Math.round(target.amount * scale) - Math.round(planned * scale)) / scale;
  return { ...target, planned, difference };
}
