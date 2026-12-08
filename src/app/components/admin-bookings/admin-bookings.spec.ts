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

describe('AdminBookings', () => {
  let http: HttpTestingController;
  let component: AdminBookings;
  const api = environment.apiUrl;

  const page = (items: Booking[], pageNo = 1) =>
    ({ items, page: pageNo, per_page: 15, total: items.length, pages: 3 });

  const withStatus = (status: string) => sampleBooking({
    reservation: { status, stay: { check_in: '2030-03-01', check_out: '2030-03-03', total_nights: 2 } }
  });

  function expectBookings(): TestRequest {
    return http.expectOne(r => r.url === `${api}/bookings`);
  }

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

  it('loads the first page sorted by newest check-in', () => {
    const req = expectBookings();
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('per_page')).toBe('15');
    expect(req.request.params.get('sort')).toBe('check_in_desc');
    req.flush(page([sampleBooking()]));

    expect(component.result()?.items.length).toBe(1);
    expect(component.roomTypes()).toEqual(['Standard Double', 'Suite']);
    expect(component.isLoading()).toBeFalse();
  });

  it('sends ticked statuses to the server and goes back to page 1', () => {
    expectBookings().flush(page([]));
    component.goToPage(3);
    expectBookings().flush(page([], 3));

    component.toggleStatus('confirmed', true);
    component.toggleStatus('checked_in', true);
    component.toggleStatus('confirmed', false);

    // switchMap cancels the earlier requests, only the latest one matters
    const requests = http.match(r => r.url === `${api}/bookings`);
    const latest = requests[requests.length - 1];
    expect(latest.request.params.getAll('status')).toEqual(['checked_in']);
    expect(latest.request.params.get('page')).toBe('1');
    latest.flush(page([]));
  });

  it('debounces the search box before reloading', fakeAsync(() => {
    expectBookings().flush(page([]));

    component.filterForm.patchValue({ q: '10' });
    tick(100);
    component.filterForm.patchValue({ q: '1042', roomType: 'Suite' });
    tick(350);

    const req = expectBookings();
    expect(req.request.params.get('q')).toBe('1042');
    expect(req.request.params.getAll('room_type')).toEqual(['Suite']);
    req.flush(page([]));
  }));

  it('does not send an invalid date range', fakeAsync(() => {
    expectBookings().flush(page([]));

    component.filterForm.patchValue({ from: '2030-02-01', to: '2030-01-01' });
    tick(350);

    expect(component.dateRangeError).toBe("'From' must be on or before 'To'.");
    const req = expectBookings();
    expect(req.request.params.get('from')).toBe('2030-02-01');
    expect(req.request.params.has('to')).toBeFalse();
    req.flush(page([]));
  }));

  it('only offers status changes that make sense', () => {
    expectBookings().flush(page([]));

    expect(component.nextStatuses(withStatus('confirmed')).map(s => s.value)).toEqual(['checked_in', 'no_show']);
    expect(component.nextStatuses(withStatus('checked_in')).map(s => s.value)).toEqual(['completed']);
    expect(component.nextStatuses(withStatus('completed'))).toEqual([]);
    expect(component.nextStatuses(withStatus('cancelled'))).toEqual([]);
  });

  it('checks a guest in and reloads the table', () => {
    expectBookings().flush(page([sampleBooking()]));
    const success = spyOn(TestBed.inject(ToastService), 'success');

    component.changeStatus(sampleBooking(), 'checked_in', 'Check in');
    const req = http.expectOne(`${api}/bookings/1042/status`);
    expect(req.request.body).toEqual({ status: 'checked_in' });
    req.flush({ message: 'ok', status: 'checked_in' });

    expect(success).toHaveBeenCalledWith('Booking #1042: check in done.');
    expectBookings().flush(page([]));
  });

  it('asks for confirmation before deleting a booking', async () => {
    expectBookings().flush(page([withStatus('cancelled')]));
    const ask = spyOn(TestBed.inject(ConfirmDialogService), 'ask').and.resolveTo(false);

    await component.deleteBooking(withStatus('cancelled'));

    expect(ask).toHaveBeenCalled();
    http.expectNone(`${api}/bookings/1042`);
  });

  it('shows the server message when the list fails to load', () => {
    expectBookings().flush({ message: 'Admin access required' }, { status: 403, statusText: 'Forbidden' });

    expect(component.errorMessage()).toBe('Admin access required');
    expect(component.result()).toBeNull();
  });
});
