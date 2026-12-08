import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { CreateBooking } from './create-booking';
import { RoomAvailability } from '../../services/room-data';
import { environment } from '../../../environments/environment';
import { sampleBooking, sampleRoom } from '../../../testing/fixtures';

describe('CreateBooking', () => {
  let http: HttpTestingController;
  const api = environment.apiUrl;

  const available = (overrides: Partial<RoomAvailability> = {}): RoomAvailability => ({
    room_id: 101, room_status: 'available', price_per_night: 75, maximum_guests: 2, booked_ranges: [],
    check_in: '2030-03-01', check_out: '2030-03-03', available: true, reason: null,
    total_nights: 2, total_price: 150, ...overrides
  } as RoomAvailability);

  // Opens /book/:roomId inside fakeAsync, then answers the room request
  function open(url: string): { component: CreateBooking; harness: RouterTestingHarness } {
    let harness!: RouterTestingHarness;
    let component!: CreateBooking;
    RouterTestingHarness.create().then(h => (harness = h));
    tick();
    harness.navigateByUrl(url, CreateBooking).then(c => (component = c));
    tick();
    return { component, harness };
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'book/:roomId', component: CreateBooking }]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pre-fills the form from the search and caps guests at the room maximum', fakeAsync(() => {
    const { component } = open('/book/101?checkIn=2030-03-01&checkOut=2030-03-03&guests=5');
    http.expectOne(`${api}/rooms/101`).flush(sampleRoom());

    expect(component.form.controls.checkIn.value).toBe('2030-03-01');
    expect(component.form.controls.checkOut.value).toBe('2030-03-03');
    expect(component.form.controls.adults.value).toBe(2);
    expect(component.maxGuests()).toBe(2);
    expect(component.nights).toBe(2);

    tick(300);
    http.expectOne(r => r.url === `${api}/rooms/101/availability`).flush(available());
  }));

  it('checks availability once the user stops changing the dates', fakeAsync(() => {
    const { component } = open('/book/101');
    http.expectOne(`${api}/rooms/101`).flush(sampleRoom());
    tick(300);

    component.form.patchValue({ checkIn: '2030-03-01' });
    tick(100);
    component.form.patchValue({ checkOut: '2030-03-04' });
    tick(300);

    // debounceTime means only one request is sent for both changes
    const req = http.expectOne(r => r.url === `${api}/rooms/101/availability`);
    expect(req.request.params.get('check_in')).toBe('2030-03-01');
    expect(req.request.params.get('check_out')).toBe('2030-03-04');
    req.flush(available({ total_price: 225 }));

    expect(component.availability()?.available).toBeTrue();
    expect(component.totalPrice).toBe(225);
    expect(component.canSubmit).toBeTrue();
  }));

  it('does not allow booking when the room is taken', fakeAsync(() => {
    const { component } = open('/book/101?checkIn=2030-03-01&checkOut=2030-03-03');
    http.expectOne(`${api}/rooms/101`).flush(sampleRoom());
    tick(300);
    http.expectOne(r => r.url === `${api}/rooms/101/availability`)
      .flush(available({ available: false, reason: 'Room is already booked for these dates' }));

    expect(component.canSubmit).toBeFalse();
    component.submitBooking();

    http.expectNone(`${api}/bookings`);
    expect(component.errorMessage()).toBe('Room is already booked for these dates');
  }));

  it('reports too many guests and a check-out before check-in', fakeAsync(() => {
    const { component } = open('/book/101');
    http.expectOne(`${api}/rooms/101`).flush(sampleRoom());

    component.form.patchValue({ adults: 2, children: 1, checkIn: '2030-03-05', checkOut: '2030-03-02' });
    tick(300);

    expect(component.guestError).toBe('This room sleeps a maximum of 2 guests.');
    expect(component.dateError).toBe('Check-out must be after check-in.');
    http.expectNone(r => r.url === `${api}/rooms/101/availability`);
  }));

  it('sends the booking without a price and shows the confirmation', fakeAsync(() => {
    spyOn(window, 'scrollTo');
    const { component, harness } = open('/book/101?checkIn=2030-03-01&checkOut=2030-03-03&guests=2');
    http.expectOne(`${api}/rooms/101`).flush(sampleRoom());
    tick(300);
    http.expectOne(r => r.url === `${api}/rooms/101/availability`).flush(available());

    component.submitBooking();
    const req = http.expectOne(`${api}/bookings`);
    expect(req.request.body).toEqual({
      room_id: 101, check_in: '2030-03-01', check_out: '2030-03-03',
      adults: 2, children: 0, meal_code: 'BB', parking: false
    });
    req.flush({ message: 'Booking created', booking: sampleBooking() });
    harness.detectChanges();

    expect(component.createdBooking()?.booking_id).toBe(1042);
    expect(component.isSubmitting()).toBeFalse();
  }));

  it('rejects an invalid room id without calling the API', fakeAsync(() => {
    const { component } = open('/book/abc');
    http.expectNone(`${api}/rooms/abc`);
    expect(component.errorMessage()).toBe('Invalid room ID.');
    expect(component.isLoading()).toBeFalse();
  }));
});
