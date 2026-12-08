import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ConfirmDialog } from './confirm-dialog';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog';

describe('ConfirmDialog — UI interaction tests', () => {
  let fixture: ComponentFixture<ConfirmDialog>;
  let service: ConfirmDialogService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [ConfirmDialog] });
    service = TestBed.inject(ConfirmDialogService);
    fixture = TestBed.createComponent(ConfirmDialog);
    fixture.detectChanges();
  });

  afterEach(() => {
    service.close(false);
    fixture.destroy();
  });

  it('renders the requested title, message, button labels and danger styling', async () => {
    const result = service.ask({
      title: 'Remove booking?', message: 'This action cannot be undone.',
      confirmText: 'Remove', cancelText: 'Keep booking', danger: true
    });
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('#bn-dialog-title')?.textContent).toBe('Remove booking?');
    expect(root.querySelector('#bn-dialog-message')?.textContent).toContain('cannot be undone');
    const buttons = root.querySelectorAll<HTMLButtonElement>('.bn-dialog-actions button');
    expect(buttons.length).toBe(2);
    expect(buttons[0].textContent?.trim()).toBe('Keep booking');
    expect(buttons[1].textContent?.trim()).toBe('Remove');
    expect(buttons[1].classList.contains('danger')).toBeTrue();
    service.close(false);
    expect(await result).toBeFalse();
  });

  it('uses accessible default labels and resolves false when Cancel is clicked', async () => {
    const result = service.ask({ title: 'Proceed?', message: 'Are you sure?' });
    fixture.detectChanges();
    const buttons = (fixture.nativeElement as HTMLElement)
      .querySelectorAll<HTMLButtonElement>('.bn-dialog-actions button');
    expect(buttons[0].textContent?.trim()).toBe('Cancel');
    expect(buttons[1].textContent?.trim()).toBe('Confirm');
    buttons[0].click();
    fixture.detectChanges();
    expect(await result).toBeFalse();
    expect(service.pending()).toBeNull();
  });

  it('resolves true only when the Confirm button is clicked', async () => {
    const result = service.ask({ title: 'Save?', message: 'Apply changes?' });
    fixture.detectChanges();
    const buttons = (fixture.nativeElement as HTMLElement)
      .querySelectorAll<HTMLButtonElement>('.bn-dialog-actions button');
    buttons[1].click();
    fixture.detectChanges();
    expect(await result).toBeTrue();
    expect(service.pending()).toBeNull();
  });

  it('handles the native Escape/cancel event as a refusal', async () => {
    const result = service.ask({ title: 'Delete?', message: 'Really delete?' });
    fixture.detectChanges();
    const native = (fixture.nativeElement as HTMLElement).querySelector('dialog')!;
    const cancelled = native.dispatchEvent(new Event('cancel', { bubbles: false, cancelable: true }));
    fixture.detectChanges();
    expect(cancelled).toBeFalse(); // Angular calls preventDefault() on the cancel event.
    expect(await result).toBeFalse();
  });
});
