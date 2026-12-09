import { CurrencyPipe } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CURRENCIES } from '../data/trip.constants';
import type { Trip } from '../data/trip.models';
import { TripStore } from '../data/trip-store';
import { DialogFrame } from '../dialog-frame/dialog-frame';
import {
  budgetTotals,
  budgetTargetStatus,
  isAllowedAmount,
  moneyStep,
  pricedActivities,
} from './trip-budget-data';
import { EXPENSE_CATEGORIES, MAX_BUDGET_AMOUNT } from './trip-budget.constants';
import type { BudgetView, ExpenseCategory, TripExpense } from './trip-budget.models';

@Component({
  selector: 'app-trip-budget',
  imports: [CurrencyPipe, DialogFrame, FormsModule],
  templateUrl: './trip-budget.html',
  styleUrl: './trip-budget.scss',
})
export class TripBudget {
  readonly trip = input.required<Trip>();
  private readonly store = inject(TripStore);
  private readonly injector = inject(Injector);
  private readonly content = viewChild<ElementRef<HTMLElement>>('budgetContent');

  protected readonly expenses = computed(() => this.trip().expenses ?? []);
  protected readonly activities = computed(() => pricedActivities(this.trip()));
  protected readonly totals = computed(() =>
    budgetTotals([...this.expenses(), ...this.activities()]),
  );
  protected readonly target = computed(() => {
    const target = this.trip().budgetTarget;
    return target ? budgetTargetStatus(target, this.totals()) : null;
  });
  protected readonly otherCurrencies = computed(() =>
    this.totals().some(({ currency }) => currency !== this.target()?.currency),
  );

  protected readonly view = signal<BudgetView | null>(null);
  protected readonly removing = signal<TripExpense | null>(null);
  protected readonly error = signal('');
  protected readonly name = signal('');
  protected readonly category = signal<ExpenseCategory>('other');
  protected readonly amount = signal<number | null>(null);
  protected readonly currency = signal('USD');
  protected readonly categories = Object.entries(EXPENSE_CATEGORIES);
  protected readonly categoryLabels = EXPENSE_CATEGORIES;
  protected readonly currencies = CURRENCIES;
  protected readonly moneyDisplay = (currency: string) => currency + '\u00a0';
  protected readonly maxAmount = MAX_BUDGET_AMOUNT;
  protected readonly amountStep = computed(() => moneyStep(this.currency()));
  protected readonly heading = computed(() => {
    const view = this.view();
    if (this.removing()) return 'Remove cost';
    if (view?.kind === 'target') return this.target() ? 'Edit budget target' : 'Set budget target';
    if (view?.kind === 'expense') return view.expense ? 'Edit cost' : 'Add cost';
    return 'Trip budget';
  });

  protected openExpense(expense?: TripExpense): void {
    this.name.set(expense?.name ?? '');
    this.category.set(expense?.category ?? 'other');
    this.amount.set(expense?.amount ?? null);
    this.currency.set(
      expense?.currency ?? this.target()?.currency ?? this.totals()[0]?.currency ?? 'USD',
    );
    this.open({ kind: 'expense', expense });
  }

  protected openTarget(): void {
    this.amount.set(this.target()?.amount ?? null);
    this.currency.set(this.target()?.currency ?? this.totals()[0]?.currency ?? 'USD');
    this.open({ kind: 'target' });
  }

  protected open(view: BudgetView): void {
    const alreadyOpen = this.view() !== null;
    this.removing.set(null);
    this.error.set('');
    this.view.set(view);
    if (alreadyOpen) this.focusContent();
  }

  protected close(): void {
    this.view.set(null);
    this.removing.set(null);
  }

  protected requestRemoval(expense: TripExpense): void {
    this.removing.set(expense);
    this.focusContent();
  }

  protected save(): void {
    const view = this.view();
    const amount = this.amount();
    const currency = this.currency();
    if (amount === null || !isAllowedAmount(amount, currency)) {
      this.error.set('Enter a valid amount for the selected currency.');
      return;
    }
    if (view?.kind === 'target') {
      if (
        this.store.update(this.trip().id, (trip) => ({
          ...trip,
          budgetTarget: { amount, currency },
        }))
      ) {
        this.open({ kind: 'details' });
      }
    } else if (view?.kind === 'expense') {
      this.saveExpense(view.expense, amount, currency);
    }
  }

  protected clearTarget(): void {
    if (this.store.update(this.trip().id, (trip) => ({ ...trip, budgetTarget: null }))) {
      this.open({ kind: 'details' });
    }
  }

  protected remove(): void {
    const selected = this.removing();
    if (!selected) return;
    const saved = this.store.update(this.trip().id, (trip) => ({
      ...trip,
      expenses: (trip.expenses ?? []).filter(({ id }) => id !== selected.id),
    }));
    if (saved) this.open({ kind: 'details' });
  }

  private saveExpense(existing: TripExpense | undefined, amount: number, currency: string): void {
    const name = this.name().trim();
    if (!name) {
      this.error.set('Enter a name for this cost.');
      return;
    }
    const expense: TripExpense = {
      id: existing?.id ?? crypto.randomUUID(),
      name,
      category: this.category(),
      amount,
      currency,
    };
    const saved = this.store.update(this.trip().id, (trip) => {
      const expenses = trip.expenses ?? [];
      return {
        ...trip,
        expenses: existing
          ? expenses.map((item) => (item.id === expense.id ? expense : item))
          : [...expenses, expense],
      };
    });
    if (saved) this.open({ kind: 'details' });
  }

  private focusContent(): void {
    afterNextRender(
      () => {
        const content = this.content()?.nativeElement;
        const field = content?.querySelector<HTMLElement>('[data-initial-focus]');
        (field ?? content)?.focus();
      },
      { injector: this.injector },
    );
  }
}
