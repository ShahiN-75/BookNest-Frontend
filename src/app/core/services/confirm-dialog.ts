import { Injectable, signal } from '@angular/core';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

/**
 * Replaces window.confirm() with an accessible in-page dialog.
 *
 * Usage: if (await this.confirm.ask({ title, message })) { ... }
 */
@Injectable({
  providedIn: 'root'
})
export class ConfirmDialogService {

  readonly pending = signal<PendingConfirm | null>(null);

  ask(options: ConfirmOptions): Promise<boolean> {
    // Close any dialog that is already open
    this.pending()?.resolve(false);

    return new Promise<boolean>(resolve => {
      this.pending.set({ ...options, resolve });
    });
  }

  close(confirmed: boolean): void {
    const current = this.pending();

    if (current) {
      this.pending.set(null);
      current.resolve(confirmed);
    }
  }
}
