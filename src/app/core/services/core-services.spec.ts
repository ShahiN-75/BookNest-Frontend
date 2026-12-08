import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';

import { ToastService } from './toast';
import { ConfirmDialogService } from './confirm-dialog';
import { apiErrorMessage } from './api-error';

describe('Core services', () => {

  describe('apiErrorMessage', () => {
    it('uses the message sent by Flask', () => {
      const error = new HttpErrorResponse({ status: 400, error: { message: 'Check-out must be after check-in' } });
      expect(apiErrorMessage(error, 'fallback')).toBe('Check-out must be after check-in');
    });

    it('explains when the server cannot be reached', () => {
      const error = new HttpErrorResponse({ status: 0 });
      expect(apiErrorMessage(error, 'fallback')).toContain('Cannot reach the BookNest server');
    });

    it('falls back when there is no usable message', () => {
      expect(apiErrorMessage(new HttpErrorResponse({ status: 500, error: { message: '  ' } }), 'fallback'))
        .toBe('fallback');
      expect(apiErrorMessage(new Error('boom'), 'fallback')).toBe('fallback');
    });
  });

  describe('ToastService', () => {
    let toast: ToastService;

    beforeEach(() => (toast = TestBed.inject(ToastService)));

    it('adds toasts with unique ids and removes them after their duration', fakeAsync(() => {
      toast.success('Saved');
      toast.error('Failed');

      const [first, second] = toast.toasts();
      expect(first.kind).toBe('success');
      expect(second.kind).toBe('error');
      expect(first.id).not.toBe(second.id);

      tick(5000);
      expect(toast.toasts().map(t => t.message)).toEqual(['Failed']); // errors stay longer

      tick(3000);
      expect(toast.toasts()).toEqual([]);
    }));

    it('can be dismissed early', fakeAsync(() => {
      toast.show('Hello', 'info', 0);
      toast.dismiss(toast.toasts()[0].id);
      expect(toast.toasts()).toEqual([]);
    }));
  });

  describe('ConfirmDialogService', () => {
    let dialog: ConfirmDialogService;

    beforeEach(() => (dialog = TestBed.inject(ConfirmDialogService)));

    it('resolves with the button the user pressed', async () => {
      const answer = dialog.ask({ title: 'Delete?', message: 'Sure?' });
      expect(dialog.pending()?.title).toBe('Delete?');

      dialog.close(true);

      expect(await answer).toBeTrue();
      expect(dialog.pending()).toBeNull();
    });

    it('answers "no" to an open dialog when a new one opens', async () => {
      const first = dialog.ask({ title: 'First', message: '' });
      const second = dialog.ask({ title: 'Second', message: '' });

      expect(await first).toBeFalse();
      expect(dialog.pending()?.title).toBe('Second');

      dialog.close(false);
      expect(await second).toBeFalse();
    });
  });
});
