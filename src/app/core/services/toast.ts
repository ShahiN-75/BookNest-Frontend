import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'error' | 'info';

export interface Toast {
  id: number;
  message: string;
  kind: ToastKind;
}

// Short-lived notifications shown in the corner of every page
@Injectable({
  providedIn: 'root'
})
export class ToastService {

  private nextId = 1;

  readonly toasts = signal<Toast[]>([]);

  show(message: string, kind: ToastKind = 'success', durationMs = 5000): void {
    const toast: Toast = { id: this.nextId++, message, kind };

    this.toasts.update(list => [...list, toast]);

    if (durationMs > 0) {
      setTimeout(() => this.dismiss(toast.id), durationMs);
    }
  }

  success(message: string): void {
    this.show(message, 'success');
  }

  error(message: string): void {
    this.show(message, 'error', 8000);
  }

  dismiss(id: number): void {
    this.toasts.update(list => list.filter(toast => toast.id !== id));
  }
}
