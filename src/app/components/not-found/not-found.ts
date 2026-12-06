import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <main class="bn-page bn-not-found">
      <p class="bn-code" aria-hidden="true">404</p>
      <h1>We couldn't find that page</h1>
      <p>The link may be out of date, or the page may have moved.</p>
      <div class="bn-actions">
        <a routerLink="/" class="bn-button">Go to the homepage</a>
        <a routerLink="/rooms" class="bn-button secondary">Browse rooms</a>
      </div>
    </main>
  `,
  styles: `
    .bn-not-found { text-align: center; padding-top: 4rem; }
    .bn-code { font-size: 4rem; font-weight: 800; color: var(--bn-gold); margin: 0; }
    .bn-actions { display: flex; gap: 1rem; justify-content: center; flex-wrap: wrap; margin-top: 2rem; }
  `
})
export class NotFound {}
