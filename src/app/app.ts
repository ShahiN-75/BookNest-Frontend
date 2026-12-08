import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { Navigation } from './components/navigation/navigation';
import { Footer } from './components/footer/footer';
import { ToastContainer } from './shared/components/toast-container/toast-container';
import { ConfirmDialog } from './shared/components/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Navigation, Footer, ToastContainer, ConfirmDialog],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {

  private router = inject(Router);

  constructor() {
    let firstNavigation = true;

    // After each page change, move keyboard and screen-reader focus to
    // the new page content (skipped on the very first load)
    this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef))
      )
      .subscribe(() => {
        if (firstNavigation) {
          firstNavigation = false;
          return;
        }

        setTimeout(() => {
          const heading = document.querySelector<HTMLElement>('#main-content h1');
          const target = heading ?? document.getElementById('main-content');

          if (heading && !heading.hasAttribute('tabindex')) {
            heading.setAttribute('tabindex', '-1');
          }

          target?.focus({ preventScroll: true });
        });
      });
  }

  skipToContent(event: Event): void {
    event.preventDefault();
    document.getElementById('main-content')?.focus();
  }
}
