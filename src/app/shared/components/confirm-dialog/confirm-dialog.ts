import {
  Component,
  ElementRef,
  effect,
  inject,
  viewChild
} from '@angular/core';

import { ConfirmDialogService } from '../../../core/services/confirm-dialog';

/**
 * Accessible confirmation dialog built on the native <dialog> element.
 * showModal() traps focus, Escape cancels, and focus returns to the
 * element that opened it when the dialog closes.
 */
@Component({
  selector: 'app-confirm-dialog',
  template: `
    <dialog #dialog class="bn-dialog"
            aria-labelledby="bn-dialog-title"
            aria-describedby="bn-dialog-message"
            (cancel)="onCancel($event)">
      @if (confirm.pending(); as request) {
        <h2 id="bn-dialog-title">{{ request.title }}</h2>
        <p id="bn-dialog-message">{{ request.message }}</p>

        <div class="bn-dialog-actions">
          <button type="button" class="bn-button secondary" (click)="confirm.close(false)">
            {{ request.cancelText || 'Cancel' }}
          </button>
          <button type="button" class="bn-button" [class.danger]="request.danger"
                  (click)="confirm.close(true)" autofocus>
            {{ request.confirmText || 'Confirm' }}
          </button>
        </div>
      }
    </dialog>
  `,
  styles: `
    .bn-dialog {
      border: 0;
      border-radius: 12px;
      padding: 1.5rem;
      width: min(440px, calc(100vw - 2rem));
      box-shadow: 0 20px 50px rgb(15 34 54 / 30%);
    }

    .bn-dialog::backdrop {
      background: rgb(15 34 54 / 55%);
    }

    h2 {
      margin-top: 0;
      color: var(--bn-navy);
      font-size: 1.25rem;
    }

    p {
      color: var(--bn-muted);
      line-height: 1.5;
    }

    .bn-dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      margin-top: 1.5rem;
      flex-wrap: wrap;
    }
  `
})
export class ConfirmDialog {

  readonly confirm = inject(ConfirmDialogService);

  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private returnFocusTo: HTMLElement | null = null;

  constructor() {
    // Open or close the native dialog whenever a request arrives or ends
    effect(() => {
      const element = this.dialog().nativeElement;

      if (this.confirm.pending()) {
        if (!element.open) {
          this.returnFocusTo = document.activeElement as HTMLElement | null;
          element.showModal?.();
        }
      } else if (element.open) {
        element.close();
        this.returnFocusTo?.focus();
        this.returnFocusTo = null;
      }
    });
  }

  onCancel(event: Event): void {
    event.preventDefault();
    this.confirm.close(false);
  }
}
