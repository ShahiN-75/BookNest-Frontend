import { Component, inject } from '@angular/core';

import { ToastService } from '../../../core/services/toast';

// Renders toast notifications inside a live region so screen readers
// announce them without moving the user's focus
@Component({
  selector: 'app-toast-container',
  template: `
    <div class="bn-toasts" aria-live="polite" aria-atomic="false">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="bn-toast" [class]="'bn-toast ' + toast.kind"
             [attr.role]="toast.kind === 'error' ? 'alert' : 'status'">
          <span>{{ toast.message }}</span>
          <button type="button" class="bn-toast-close"
                  (click)="toastService.dismiss(toast.id)"
                  aria-label="Dismiss notification">×</button>
        </div>
      }
    </div>
  `,
  styles: `
    .bn-toasts {
      position: fixed;
      right: 1rem;
      bottom: 1rem;
      z-index: 2000;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      max-width: min(420px, calc(100vw - 2rem));
    }

    .bn-toast {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.85rem 1rem;
      border-radius: 10px;
      box-shadow: 0 8px 24px rgb(15 34 54 / 18%);
      background: var(--bn-navy);
      color: #fff;
      font-weight: 500;
    }

    .bn-toast.success { background: var(--bn-success); }
    .bn-toast.error { background: var(--bn-error); }

    .bn-toast-close {
      background: transparent;
      border: 0;
      color: inherit;
      font-size: 1.4rem;
      line-height: 1;
      cursor: pointer;
      min-width: 32px;
      min-height: 32px;
    }
  `
})
export class ToastContainer {
  readonly toastService = inject(ToastService);
}
