import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { Rooms } from './rooms';
import { environment } from '../../../environments/environment';
import { sampleRoom, sampleRoomTypes } from '../../../testing/fixtures';

describe('Rooms', () => {
  let http: HttpTestingController;
  const api = environment.apiUrl;

  async function open(url: string): Promise<{ component: Rooms; harness: RouterTestingHarness }> {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl(url, Rooms);

    http.expectOne(`${api}/room-types`).flush(sampleRoomTypes);
    return { component, harness };
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'rooms', component: Rooms }]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the filters from the URL and sends them to the search API', async () => {
    const { component, harness } = await open(
      '/rooms?room_type=Suite&room_type=Standard%20Double&amenities=WiFi&min_price=50&guests=2&sort=price_desc&page=2'
    );

    const req = http.expectOne(r => r.url === `${api}/rooms/search`);
    expect(req.request.params.getAll('room_type')).toEqual(['Suite', 'Standard Double']);
    expect(req.request.params.getAll('amenities')).toEqual(['WiFi']);
    expect(req.request.params.get('min_price')).toBe('50');
    expect(req.request.params.get('guests')).toBe('2');
    expect(req.request.params.get('sort')).toBe('price_desc');
    expect(req.request.params.get('page')).toBe('2');

    req.flush({ items: [sampleRoom()], page: 2, per_page: 9, total: 10, pages: 2 });
    harness.detectChanges();

    // The form and checkboxes mirror the URL
    expect(component.selectedTypes()).toEqual(['Suite', 'Standard Double']);
    expect(component.form.controls.sort.value).toBe('price_desc');
    expect(component.activeFilters().map(chip => chip.label))
      .toEqual(['2+ guests', 'From £50', 'Suite', 'Standard Double', 'WiFi']);

    const cards = (harness.routeNativeElement as HTMLElement).querySelectorAll('.room-card');
    expect(cards.length).toBe(1);
  });

  it('ignores an unknown sort value', async () => {
    const { component } = await open('/rooms?sort=cheapest');
    const req = http.expectOne(r => r.url === `${api}/rooms/search`);
    expect(req.request.params.get('sort')).toBe('room_number');
    req.flush({ items: [], page: 1, per_page: 9, total: 0, pages: 1 });
    expect(component.form.controls.sort.value).toBe('room_number');
  });

  it('ticking a room type updates the URL and resets the page', async () => {
    const { component } = await open('/rooms?page=3');
    http.expectOne(r => r.url === `${api}/rooms/search`)
      .flush({ items: [], page: 3, per_page: 9, total: 0, pages: 1 });

    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    component.toggleRoomType('Suite', true);

    const extras = navigate.calls.mostRecent().args[1]!;
    expect(extras.queryParams!['room_type']).toEqual(['Suite']);
    expect(extras.queryParams!['page']).toBeNull();
    expect(extras.queryParamsHandling).toBe('merge');
  });

  it('does not search while the price range is invalid', async () => {
    const { component } = await open('/rooms');
    http.expectOne(r => r.url === `${api}/rooms/search`)
      .flush({ items: [], page: 1, per_page: 9, total: 0, pages: 1 });

    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    component.form.patchValue({ minPrice: 300, maxPrice: 100 }, { emitEvent: false });
    component.toggleAmenity('WiFi', true);

    expect(component.priceError).toBe('Minimum price is above the maximum price.');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('shows the server message when the search fails', async () => {
    const { component, harness } = await open('/rooms');
    http.expectOne(r => r.url === `${api}/rooms/search`)
      .flush({ message: 'Invalid min price' }, { status: 400, statusText: 'Bad Request' });
    harness.detectChanges();

    expect(component.errorMessage()).toBe('Invalid min price');
    expect(component.isLoading()).toBeFalse();
  });
});
