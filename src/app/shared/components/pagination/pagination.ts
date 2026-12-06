import { Component, computed, input, output } from '@angular/core';

/**
 * Reusable pagination control.
 * <app-pagination [page]="page" [pages]="pages" (pageChange)="goTo($event)" />
 */
@Component({
  selector: 'app-pagination',
  template: `
    @if (pages() > 1) {
      <nav class="bn-pagination" [attr.aria-label]="label()">
        <button type="button" class="bn-button secondary small"
                [disabled]="page() <= 1"
                (click)="pageChange.emit(page() - 1)">
          <span aria-hidden="true">←</span> Previous
        </button>

        <ul>
          @for (item of pageNumbers(); track $index) {
            <li>
              @if (item === null) {
                <span class="bn-ellipsis" aria-hidden="true">…</span>
              } @else {
                <button type="button" class="bn-page-number"
                        [class.current]="item === page()"
                        [attr.aria-current]="item === page() ? 'page' : null"
                        [attr.aria-label]="'Page ' + item"
                        (click)="item !== page() && pageChange.emit(item)">
                  {{ item }}
                </button>
              }
            </li>
          }
        </ul>

        <button type="button" class="bn-button secondary small"
                [disabled]="page() >= pages()"
                (click)="pageChange.emit(page() + 1)">
          Next <span aria-hidden="true">→</span>
        </button>
      </nav>
    }
  `,
  styles: `
    .bn-pagination {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.75rem;
      flex-wrap: wrap;
      margin: 2rem 0 1rem;
    }

    ul {
      display: flex;
      gap: 0.35rem;
      list-style: none;
      padding: 0;
      margin: 0;
    }

    .bn-page-number {
      min-width: 40px;
      min-height: 40px;
      border: 1px solid var(--bn-border);
      border-radius: 8px;
      background: #fff;
      color: var(--bn-navy);
      font: inherit;
      font-weight: 600;
      cursor: pointer;
    }

    .bn-page-number.current {
      background: var(--bn-navy);
      border-color: var(--bn-navy);
      color: #fff;
      cursor: default;
    }

    .bn-ellipsis {
      display: inline-block;
      min-width: 24px;
      text-align: center;
      color: var(--bn-muted);
    }
  `
})
export class Pagination {

  readonly page = input.required<number>();
  readonly pages = input.required<number>();
  readonly label = input('Pagination');

  readonly pageChange = output<number>();

  // First, last, current and its neighbours; null marks a gap
  readonly pageNumbers = computed<(number | null)[]>(() => {
    const total = this.pages();
    const current = this.page();
    const wanted = new Set([1, total, current - 1, current, current + 1]);

    const numbers = [...wanted]
      .filter(n => n >= 1 && n <= total)
      .sort((a, b) => a - b);

    const result: (number | null)[] = [];

    numbers.forEach((n, index) => {
      if (index > 0 && n - numbers[index - 1] > 1) {
        result.push(null);
      }
      result.push(n);
    });

    return result;
  });
}
