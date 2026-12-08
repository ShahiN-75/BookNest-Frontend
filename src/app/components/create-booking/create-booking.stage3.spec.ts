import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { CreateBooking } from './create-booking';
import { RoomAvailability } from '../../services/room-data';
import { addDays } from '../../shared/validators/date-range';
import { environment } from '../../../environments/environment';
import { sampleRoom } from '../../../testing/fixtures';

describe('CreateBooking – Stage 3 validation and failure tests', () => {
  let http: HttpTestingController;
  const api = environment.apiUrl;

  const available = (): RoomAvailability => ({
    room_id: 101, room_status: 'available', price_per_night: 75,
    maximum_guests: 2, booked_ranges: [], check_in: '2030-03-01', check_out: '2030-03-03',
    available: true, reason: null, total_nights: 2, total_price: 150
  } as RoomAvailability);

  function open(url: string): CreateBooking {
    let harness!: RouterTestingHarness;
    let component!: CreateBooking;
    RouterTestingHarness.create().then(h => (harness = h));
    tick();
    harness.navigateByUrl(url, CreateBooking).then(c => (component = c));
    tick();
    return component;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'book/:roomId', component: CreateBooking }]),
        provideHttpClient(), provideHttpClientTesting()
      ]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reports a room loading failure and finishes loading', fakeAsync(() => {
    const component = open('/book/101');
    http.expectOne(`${api}/rooms/101`)
      .flush({ message: 'Room not found' }, { status: 404, statusText: 'Not Found' });

    expect(component.errorMessage()).toBe('Room not found');
    expect(component.isLoading()).toBeFalse();
    expect(component.room()).toBeNull();
  }));

  it('requires an adult and rejects exceeding room capacity', fakeAsync(() => {
    const component = open('/book/101');
    http.expectOne(`${api}/rooms/101`).flush(sampleRoom());

    component.form.patchValue({ adults: 0 }, { emitEvent: false });
    expect(component.guestError).toBe('At least one adult is required.');

    component.form.patchValue({ adults: 2, children: 1 }, { emitEvent: false });
    expect(component.guestError).toContain('maximum of 2 guests');
    expect(component.canSubmit).toBeFalse();
  }));

  it('detects past dates and stays longer than 30 nights', fakeAsync(() => {
    const component = open('/book/101');
    http.expectOne(`${api}/rooms/101`).flush(sampleRoom());

    component.form.patchValue({
      checkIn: addDays(component.today, -1), checkOut: addDays(component.today, 1)
    }, { emitEvent: false });
    expect(component.dateError).toContain('past');

    const checkIn = addDays(component.today, 1);
    component.form.patchValue({ checkIn, checkOut: addDays(checkIn, 31) }, { emitEvent: false });
    expect(component.dateError).toContain('30 nights');
  }));

  it('prevents submission during availability checks and submissions', fakeAsync(() => {
    const component = open('/book/101');
    http.expectOne(`${api}/rooms/101`).flush(sampleRoom());

    // Loading the room updates the adults control and schedules a 300 ms
    // debounced valueChanges event. Settle it while dates are still empty,
    // before filling dates without emitting another form-change event.
    // Otherwise the old timer reads the new dates and leaves an unflushed
    // availability HTTP request at the end of this test.
    tick(300);

    component.form.patchValue({
      checkIn: '2030-03-01', checkOut: '2030-03-03'
    }, { emitEvent: false });
    component.availability.set(available());

    expect(component.canSubmit).toBeTrue();
    component.checking.set(true);
    expect(component.canSubmit).toBeFalse();
    component.checking.set(false);
    component.isSubmitting.set(true);
    expect(component.canSubmit).toBeFalse();
  }));

  it('handles failed availability checks without allowing a booking', fakeAsync(() => {
    const component = open('/book/101');
    http.expectOne(`${api}/rooms/101`).flush(sampleRoom());

    component.form.patchValue({ checkIn: '2030-03-01', checkOut: '2030-03-03' });
    tick(300);
    http.expectOne(r => r.url === `${api}/rooms/101/availability`)
      .flush({ message: 'Unavailable' }, { status: 503, statusText: 'Unavailable' });

    expect(component.availability()).toBeNull();
    expect(component.checking()).toBeFalse();
    expect(component.canSubmit).toBeFalse();
  }));

  it('shows the server reason and clears the submitting state after a rejected booking', fakeAsync(() => {
    const component = open('/book/101?checkIn=2030-03-01&checkOut=2030-03-03');
    http.expectOne(`${api}/rooms/101`).flush(sampleRoom());
    tick(300);
    http.expectOne(r => r.url === `${api}/rooms/101/availability`).flush(available());

    component.submitBooking();
    expect(component.isSubmitting()).toBeTrue();
    http.expectOne(`${api}/bookings`)
      .flush({ message: 'Dates were just booked' }, { status: 409, statusText: 'Conflict' });

    expect(component.errorMessage()).toBe('Dates were just booked');
    expect(component.isSubmitting()).toBeFalse();
    expect(component.createdBooking()).toBeNull();
  }));

  it('returns an empty sequence for invalid range lengths', fakeAsync(() => {
    const component = open('/book/101');
    http.expectOne(`${api}/rooms/101`).flush(sampleRoom());

    expect(component.range(-3)).toEqual([]);
    expect(component.range(3, 2)).toEqual([2, 3]);
  }));
});
