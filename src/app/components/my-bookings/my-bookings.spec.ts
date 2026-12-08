import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { MyBookings } from './my-bookings';
import { ConfirmDialogService } from '../../core/services/confirm-dialog';
import { ToastService } from '../../core/services/toast';
import { environment } from '../../../environments/environment';
import { sampleBooking } from '../../../testing/fixtures';

describe('MyBookings', () => {
  let http: HttpTestingController;
  let component: MyBookings;
  let harness: RouterTestingHarness;
  let page: HTMLElement;
  let confirm: ConfirmDialogService;
  let toast: ToastService;
  const api = `${environment.apiUrl}/bookings`;

  function expectList(status: string) {
    const req = http.expectOne(r => r.url === `${api}/my`);
    expect(req.request.params.get('status')).toBe(status);
    return req;
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'my-bookings', component: MyBookings }]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });
    http = TestBed.inject(HttpTestingController);
    confirm = TestBed.inject(ConfirmDialogService);
    toast = TestBed.inject(ToastService);

    harness = await RouterTestingHarness.create();
    component = await harness.navigateByUrl('/my-bookings', MyBookings);
    page = harness.routeNativeElement as HTMLElement;
  });

  afterEach(() => http.verify());

  it('loads upcoming bookings first and renders a card for each', () => {
    expect(component.isLoading()).toBeTrue();

    expectList('upcoming').flush([sampleBooking(), sampleBooking({ booking_id: 1043 })]);
    harness.detectChanges();

    expect(component.isLoading()).toBeFalse();
    expect(page.querySelectorAll('.booking-item').length).toBe(2);
    expect(page.querySelector('.booking-count')?.textContent).toContain('2 bookings');
    expect(page.querySelector('.booking-total')?.textContent).toContain('£150.00');
  });

  it('shows an empty state for the selected tab', () => {
    expectList('upcoming').flush([]);
    component.selectTab('past');
    expectList('past').flush([]);
    harness.detectChanges();

    expect(page.querySelector('.empty-bookings h2')?.textContent).toContain('No past stays yet');
  });

  it('moves between tabs with the arrow keys', () => {
    expectList('upcoming').flush([]);

    component.onTabKeydown(new KeyboardEvent('keydown', { key: 'ArrowLeft' }), 0);
    expectList('cancelled').flush([]);
    expect(component.activeTab()).toBe('cancelled');

    component.onTabKeydown(new KeyboardEvent('keydown', { key: 'ArrowRight' }), 2);
    expectList('upcoming').flush([]);
    expect(component.activeTab()).toBe('upcoming');
  });

  it('shows the server error with a retry button', () => {
    expectList('upcoming').flush({ message: 'Token is invalid' }, { status: 401, statusText: 'Unauthorized' });
    harness.detectChanges();

    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Token is invalid');
    expect(page.querySelector('[role="alert"] button')).not.toBeNull();
  });

  it('cancels a booking only after the user confirms', async () => {
    const booking = sampleBooking();
    expectList('upcoming').flush([booking]);
    spyOn(confirm, 'ask').and.resolveTo(true);
    const success = spyOn(toast, 'success');

    await component.cancelBooking(booking);

    const req = http.expectOne(`${api}/1042/cancel`);
    expect(req.request.method).toBe('PATCH');
    expect(component.busyBookingId()).toBe(1042);
    req.flush({ message: 'ok', status: 'cancelled' });

    expect(success).toHaveBeenCalledWith('Booking #1042 was cancelled.');
    expect(component.busyBookingId()).toBeNull();
    expectList('upcoming').flush([]); // the list reloads
  });

  it('does nothing when the user keeps the booking', async () => {
    const booking = sampleBooking();
    expectList('upcoming').flush([booking]);
    spyOn(confirm, 'ask').and.resolveTo(false);

    await component.cancelBooking(booking);

    http.expectNone(`${api}/1042/cancel`);
  });

  it('removes a cancelled booking from the list without reloading', async () => {
    const cancelled = sampleBooking({
      reservation: { status: 'cancelled', stay: { check_in: '2030-03-01', check_out: '2030-03-03', total_nights: 2 } }
    });
    expectList('upcoming').flush([cancelled]);
    spyOn(confirm, 'ask').and.resolveTo(true);

    await component.removeBooking(cancelled);
    const req = http.expectOne(`${api}/1042`);
    expect(req.request.method).toBe('DELETE');
    req.flush({ message: 'deleted' });

    expect(component.bookings()).toEqual([]);
  });

  it('shows an error toast when cancelling fails', async () => {
    const booking = sampleBooking();
    expectList('upcoming').flush([booking]);
    spyOn(confirm, 'ask').and.resolveTo(true);
    const error = spyOn(toast, 'error');

    await component.cancelBooking(booking);
    http.expectOne(`${api}/1042/cancel`)
      .flush({ message: 'Bookings can only be cancelled before check-in' }, { status: 400, statusText: 'Bad Request' });

    expect(error).toHaveBeenCalledWith('Bookings can only be cancelled before check-in');
  });
});
