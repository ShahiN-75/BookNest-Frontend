import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { RoomDetails } from './room-details';
import { environment } from '../../../environments/environment';
import { sampleRoom } from '../../../testing/fixtures';
import { addDays, todayIso } from '../../shared/validators/date-range';

describe('RoomDetails', () => {
  let http: HttpTestingController;
  const api = environment.apiUrl;
  const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  beforeEach(() => {
    sessionStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'rooms/:id', component: RoomDetails }]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  // The page includes the reviews section, which loads its own data
  function flushReviews(): void {
    for (const req of http.match(r => r.url === `${api}/rooms/101/reviews`)) {
      req.flush({ room_id: 101, total_reviews: 0, reviews: [], page: 1, per_page: 5, total: 0, pages: 1,
        summary: { average_overall: null, average_cleanliness: null, average_comfort: null,
          average_service: null, rating_breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } } });
    }
  }

  it('loads the room and checks availability for dates passed from the search page', async () => {
    const checkIn = addDays(todayIso(), 10);
    const checkOut = addDays(checkIn, 3);

    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl(
      `/rooms/101?checkIn=${checkIn}&checkOut=${checkOut}&guests=5`, RoomDetails
    );

    http.expectOne(`${api}/rooms/101`).flush(sampleRoom());
    harness.detectChanges();
    flushReviews();

    expect(component.room()?.room_number).toBe('101');
    // Guests are capped at the room's capacity
    expect(component.stayForm.controls.guests.value).toBe(2);
    expect(component.nights).toBe(3);

    await wait(400);
    const availability = http.expectOne(r => r.url === `${api}/rooms/101/availability`);
    expect(availability.request.params.get('check_in')).toBe(checkIn);
    expect(availability.request.params.get('check_out')).toBe(checkOut);
    availability.flush({ room_id: 101, available: true, room_status: 'available', price_per_night: 75,
      maximum_guests: 2, booked_ranges: [], total_nights: 3, total_price: 225 });
    harness.detectChanges();
    flushReviews();

    expect(component.availability()?.total_price).toBe(225);
  });

  it('carries the stay details to the booking page', async () => {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/rooms/101', RoomDetails);
    http.expectOne(`${api}/rooms/101`).flush(sampleRoom());
    harness.detectChanges();
    flushReviews();

    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    const checkIn = addDays(todayIso(), 4);
    component.stayForm.setValue({ checkIn, checkOut: addDays(checkIn, 1), guests: 2 }, { emitEvent: false });
    component.continueToBooking();

    expect(navigate).toHaveBeenCalledWith(['/book', 101], {
      queryParams: { checkIn, checkOut: addDays(checkIn, 1), guests: 2 }
    });
  });

  it('shows a friendly message for a room that does not exist', async () => {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/rooms/999', RoomDetails);
    http.expectOne(`${api}/rooms/999`).flush({ message: 'Room not found' }, { status: 404, statusText: 'Not Found' });
    harness.detectChanges();

    expect(component.errorMessage()).toBe('This room does not exist.');
  });

  it('rejects an invalid room id without calling the API', async () => {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/rooms/abc', RoomDetails);
    expect(component.errorMessage()).toBe('Invalid room ID.');
  });
});
