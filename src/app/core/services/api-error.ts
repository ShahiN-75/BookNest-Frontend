import { HttpErrorResponse } from '@angular/common/http';

// Turn any HTTP error into a sentence that can be shown to the user
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'Cannot reach the BookNest server. Please check that the API is running.';
    }

    const message = error.error?.message;

    if (typeof message === 'string' && message.trim()) {
      return message;
    }
  }

  return fallback;
}
