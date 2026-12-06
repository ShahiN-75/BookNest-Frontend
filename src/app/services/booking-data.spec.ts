import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { Booking, BookingDataService, CreateBookingRequest, mealLabel, partyCount } from './booking-data';
import { environment } from '../../environments/environment';

describe('BookingDataService', () => {
  let service: BookingDataService;
  let http: HttpTestingController;
  const api = `${environment.apiUrl}/bookings`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(BookingDataService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('creates a booking without sending a booking id, user id or price', () => {
    const body: CreateBookingRequest = {
      room_id: 101, check_in: '2030-03-01', check_out: '2030-03-03',
      adults: 2, children: 0, meal_code: 'BB', parking: false
    };

    service.createBooking(body).subscribe();

    const req = http.expectOne(api);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    expect(Object.keys(req.request.body)).not.toContain('booking_id');
    expect(Object.keys(req.request.body)).not.toContain('price_per_night');
    req.flush({ message: 'ok', booking: {} });
  });

  it('filters my bookings by tab', () => {
    service.getMyBookings('upcoming').subscribe();
    const req = http.expectOne(r => r.url === `${api}/my`);
    expect(req.request.params.get('status')).toBe('upcoming');
    req.flush([]);
  });

  it('builds the admin filter querystring', () => {
    service.getBookings({
      statuses: ['confirmed', 'checked_in'], roomTypes: ['Suite'],
      from: '2030-01-01', to: '2030-01-31', q: ' 1042 ', sort: 'check_in_asc', page: 3, perPage: 20
    }).subscribe();

    const req = http.expectOne(r => r.url === api);
    const params = req.request.params;
    expect(params.getAll('status')).toEqual(['confirmed', 'checked_in']);
    expect(params.getAll('room_type')).toEqual(['Suite']);
    expect(params.get('from')).toBe('2030-01-01');
    expect(params.get('to')).toBe('2030-01-31');
    expect(params.get('q')).toBe('1042');
    expect(params.get('sort')).toBe('check_in_asc');
    expect(params.get('page')).toBe('3');
    expect(params.get('per_page')).toBe('20');
    req.flush({ items: [], page: 3, per_page: 20, total: 0, pages: 1 });
  });

  it('uses PATCH for cancel and status changes', () => {
    service.cancelBooking(7).subscribe();
    service.updateStatus(8, 'checked_in').subscribe();

    const cancel = http.expectOne(`${api}/7/cancel`);
    expect(cancel.request.method).toBe('PATCH');
    cancel.flush({ message: 'ok', status: 'cancelled' });

    const status = http.expectOne(`${api}/8/status`);
    expect(status.request.method).toBe('PATCH');
    expect(status.request.body).toEqual({ status: 'checked_in' });
    status.flush({ message: 'ok', status: 'checked_in' });
  });

  it('reads guest counts and meal labels from a booking', () => {
    const booking = {
      guest_information: { party: [{ type: 'adult', count: 2 }, { type: 'child', count: 1 }] }
    } as unknown as Booking;

    expect(partyCount(booking, 'adult')).toBe(2);
    expect(partyCount(booking, 'child')).toBe(1);
    expect(partyCount({} as Booking, 'adult')).toBe(0);
    expect(mealLabel('BB')).toBe('Bed & breakfast');
    expect(mealLabel('unknown')).toBe('Not specified');
  });
});
