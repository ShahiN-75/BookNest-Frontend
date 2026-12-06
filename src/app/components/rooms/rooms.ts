import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Params, Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, map, of, switchMap, tap } from 'rxjs';

import {
  Room,
  RoomDataService,
  RoomSearchFilters,
  RoomSort,
  RoomTypeSummary
} from '../../services/room-data';
import { Paginated } from '../../shared/models/paginated';
import { Pagination } from '../../shared/components/pagination/pagination';
import { StarRating } from '../../shared/components/star-rating/star-rating';
import { RoomImagePipe } from '../../shared/pipes/room-image-pipe';
import { addDays, nightsBetween, todayIso } from '../../shared/validators/date-range';
import { apiErrorMessage } from '../../core/services/api-error';

export const SORT_OPTIONS: { value: RoomSort; label: string }[] = [
  { value: 'room_number', label: 'Room number' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'rating_desc', label: 'Guest rating' },
  { value: 'capacity_desc', label: 'Most guests' }
];

const PAGE_SIZE = 9;

/**
 * Room search page.
 *
 * The URL querystring is the single source of truth for the filters, so a
 * search can be bookmarked, shared, and restored with the back button.
 * Every change to the URL triggers one call to GET /rooms/search
 * (switchMap cancels any request that is still running).
 */
@Component({
  selector: 'app-rooms',
  imports: [ReactiveFormsModule, RouterLink, Pagination, StarRating, RoomImagePipe],
  templateUrl: './rooms.html',
  styleUrl: './rooms.css'
})
export class Rooms implements OnInit {

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private roomService = inject(RoomDataService);
  private fb = inject(FormBuilder);
  private destroyRef = inject(DestroyRef);

  readonly sortOptions = SORT_OPTIONS;
  readonly today = todayIso();

  // Filter options loaded from GET /room-types
  readonly roomTypes = signal<RoomTypeSummary[]>([]);
  readonly amenities = signal<string[]>([]);

  // Checkbox selections (multi-valued filters)
  readonly selectedTypes = signal<string[]>([]);
  readonly selectedAmenities = signal<string[]>([]);

  readonly result = signal<Paginated<Room> | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');
  readonly filtersOpen = signal(false);

  readonly rooms = computed(() => this.result()?.items ?? []);
  readonly currentFilters = signal<RoomSearchFilters>({});

  readonly form = this.fb.group({
    checkIn: [''],
    checkOut: [''],
    guests: [null as number | null],
    minPrice: [null as number | null],
    maxPrice: [null as number | null],
    q: [''],
    sort: ['room_number' as RoomSort]
  });

  // Labels for the "active filters" chips
  readonly activeFilters = computed(() => {
    const f = this.currentFilters();
    const chips: { key: string; label: string; value?: string }[] = [];

    if (f.checkIn && f.checkOut) {
      chips.push({ key: 'dates', label: `${f.checkIn} → ${f.checkOut}` });
    }
    if (f.guests) {
      chips.push({ key: 'guests', label: `${f.guests}+ guests` });
    }
    if (f.minPrice !== null && f.minPrice !== undefined) {
      chips.push({ key: 'minPrice', label: `From £${f.minPrice}` });
    }
    if (f.maxPrice !== null && f.maxPrice !== undefined) {
      chips.push({ key: 'maxPrice', label: `Up to £${f.maxPrice}` });
    }
    if (f.q) {
      chips.push({ key: 'q', label: `"${f.q}"` });
    }
    for (const type of f.roomTypes ?? []) {
      chips.push({ key: 'roomType', label: type, value: type });
    }
    for (const amenity of f.amenities ?? []) {
      chips.push({ key: 'amenity', label: amenity, value: amenity });
    }

    return chips;
  });

  readonly stayNights = computed(() => {
    const f = this.currentFilters();
    return f.checkIn && f.checkOut ? nightsBetween(f.checkIn, f.checkOut) : 0;
  });

  ngOnInit(): void {

    this.roomService.getRoomTypes()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: data => {
          this.roomTypes.set(data.room_types);
          this.amenities.set(data.amenities);
        },
        error: () => this.roomTypes.set([])
      });

    // URL -> form -> API
    this.route.queryParamMap
      .pipe(
        map(params => this.parseFilters(params)),
        tap(filters => {
          this.currentFilters.set(filters);
          this.syncFormWithFilters(filters);
          this.isLoading.set(true);
          this.errorMessage.set('');
        }),
        switchMap(filters =>
          this.roomService.searchRooms(filters).pipe(
            catchError(error => {
              this.errorMessage.set(apiErrorMessage(error, 'Unable to search rooms. Please try again.'));
              return of(null);
            })
          )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(result => {
        this.result.set(result);
        this.isLoading.set(false);
      });

    // Typing in the form updates the URL after a short pause
    this.form.valueChanges
      .pipe(debounceTime(450), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.applyFilters());
  }

  // ---- Filter actions ----------------------------------------------------

  toggleRoomType(type: string, checked: boolean): void {
    this.selectedTypes.update(list =>
      checked ? [...new Set([...list, type])] : list.filter(t => t !== type)
    );
    this.applyFilters();
  }

  toggleAmenity(amenity: string, checked: boolean): void {
    this.selectedAmenities.update(list =>
      checked ? [...new Set([...list, amenity])] : list.filter(a => a !== amenity)
    );
    this.applyFilters();
  }

  removeFilter(chip: { key: string; value?: string }): void {
    switch (chip.key) {
      case 'dates':
        this.form.patchValue({ checkIn: '', checkOut: '' }, { emitEvent: false });
        break;
      case 'roomType':
        this.selectedTypes.update(list => list.filter(t => t !== chip.value));
        break;
      case 'amenity':
        this.selectedAmenities.update(list => list.filter(a => a !== chip.value));
        break;
      default:
        this.form.patchValue({ [chip.key]: chip.key === 'q' ? '' : null }, { emitEvent: false });
    }

    this.applyFilters();
  }

  clearFilters(): void {
    this.selectedTypes.set([]);
    this.selectedAmenities.set([]);
    void this.router.navigate([], { relativeTo: this.route, queryParams: {} });
  }

  goToPage(page: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page },
      queryParamsHandling: 'merge'
    });

    document.getElementById('results-heading')?.scrollIntoView({ behavior: 'smooth' });
  }

  // When check-in moves past check-out, move check-out to the next day
  onCheckInChange(): void {
    const { checkIn, checkOut } = this.form.getRawValue();

    if (checkIn && (!checkOut || checkOut <= checkIn)) {
      this.form.patchValue({ checkOut: addDays(checkIn, 1) });
    }
  }

  get minCheckOut(): string {
    const checkIn = this.form.controls.checkIn.value;
    return checkIn ? addDays(checkIn, 1) : addDays(this.today, 1);
  }

  get dateError(): string {
    const { checkIn, checkOut } = this.form.getRawValue();

    if (!checkIn && !checkOut) {
      return '';
    }
    if (!checkIn || !checkOut) {
      return 'Choose both a check-in and a check-out date.';
    }
    if (checkIn < this.today) {
      return 'Check-in cannot be in the past.';
    }
    if (checkOut <= checkIn) {
      return 'Check-out must be after check-in.';
    }
    if (nightsBetween(checkIn, checkOut) > 30) {
      return 'Stays are limited to 30 nights.';
    }
    return '';
  }

  get priceError(): string {
    const { minPrice, maxPrice } = this.form.getRawValue();

    if ((minPrice !== null && minPrice < 0) || (maxPrice !== null && maxPrice < 0)) {
      return 'Prices cannot be negative.';
    }
    if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
      return 'Minimum price is above the maximum price.';
    }
    return '';
  }

  // Query params to carry the guest's dates through to the room page
  bookingQueryParams(): Params {
    const f = this.currentFilters();
    return {
      checkIn: f.checkIn || null,
      checkOut: f.checkOut || null,
      guests: f.guests || null
    };
  }

  // ---- URL <-> filters ---------------------------------------------------

  private applyFilters(): void {
    if (this.dateError || this.priceError) {
      return;
    }

    const value = this.form.getRawValue();
    const datesSet = !!(value.checkIn && value.checkOut);

    const queryParams: Params = {
      room_type: this.selectedTypes().length ? this.selectedTypes() : null,
      amenities: this.selectedAmenities().length ? this.selectedAmenities() : null,
      check_in: datesSet ? value.checkIn : null,
      check_out: datesSet ? value.checkOut : null,
      guests: value.guests || null,
      min_price: value.minPrice ?? null,
      max_price: value.maxPrice ?? null,
      q: value.q?.trim() || null,
      sort: value.sort && value.sort !== 'room_number' ? value.sort : null,
      page: null
    };

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge'
    });
  }

  private parseFilters(params: ParamMap): RoomSearchFilters {
    const number = (key: string): number | null => {
      const raw = params.get(key);
      const value = raw === null || raw === '' ? NaN : Number(raw);
      return Number.isFinite(value) ? value : null;
    };

    const sort = params.get('sort') as RoomSort | null;

    return {
      roomTypes: params.getAll('room_type'),
      amenities: params.getAll('amenities'),
      checkIn: params.get('check_in'),
      checkOut: params.get('check_out'),
      guests: number('guests'),
      minPrice: number('min_price'),
      maxPrice: number('max_price'),
      q: params.get('q'),
      sort: SORT_OPTIONS.some(option => option.value === sort) ? sort! : 'room_number',
      page: Math.max(1, number('page') ?? 1),
      perPage: PAGE_SIZE
    };
  }

  private syncFormWithFilters(filters: RoomSearchFilters): void {
    this.selectedTypes.set(filters.roomTypes ?? []);
    this.selectedAmenities.set(filters.amenities ?? []);

    this.form.patchValue({
      checkIn: filters.checkIn ?? '',
      checkOut: filters.checkOut ?? '',
      guests: filters.guests ?? null,
      minPrice: filters.minPrice ?? null,
      maxPrice: filters.maxPrice ?? null,
      q: filters.q ?? '',
      sort: filters.sort ?? 'room_number'
    }, { emitEvent: false });
  }
}
