import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import type { Coordinates } from '../data/trip.models';
import { AirportLookup } from './airport-lookup';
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
  readonly allowCustom = input(true);
  readonly autofocus = input(false);
  readonly nearby = input<Coordinates | null>(null);
  readonly airportCodes = input(false);
  readonly savedPlaces = input<PlaceSuggestion[]>([]);
  readonly valueChanged = output<string>();
  readonly placeSelected = output<PlaceSuggestion>();

  private readonly service = inject(PlaceSearch);
  private readonly airports = inject(AirportLookup);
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

  private readonly airportMatch = computed(() =>
    this.airportCodes() && this.request() ? this.airports.find(this.query()) : null,
  );
  private readonly airportOnly = computed(
    () => !!this.airportMatch() && /^[A-Z]{3}$/.test(this.query()),
  );
  private readonly currentResponse = computed(() => {
    const response = this.response();
    return response?.request === this.request() ? response : null;
  });
  private readonly savedMatches = computed(() => {
    const query = this.request()?.query.toLowerCase();
    return query
      ? this.savedPlaces()
          .filter((place) => place.name.toLowerCase().includes(query))
          .slice(0, 5)
      : [];
  });
  private readonly activePlace = signal<PlaceSuggestion | null>(null);

  protected readonly listId = computed(() => this.fieldId() + '-suggestions');
  protected readonly results = computed(() => {
    const airport = this.airportMatch();
    if (airport && this.airportOnly()) return [airport];

    const remote = this.currentResponse()?.results;
    const saved = this.savedMatches();
    const active = this.activePlace();
    const matches = remote?.length
      ? active && saved.includes(active)
        ? [active, ...remote]
        : remote
      : saved;
    return airport ? [airport, ...matches].slice(0, 5) : matches.slice(0, 5);
  });
  protected readonly activeIndex = computed(() => {
    const active = this.activePlace();
    return active ? this.results().indexOf(active) : -1;
  });
  protected readonly showAttribution = computed(
    () => !this.airportOnly() && !!this.currentResponse()?.results.length,
  );
  protected readonly searchFailed = computed(
    () => !this.airportOnly() && this.currentResponse()?.failed === true,
  );
  protected readonly status = computed(() => {
    if (!this.request()) return '';

    const count = this.results().length;
    if (count) {
      if (this.searchFailed()) return 'Online search is unavailable. Showing local suggestions.';
      return count === 1 ? '1 suggestion available.' : `${count} suggestions available.`;
    }
    const response = this.currentResponse();
    if (!response) return 'Searching places…';
    if (!this.allowCustom()) {
      return response.failed
        ? 'Place search is unavailable. Try again or choose a route place if available.'
        : 'No matches. Try a nearby city or a more specific name.';
    }
    return response.failed
      ? 'Place search is unavailable. You can still use what you typed.'
      : 'No matches. Add a city to your search or use what you typed.';
  });

  constructor() {
    effect(() => {
      if (this.airportCodes()) this.airports.preload();
    });
    effect((onCleanup) => {
      const request = this.request();
      if (!request || this.airportOnly()) return;

      const cached = this.service.cachedResults(request.query, request.nearby);
      if (cached) {
        this.response.set({ request, results: cached });
        return;
      }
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
      }, 350);
      onCleanup(() => {
        clearTimeout(timer);
        controller.abort();
      });
    });
  }

  protected onInput(value: string): void {
    this.valueChanged.emit(value);
    this.query.set(value.trim().replace(/\s+/g, ' '));
    this.activePlace.set(null);
    this.open.set(true);
  }

  protected onFocus(): void {
    if (this.airportCodes()) this.airports.preload();
    const value = this.value().trim().replace(/\s+/g, ' ');
    if (this.query() && this.query() === value) this.open.set(true);
  }

  protected onFocusOut(event: FocusEvent): void {
    const host = event.currentTarget as HTMLElement;
    if (!host.contains(event.relatedTarget as Node | null)) this.close();
  }

  private close(): void {
    this.open.set(false);
    this.activePlace.set(null);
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
        this.activePlace.set(results[next]);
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
