import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';

import { Home } from './home';
import { environment } from '../../../environments/environment';
import { sampleRoom, sampleRoomTypes } from '../../../testing/fixtures';
import { addDays, todayIso } from '../../shared/validators/date-range';

describe('Home', () => {
  let fixture: ComponentFixture<Home>;
  let component: Home;
  let http: HttpTestingController;
  const api = environment.apiUrl;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function flushInitialRequests(): void {
    const featured = http.expectOne(r => r.url === `${api}/rooms/search`);
    expect(featured.request.params.get('sort')).toBe('rating_desc');
    expect(featured.request.params.get('per_page')).toBe('3');
    featured.flush({ items: [sampleRoom(), sampleRoom({ room_id: 102, room_number: '102' })],
      page: 1, per_page: 3, total: 2, pages: 1 });

    http.expectOne(`${api}/room-types`).flush(sampleRoomTypes);
    fixture.detectChanges();
  }

  it('shows the top-rated rooms', () => {
    flushInitialRequests();
    const cards = (fixture.nativeElement as HTMLElement).querySelectorAll('.bn-room-card');
    expect(cards.length).toBe(2);
    expect(component.roomTypes().length).toBe(2);
  });

  it('searches with the chosen dates and guests', () => {
    flushInitialRequests();
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    const checkIn = addDays(todayIso(), 7);

    component.searchForm.setValue({ checkIn, checkOut: addDays(checkIn, 2), roomType: 'Suite', guests: 3 });
    component.search();

    expect(navigate).toHaveBeenCalledWith(['/rooms'], {
      queryParams: { check_in: checkIn, check_out: addDays(checkIn, 2), room_type: 'Suite', guests: 3 }
    });
  });

  it('blocks a search with check-out before check-in', () => {
    flushInitialRequests();
    const navigate = spyOn(TestBed.inject(Router), 'navigate');
    const checkIn = addDays(todayIso(), 7);

    component.searchForm.patchValue({ checkIn, checkOut: checkIn });
    component.search();

    expect(component.dateError).toBe('Check-out must be after check-in.');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('moves check-out forward when check-in passes it', () => {
    flushInitialRequests();
    const checkIn = addDays(todayIso(), 20);
    component.searchForm.controls.checkIn.setValue(checkIn);
    component.onCheckInChange();
    expect(component.searchForm.controls.checkOut.value).toBe(addDays(checkIn, 1));
  });
});
