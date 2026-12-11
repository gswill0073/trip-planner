import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationError, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { PressRipple } from './interaction/press-ripple/press-ripple';
import { ThemeService } from './theme/theme-service';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet],
  hostDirectives: [PressRipple],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly themes = inject(ThemeService);
  protected readonly navigationFailed = toSignal(
    inject(Router).events.pipe(
      filter((event) => event instanceof NavigationEnd || event instanceof NavigationError),
      map((event) => event instanceof NavigationError),
    ),
    { initialValue: false },
  );

  protected reloadPage(): void {
    window.location.reload();
  }
}
