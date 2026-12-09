import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import type { Coordinates } from '../data/trip.models';
import { PlaceSearch, type PlaceSuggestion } from './place-search';

interface SearchRequest {
  query: string;
  nearby: Coordinates | null;
}

@Component({
  selector: 'app-place-autocomplete',
  templateUrl: './place-autocomplete.html',
  styleUrl: './place-autocomplete.scss',
  host: { '(focusout)': 'onFocusOut($event)' },
})
export class PlaceAutocomplete {
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly placeholder = input.required<string>();
  readonly value = input.required<string>();
  readonly required = input(false);
  readonly autofocus = input(false);
  readonly nearby = input<Coordinates | null>(null);
  readonly savedPlaces = input<PlaceSuggestion[]>([]);
  readonly valueChanged = output<string>();
  readonly placeSelected = output<PlaceSuggestion>();

  private readonly service = inject(PlaceSearch);
  private readonly query = signal('');
  private readonly open = signal(false);
  private readonly request = computed<SearchRequest | null>(() => {
    const query = this.query();
    return this.open() && query.length >= 3 ? { query, nearby: this.nearby() } : null;
  });
  private readonly response = signal<{
    request: SearchRequest;
    results: PlaceSuggestion[];
    failed?: boolean;
  } | null>(null);

  protected readonly activeIndex = signal(-1);
  protected readonly listId = computed(() => this.fieldId() + '-suggestions');
  protected readonly results = computed(() => {
    const response = this.response();
    if (!response || response.request !== this.request()) return [];
    if (response.results.length) return response.results;

    const query = response.request.query.toLowerCase();
    return this.savedPlaces()
      .filter((place) => place.name.toLowerCase().includes(query))
      .slice(0, 5);
  });
  protected readonly showAttribution = computed(
    () => this.response()?.request === this.request() && !!this.response()?.results.length,
  );
  protected readonly searchFailed = computed(
    () => this.response()?.request === this.request() && this.response()?.failed === true,
  );
  protected readonly status = computed(() => {
    const request = this.request();
    if (!request) return '';
    const response = this.response();
    if (response?.request !== request) return 'Searching places…';

    const count = this.results().length;
    if (count) {
      if (response.failed) return 'Online search is unavailable. Showing local suggestions.';
      return count === 1 ? '1 suggestion available.' : `${count} suggestions available.`;
    }
    return response.failed
      ? 'Place search is unavailable. You can still use what you typed.'
      : 'No matches. Add a city to your search or use what you typed.';
  });

  constructor() {
    effect((onCleanup) => {
      const request = this.request();
      if (!request) return;

      const controller = new AbortController();
      const timer = setTimeout(async () => {
        try {
          const results = await this.service.search(
            request.query,
            request.nearby,
            controller.signal,
          );
          if (!controller.signal.aborted) this.response.set({ request, results });
        } catch {
          if (!controller.signal.aborted) this.response.set({ request, results: [], failed: true });
        }
      }, 550);
      onCleanup(() => {
        clearTimeout(timer);
        controller.abort();
      });
    });
  }

  protected onInput(value: string): void {
    this.valueChanged.emit(value);
    this.query.set(value.trim().replace(/\s+/g, ' '));
    this.activeIndex.set(-1);
    this.open.set(true);
  }

  protected onFocus(): void {
    if (this.query()) this.open.set(true);
  }

  protected onFocusOut(event: FocusEvent): void {
    const host = event.currentTarget as HTMLElement;
    if (!host.contains(event.relatedTarget as Node | null)) this.close();
  }

  private close(): void {
    this.open.set(false);
    this.activeIndex.set(-1);
  }

  protected select(place: PlaceSuggestion): void {
    this.placeSelected.emit(place);
    this.query.set('');
    this.close();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.isComposing) return;
    const results = this.results();
    const active = this.activeIndex();

    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        if (!results.length) {
          this.onFocus();
          return;
        }
        event.preventDefault();
        const last = results.length - 1;
        const next =
          event.key === 'ArrowDown'
            ? active >= last
              ? 0
              : active + 1
            : active <= 0
              ? last
              : active - 1;
        this.activeIndex.set(next);
        const input = event.currentTarget as HTMLInputElement;
        input.ownerDocument
          .getElementById(this.listId() + '-' + next)
          ?.scrollIntoView({ block: 'nearest' });
        break;
      }
      case 'Enter':
        if (results[active]) {
          event.preventDefault();
          this.select(results[active]);
        }
        break;
      case 'Escape':
        if (this.request()) {
          event.preventDefault();
          this.close();
        }
        break;
    }
  }
}
