import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { DEFAULT_THEME, THEME_KEY } from './theme.constants';
import type { Theme } from './theme.models';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly selected = signal<Theme>(this.read());
  readonly theme = this.selected.asReadonly();

  constructor() {
    this.apply(this.selected());
  }

  toggle(): void {
    const theme = this.selected() === 'dark' ? 'light' : 'dark';
    this.selected.set(theme);
    this.apply(theme);
    try {
      this.document.defaultView?.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // The active theme still works when browser storage is unavailable.
    }
  }

  private read(): Theme {
    try {
      const saved = this.document.defaultView?.localStorage.getItem(THEME_KEY);
      return saved === 'light' || saved === 'dark' ? saved : DEFAULT_THEME;
    } catch {
      return DEFAULT_THEME;
    }
  }

  private apply(theme: Theme): void {
    this.document.documentElement.dataset['theme'] = theme;
  }
}
