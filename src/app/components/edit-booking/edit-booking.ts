
import { Component, OnInit, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import {
  Booking,
  BookingDataService,
  MEAL_PLANS,
  MealCode,
  partyCount
} from '../../services/booking-data';
import { RoomDataService } from '../../services/room-data';
import { ToastService } from '../../core/services/toast';
import { dateRangeValidator, nightsBetween, todayIso } from '../../shared/validators/date-range';

@Component({
  selector: 'app-edit-booking',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './edit-booking.html',
  styleUrl: '../create-booking/create-booking.css'
})
export class EditBooking implements OnInit {

  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  private bookingService = inject(BookingDataService);
  private roomService = inject(RoomDataService);
  private toast = inject(ToastService);

  readonly mealPlans = MEAL_PLANS;
  maxGuests = 6;

  bookingId = Number(
    this.route.snapshot.paramMap.get('bookingId')
  );

  booking: Booking | null = null;

  isLoading = true;
  isSubmitting = false;
  isUpdated = false;

  errorMessage = '';
  today = todayIso();

  form = this.fb.nonNullable.group({
    checkIn: ['', Validators.required],
    checkOut: ['', Validators.required],
    adults: [1, [Validators.required, Validators.min(1)]],
    children: [0, [Validators.required, Validators.min(0)]],
    mealCode: ['BB' as MealCode],
    parking: [false]
  }, { validators: dateRangeValidator() });

  ngOnInit(): void {

    if (!Number.isInteger(this.bookingId) || this.bookingId <= 0) {
      this.errorMessage = 'Invalid booking reference.';
      this.isLoading = false;
      return;
    }

    this.bookingService.getBookingById(this.bookingId)
      .subscribe({
        next: (data) => {
          this.booking = data;

          this.form.patchValue({
            checkIn: data.reservation.stay.check_in,
            checkOut: data.reservation.stay.check_out,
            adults: Math.max(1, partyCount(data, 'adult')),
            children: partyCount(data, 'child'),
            mealCode: (data.booking_preferences?.meal?.code as MealCode) ?? 'BB',
            parking: !!data.booking_preferences?.additional_services?.parking?.required
          });

          // Room capacity limits the guest selectors
          if (data.room_id) {
            this.roomService.getRoomById(data.room_id).subscribe({
              next: room => this.maxGuests = room.room_information.occupancy.maximum_guests
            });
          }

          this.isLoading = false;
        },

        error: (error: HttpErrorResponse) => {
          this.errorMessage =
            error.error?.message ||
            'Unable to load this booking.';

          this.isLoading = false;
        }
      });
  }

  get pricePerNight(): number {
    return this.booking?.payment_summary.pricing
      .price_per_night ?? 0;
  }

  get totalNights(): number {
    const { checkIn, checkOut } = this.form.getRawValue();
    return nightsBetween(checkIn, checkOut);
  }

  get guestError(): string {
    const { adults, children } = this.form.getRawValue();
    return Number(adults) + Number(children) > this.maxGuests
      ? `This room sleeps a maximum of ${this.maxGuests} guests.`
      : '';
  }

  range(n: number, start = 0): number[] {
    return Array.from({ length: Math.max(0, n - start + 1) }, (_, i) => i + start);
  }

  get totalPrice(): number {
    return this.totalNights * this.pricePerNight;
  }

  updateBooking(): void {

    if (
      this.isSubmitting ||
      !this.booking ||
      this.booking.reservation.status !== 'confirmed'
    ) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { checkIn, checkOut } =
      this.form.getRawValue();

    if (checkIn < this.today) {
      this.errorMessage =
        'Check-in cannot be in the past.';
      return;
    }

    if (this.totalNights < 1) {
      this.errorMessage =
        'Check-out must be after check-in.';
      return;
    }

    if (this.guestError) {
      this.errorMessage = this.guestError;
      return;
    }

    if (this.form.errors?.['stayTooLong']) {
      this.errorMessage = 'Stays are limited to 30 nights.';
      return;
    }

    const { adults, children, mealCode, parking } = this.form.getRawValue();

    this.errorMessage = '';
    this.isSubmitting = true;

    this.bookingService.updateBooking(
      this.bookingId,
      {
        check_in: checkIn,
        check_out: checkOut,
        adults: Number(adults),
        children: Number(children),
        meal_code: mealCode,
        parking
      }
    )
    .pipe(finalize(() => this.isSubmitting = false))
    .subscribe({
      next: (response) => {
        this.isUpdated = true;
        this.booking = response.booking ?? this.booking;
        this.toast.success(`Booking #${this.bookingId} updated.`);
      },

      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.status === 0
          ? 'Cannot connect to the Flask server.'
          : error.error?.message ||
            'Unable to update booking.';
      }
    });
  }

}
