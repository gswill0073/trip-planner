import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { THEME_KEY } from './theme/theme.constants';

@Component({ template: '' })
class TestPage {}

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

  it('shows a reload option after navigation fails and clears it after successful navigation', async () => {
    const router = TestBed.inject(Router);
    router.resetConfig([
      {
        path: 'unavailable',
        loadComponent: () => Promise.reject(new Error('Could not load page')),
      },
      { path: '', component: TestPage },
    ]);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    await expect(router.navigateByUrl('/unavailable')).rejects.toThrow('Could not load page');
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Reload this page');
    expect(page.querySelector('.navigation-error button')?.textContent).toContain('Reload page');

    await router.navigateByUrl('/');
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')).toBeNull();
  });
});
