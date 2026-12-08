import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { RoomDataService } from './room-data';
import { environment } from '../../environments/environment';

describe('RoomDataService', () => {
  let service: RoomDataService;
  let http: HttpTestingController;
  const api = environment.apiUrl;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(RoomDataService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends every search filter to /rooms/search, with multi-valued keys repeated', () => {
    service.searchRooms({
      roomTypes: ['Suite', 'Family Room'],
      amenities: ['WiFi'],
      minPrice: 50,
      maxPrice: 200,
      guests: 2,
      checkIn: '2030-01-10',
      checkOut: '2030-01-12',
      q: '  sea view ',
      sort: 'price_asc',
      page: 2,
      perPage: 9
    }).subscribe();

    const req = http.expectOne(r => r.url === `${api}/rooms/search`);
    const params = req.request.params;

    expect(req.request.method).toBe('GET');
    expect(params.getAll('room_type')).toEqual(['Suite', 'Family Room']);
    expect(params.getAll('amenities')).toEqual(['WiFi']);
    expect(params.get('min_price')).toBe('50');
    expect(params.get('max_price')).toBe('200');
    expect(params.get('guests')).toBe('2');
    expect(params.get('check_in')).toBe('2030-01-10');
    expect(params.get('check_out')).toBe('2030-01-12');
    expect(params.get('q')).toBe('sea view');
    expect(params.get('sort')).toBe('price_asc');
    expect(params.get('page')).toBe('2');
    expect(params.get('per_page')).toBe('9');

    req.flush({ items: [], page: 2, per_page: 9, total: 0, pages: 1 });
  });

  it('leaves empty filters out of the querystring', () => {
    const params = RoomDataService.toParams({ minPrice: null, q: '   ', roomTypes: [] });
    expect(params.keys()).toEqual([]);
  });

  it('keeps a zero minimum price', () => {
    expect(RoomDataService.toParams({ minPrice: 0 }).get('min_price')).toBe('0');
  });

  it('checks availability for the chosen dates', () => {
    service.checkAvailability(101, '2030-02-01', '2030-02-04', 55).subscribe(result => {
      expect(result.available).toBeTrue();
    });

    const req = http.expectOne(r => r.url === `${api}/rooms/101/availability`);
    expect(req.request.params.get('check_in')).toBe('2030-02-01');
    expect(req.request.params.get('check_out')).toBe('2030-02-04');
    expect(req.request.params.get('ignore_booking_id')).toBe('55');

    req.flush({ room_id: 101, available: true, room_status: 'available', price_per_night: 90,
      maximum_guests: 2, booked_ranges: [] });
  });

  it('requests room types only once and shares the result', () => {
    service.getRoomTypes().subscribe();
    service.getRoomTypes().subscribe();

    http.expectOne(`${api}/room-types`).flush({ room_types: [], amenities: ['WiFi'] });

    let cached: string[] = [];
    service.getRoomTypes().subscribe(data => (cached = data.amenities));
    http.expectNone(`${api}/room-types`);
    expect(cached).toEqual(['WiFi']);
  });

  it('does not add the token itself (the interceptor does that)', () => {
    service.getRoomById(101).subscribe();
    const req = http.expectOne(`${api}/rooms/101`);
    expect(req.request.headers.has('x-access-token')).toBeFalse();
    req.flush({});
  });
});
