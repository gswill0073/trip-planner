import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { THEME_KEY } from './theme/theme.constants';

describe('App', () => {
  beforeEach(() => {
    localStorage.removeItem(THEME_KEY);
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] });
  });

  it('starts in dark mode and saves a switch to light mode', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect(document.documentElement.dataset['theme']).toBe('dark');

    const page: HTMLElement = fixture.nativeElement;
    const toggle = page.querySelector<HTMLButtonElement>(
      'button[aria-label="Switch to light mode"]',
    );
    expect(toggle).toBeTruthy();
    toggle?.click();
    fixture.detectChanges();

    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(localStorage.getItem(THEME_KEY)).toBe('light');
    expect(toggle?.getAttribute('aria-label')).toBe('Switch to dark mode');
  });
});
