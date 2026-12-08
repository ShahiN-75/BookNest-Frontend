import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { AdminBookings } from './admin-bookings';
import { Booking } from '../../services/booking-data';
import { ConfirmDialogService } from '../../core/services/confirm-dialog';
import { ToastService } from '../../core/services/toast';
import { environment } from '../../../environments/environment';
import { sampleBooking, sampleRoomTypes } from '../../../testing/fixtures';

describe('AdminBookings – Stage 3 actions and errors', () => {
  let http: HttpTestingController;
  let component: AdminBookings;
  const api = environment.apiUrl;
  const page = (items: Booking[]) => ({
    items, page: 1, per_page: 15, total: items.length, pages: 1
  });
  const bookings = (): TestRequest => http.expectOne(r => r.url === `${api}/bookings`);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AdminBookings);
    component = fixture.componentInstance;
    fixture.detectChanges();
    http.expectOne(`${api}/room-types`).flush(sampleRoomTypes);
  });

  afterEach(() => http.verify());

  it('requests the selected pagination page from the API', () => {
    bookings().flush(page([]));
    component.goToPage(2);
    const req = bookings();
    expect(req.request.params.get('page')).toBe('2');
    req.flush(page([]));
    expect(component.page).toBe(2);
  });

  it('clears status and search filters and resets to page one', fakeAsync(() => {
    bookings().flush(page([]));
    component.toggleStatus('confirmed', true);
    bookings().flush(page([]));
    component.goToPage(3);
    bookings().flush(page([]));
    component.filterForm.patchValue({ q: 'suite' }, { emitEvent: false });

    component.clearFilters();
    tick(350);

    const req = bookings();
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.has('status')).toBeFalse();
    expect(req.request.params.get('q') ?? '').toBe('');
    req.flush(page([]));
    expect(component.selectedStatuses()).toEqual([]);
  }));

  it('reports a failed status update and clears the busy indicator', () => {
    bookings().flush(page([]));
    const error = spyOn(TestBed.inject(ToastService), 'error');

    component.changeStatus(sampleBooking(), 'checked_in', 'Check in');
    expect(component.busyBookingId()).toBe(1042);
    http.expectOne(`${api}/bookings/1042/status`)
      .flush({ message: 'Transition not allowed' }, { status: 409, statusText: 'Conflict' });

    expect(error).toHaveBeenCalledWith('Transition not allowed');
    expect(component.busyBookingId()).toBeNull();
  });

  it('does not cancel a booking after declining confirmation', async () => {
    bookings().flush(page([]));
    spyOn(TestBed.inject(ConfirmDialogService), 'ask').and.resolveTo(false);

    await component.cancelBooking(sampleBooking());

    http.expectNone(r => r.url.includes(`/bookings/1042`));
    expect(component.busyBookingId()).toBeNull();
  });

  it('cancels a confirmed booking only after confirmation and reloads', async () => {
    bookings().flush(page([]));
    const success = spyOn(TestBed.inject(ToastService), 'success');
    spyOn(TestBed.inject(ConfirmDialogService), 'ask').and.resolveTo(true);

    await component.cancelBooking(sampleBooking());
    expect(component.busyBookingId()).toBe(1042);
    const req = http.expectOne(r => r.url.includes(`/bookings/1042`) && r.url !== `${api}/bookings`);
    req.flush({ message: 'Cancelled' });

    expect(success).toHaveBeenCalledWith('Booking #1042 cancelled.');
    expect(component.busyBookingId()).toBeNull();
    bookings().flush(page([]));
  });

  it('deletes a confirmed deletion and reloads the bookings list', async () => {
    bookings().flush(page([]));
    const success = spyOn(TestBed.inject(ToastService), 'success');
    spyOn(TestBed.inject(ConfirmDialogService), 'ask').and.resolveTo(true);

    await component.deleteBooking(sampleBooking());
    http.expectOne(`${api}/bookings/1042`).flush({ message: 'Deleted' });

    expect(success).toHaveBeenCalledWith('Booking #1042 deleted.');
    expect(component.busyBookingId()).toBeNull();
    bookings().flush(page([]));
  });

  it('reports a rejected delete without reloading the bookings list', async () => {
    bookings().flush(page([]));
    const error = spyOn(TestBed.inject(ToastService), 'error');
    spyOn(TestBed.inject(ConfirmDialogService), 'ask').and.resolveTo(true);

    await component.deleteBooking(sampleBooking());
    http.expectOne(`${api}/bookings/1042`)
      .flush({ message: 'Cannot delete active booking' }, { status: 409, statusText: 'Conflict' });

    expect(error).toHaveBeenCalledWith('Cannot delete active booking');
    expect(component.busyBookingId()).toBeNull();
    http.expectNone(r => r.url === `${api}/bookings`);
  });
});
