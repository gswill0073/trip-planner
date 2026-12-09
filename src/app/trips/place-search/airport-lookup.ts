import { Injectable, signal } from '@angular/core';
import type { PlaceSuggestion } from './place-search';

type AirportIndex = Record<string, [string, string, number, number]>;

@Injectable({ providedIn: 'root' })
export class AirportLookup {
  private readonly index = signal<AirportIndex | null>(null);
  private loading?: Promise<void>;

  preload(): void {
    this.loading ??= import('./airport-index')
      .then(({ default: index }) => {
        this.index.set(index);
      })
      .catch(() => {
        this.loading = undefined;
      });
  }

  find(query: string): PlaceSuggestion | null {
    if (!/^[a-z]{3}$/i.test(query)) return null;

    const code = query.toUpperCase();
    const airport = this.index()?.[code];
    if (!airport) return null;

    const [name, location, latitude, longitude] = airport;
    return {
      name: name.slice(0, 100),
      location: location ? `${code} · ${location}` : code,
      coordinates: { latitude, longitude },
      timeZone: '',
    };
  }
}
