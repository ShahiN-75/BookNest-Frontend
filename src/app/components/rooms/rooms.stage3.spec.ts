import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { Rooms } from './rooms';
import { environment } from '../../../environments/environment';
import { addDays } from '../../shared/validators/date-range';
import { sampleRoomTypes } from '../../../testing/fixtures';

describe('Rooms – Stage 3 filter and edge-case tests', () => {
  let http: HttpTestingController;
  const api = environment.apiUrl;
  const emptyPage = { items: [], page: 1, per_page: 9, total: 0, pages: 1 };

  async function open(url = '/rooms'): Promise<Rooms> {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl(url, Rooms);
    http.expectOne(`${api}/room-types`).flush(sampleRoomTypes);
    http.expectOne(r => r.url === `${api}/rooms/search`).flush(emptyPage);
    return component;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'rooms', component: Rooms }]),
        provideHttpClient(), provideHttpClientTesting()
      ]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('does not duplicate room types when a checkbox is selected twice', async () => {
    const component = await open();
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);

    component.toggleRoomType('Suite', true);
    component.toggleRoomType('Suite', true);
    expect(component.selectedTypes()).toEqual(['Suite']);

    component.toggleRoomType('Suite', false);
    expect(component.selectedTypes()).toEqual([]);
  });

  it('adds and removes amenities without duplicate selections', async () => {
    const component = await open();
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);

    component.toggleAmenity('WiFi', true);
    component.toggleAmenity('WiFi', true);
    expect(component.selectedAmenities()).toEqual(['WiFi']);

    component.toggleAmenity('WiFi', false);
    expect(component.selectedAmenities()).toEqual([]);
  });

  it('rejects partial, past, reversed and overlong date ranges', async () => {
    const component = await open();
    const tomorrow = addDays(component.today, 1);

    component.form.patchValue({ checkIn: '', checkOut: '' }, { emitEvent: false });
    expect(component.dateError).toBe('');

    component.form.patchValue({ checkIn: tomorrow, checkOut: '' }, { emitEvent: false });
    expect(component.dateError).toContain('both');

    component.form.patchValue({ checkIn: addDays(component.today, -1), checkOut: tomorrow }, { emitEvent: false });
    expect(component.dateError).toContain('past');

    component.form.patchValue({ checkIn: tomorrow, checkOut: tomorrow }, { emitEvent: false });
    expect(component.dateError).toContain('after check-in');

    component.form.patchValue({ checkIn: tomorrow, checkOut: addDays(tomorrow, 31) }, { emitEvent: false });
    expect(component.dateError).toContain('30 nights');

    component.form.patchValue({ checkIn: tomorrow, checkOut: addDays(tomorrow, 2) }, { emitEvent: false });
    expect(component.dateError).toBe('');
  });

  it('reports negative prices and a reversed price range', async () => {
    const component = await open();
    component.form.patchValue({ minPrice: -1, maxPrice: null }, { emitEvent: false });
    expect(component.priceError).toContain('negative');

    component.form.patchValue({ minPrice: 100, maxPrice: 50 }, { emitEvent: false });
    expect(component.priceError).toContain('above');

    component.form.patchValue({ minPrice: 50, maxPrice: 100 }, { emitEvent: false });
    expect(component.priceError).toBe('');
  });

  it('removes a single selected room type and amenity', async () => {
    const component = await open();
    component.selectedTypes.set(['Suite', 'Standard Double']);
    component.selectedAmenities.set(['WiFi', 'Parking']);
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);

    component.removeFilter({ key: 'roomType', value: 'Suite' });
    component.removeFilter({ key: 'amenity', value: 'WiFi' });

    expect(component.selectedTypes()).toEqual(['Standard Double']);
    expect(component.selectedAmenities()).toEqual(['Parking']);
    expect(navigate).toHaveBeenCalled();
  });

  it('removes the date and search chips without leaving stale form values', async () => {
    const component = await open();
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    component.form.patchValue({
      checkIn: addDays(component.today, 1),
      checkOut: addDays(component.today, 3), q: 'quiet'
    }, { emitEvent: false });

    component.removeFilter({ key: 'dates' });
    component.removeFilter({ key: 'q' });

    expect(component.form.controls.checkIn.value).toBe('');
    expect(component.form.controls.checkOut.value).toBe('');
    expect(component.form.controls.q.value).toBe('');
  });

  it('clears both checkbox selections and resets URL filters', async () => {
    const component = await open();
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    component.selectedTypes.set(['Suite']);
    component.selectedAmenities.set(['WiFi']);

    component.clearFilters();

    expect(component.selectedTypes()).toEqual([]);
    expect(component.selectedAmenities()).toEqual([]);
    expect(navigate.calls.mostRecent().args[1]?.queryParams).toEqual({});
  });

  it('moves check-out forward if check-in becomes later', async () => {
    const component = await open();
    const checkIn = addDays(component.today, 5);
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    component.form.patchValue({ checkIn, checkOut: addDays(component.today, 2) }, { emitEvent: false });

    component.onCheckInChange();

    expect(component.form.controls.checkOut.value).toBe(addDays(checkIn, 1));
    expect(component.minCheckOut).toBe(addDays(checkIn, 1));
  });

  it('carries selected dates and guest count to the booking link', async () => {
    const component = await open();
    component.currentFilters.set({
      checkIn: '2030-03-01', checkOut: '2030-03-04', guests: 3
    });

    expect(component.bookingQueryParams()).toEqual({
      checkIn: '2030-03-01', checkOut: '2030-03-04', guests: 3
    });
  });

  it('handles an unavailable room-types endpoint without aborting room search', async () => {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/rooms', Rooms);
    http.expectOne(`${api}/room-types`)
      .flush({ message: 'offline' }, { status: 503, statusText: 'Unavailable' });
    http.expectOne(r => r.url === `${api}/rooms/search`).flush(emptyPage);

    expect(component.roomTypes()).toEqual([]);
    expect(component.isLoading()).toBeFalse();
  });
});
