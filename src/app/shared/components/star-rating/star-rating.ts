import { Component, computed, input } from '@angular/core';

// Read-only star display with a text alternative for screen readers
@Component({
  selector: 'app-star-rating',
  template: `
    <span class="bn-stars" role="img" [attr.aria-label]="label()">
      <span aria-hidden="true">
        @for (star of stars(); track $index) {
          <span [class.filled]="star">★</span>
        }
      </span>
      @if (showValue() && value() !== null) {
        <span class="bn-star-value" aria-hidden="true">{{ value()!.toFixed(1) }}</span>
      }
    </span>
  `,
  styles: `
    .bn-stars {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      color: #cbd5e1;
      letter-spacing: 1px;
    }

    .filled {
      color: #b7791f;
    }

    .bn-star-value {
      color: var(--bn-text);
      font-weight: 600;
      letter-spacing: 0;
    }
  `
})
export class StarRating {

  readonly value = input<number | null | undefined>(null);
  readonly showValue = input(true);

  readonly stars = computed(() => {
    const rounded = Math.round(this.value() ?? 0);
    return [1, 2, 3, 4, 5].map(n => n <= rounded);
  });

  readonly label = computed(() => {
    const value = this.value();
    return value === null || value === undefined
      ? 'Not yet rated'
      : `Rated ${value.toFixed(1)} out of 5`;
  });
}
