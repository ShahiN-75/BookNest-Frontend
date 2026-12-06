import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, debounceTime, filter, finalize, of, switchMap, tap } from 'rxjs';

import { Room, RoomAvailability, RoomDataService } from '../../services/room-data';
import { Booking, BookingDataService, MEAL_PLANS, MealCode, mealLabel } from '../../services/booking-data';
import { AuthService } from '../../services/auth';
import { ToastService } from '../../core/services/toast';
import { apiErrorMessage } from '../../core/services/api-error';
import { RoomImagePipe } from '../../shared/pipes/room-image-pipe';
import { addDays, dateRangeValidator, nightsBetween, todayIso } from '../../shared/validators/date-range';

/**
 * Booking form: dates, guests, meal plan and parking.
 *
 * Availability and the total price are confirmed by the API before the
 * booking can be submitted. The server sets the booking reference and
 * the nightly rate, so the price shown here cannot be tampered with.
 */
@Component({
  selector: 'app-create-booking',
  imports: [ReactiveFormsModule, RouterLink, RoomImagePipe],
  templateUrl: './create-booking.html',
  styleUrl: './create-booking.css'
})
export class CreateBooking implements OnInit {

  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  private roomService = inject(RoomDataService);
  private bookingService = inject(BookingDataService);
  private toast = inject(ToastService);
  private destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);

  readonly roomId = Number(this.route.snapshot.paramMap.get('roomId'));
  readonly today = todayIso();
  readonly mealPlans = MEAL_PLANS;
  readonly mealLabel = mealLabel;

  readonly room = signal<Room | null>(null);
  readonly isLoading = signal(true);
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal('');

  readonly availability = signal<RoomAvailability | null>(null);
  readonly checking = signal(false);

  readonly createdBooking = signal<Booking | null>(null);

  readonly maxGuests = computed(
    () => this.room()?.room_information.occupancy.maximum_guests ?? 1
  );

  private query = this.route.snapshot.queryParamMap;

  readonly form = this.fb.nonNullable.group({
    checkIn: [this.query.get('checkIn') ?? '', Validators.required],
    checkOut: [this.query.get('checkOut') ?? '', Validators.required],
    adults: [Math.max(1, Number(this.query.get('guests')) || 1), [Validators.required, Validators.min(1)]],
    children: [0, [Validators.required, Validators.min(0)]],
    mealCode: ['BB' as MealCode],
    parking: [false]
  }, { validators: dateRangeValidator() });

  ngOnInit(): void {

    if (!Number.isInteger(this.roomId) || this.roomId <= 0) {
      this.errorMessage.set('Invalid room ID.');
      this.isLoading.set(false);
      return;
    }

    this.roomService.getRoomById(this.roomId).subscribe({
      next: room => {
        this.room.set(room);
        this.isLoading.set(false);

        const adults = this.form.controls.adults;
        adults.setValue(Math.min(adults.value, room.room_information.occupancy.maximum_guests));
        this.form.updateValueAndValidity();
      },
      error: error => {
        this.errorMessage.set(apiErrorMessage(error, 'Unable to load room information.'));
        this.isLoading.set(false);
      }
    });

    // Ask the API whether the room is free each time the dates change
    this.form.valueChanges
      .pipe(
        debounceTime(300),
        tap(() => this.availability.set(null)),
        filter(() => this.datesAreValid()),
        tap(() => this.checking.set(true)),
        switchMap(() => {
          const { checkIn, checkOut } = this.form.getRawValue();
          return this.roomService.checkAvailability(this.roomId, checkIn, checkOut).pipe(
            catchError(() => of(null))
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(result => {
        this.availability.set(result);
        this.checking.set(false);
      });
  }

  get minCheckOut(): string {
    const checkIn = this.form.controls.checkIn.value;
    return checkIn ? addDays(checkIn, 1) : addDays(this.today, 1);
  }

  get nights(): number {
    const { checkIn, checkOut } = this.form.getRawValue();
    return nightsBetween(checkIn, checkOut);
  }

  get pricePerNight(): number {
    return this.availability()?.price_per_night ?? this.room()?.price_per_night ?? 0;
  }

  get totalPrice(): number {
    return this.availability()?.total_price ?? this.nights * this.pricePerNight;
  }

  get totalGuests(): number {
    const { adults, children } = this.form.getRawValue();
    return (Number(adults) || 0) + (Number(children) || 0);
  }

  get guestError(): string {
    if (this.form.controls.adults.value < 1) {
      return 'At least one adult is required.';
    }
    if (this.totalGuests > this.maxGuests()) {
      return `This room sleeps a maximum of ${this.maxGuests()} guests.`;
    }
    return '';
  }

  get dateError(): string {
    const errors = this.form.errors;

    if (errors?.['pastCheckIn']) { return 'Check-in cannot be in the past.'; }
    if (errors?.['checkOutBeforeCheckIn']) { return 'Check-out must be after check-in.'; }
    if (errors?.['stayTooLong']) { return 'Stays are limited to 30 nights.'; }
    return '';
  }

  get canSubmit(): boolean {
    return this.form.valid
      && !this.guestError
      && !!this.availability()?.available
      && !this.checking()
      && !this.isSubmitting();
  }

  range(n: number, start = 0): number[] {
    return Array.from({ length: Math.max(0, n - start + 1) }, (_, i) => i + start);
  }

  onCheckInChange(): void {
    const { checkIn, checkOut } = this.form.getRawValue();

    if (checkIn && (!checkOut || checkOut <= checkIn)) {
      this.form.controls.checkOut.setValue(addDays(checkIn, 1));
    }
  }

  submitBooking(): void {

    this.form.markAllAsTouched();

    if (!this.canSubmit) {
      this.errorMessage.set(
        this.dateError || this.guestError || this.availability()?.reason || 'Please complete the booking details.'
      );
      return;
    }

    const value = this.form.getRawValue();

    this.errorMessage.set('');
    this.isSubmitting.set(true);

    this.bookingService.createBooking({
      room_id: this.roomId,
      check_in: value.checkIn,
      check_out: value.checkOut,
      adults: Number(value.adults),
      children: Number(value.children),
      meal_code: value.mealCode,
      parking: value.parking
    })
    .pipe(finalize(() => this.isSubmitting.set(false)))
    .subscribe({
      next: response => {
        this.createdBooking.set(response.booking);
        this.toast.success(`Booking #${response.booking.booking_id} confirmed.`);
        window.scrollTo({ top: 0 });
      },
      error: error => {
        this.errorMessage.set(apiErrorMessage(error, 'Unable to create booking. Please try again.'));
      }
    });
  }

  private datesAreValid(): boolean {
    const { checkIn, checkOut } = this.form.getRawValue();
    return !!checkIn && !!checkOut && !this.form.errors;
  }
}
