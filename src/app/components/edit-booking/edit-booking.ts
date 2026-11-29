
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
  BookingDataService
} from '../../services/booking-data';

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

  bookingId = Number(
    this.route.snapshot.paramMap.get('bookingId')
  );

  booking: Booking | null = null;

  isLoading = true;
  isSubmitting = false;
  isUpdated = false;

  errorMessage = '';
  today = this.getToday();

  form = this.fb.nonNullable.group({
    checkIn: ['', Validators.required],
    checkOut: ['', Validators.required]
  });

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
            checkOut: data.reservation.stay.check_out
          });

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

    const { checkIn, checkOut } =
      this.form.getRawValue();

    if (!checkIn || !checkOut) {
      return 0;
    }

    const start = Date.parse(`${checkIn}T00:00:00Z`);
    const end = Date.parse(`${checkOut}T00:00:00Z`);

    if (!Number.isFinite(start) || !Number.isFinite(end)) {
      return 0;
    }

    return Math.max(
      0,
      Math.round((end - start) / 86400000)
    );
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

    if (this.pricePerNight <= 0) {
      this.errorMessage =
        'Booking price is unavailable.';
      return;
    }

    this.errorMessage = '';
    this.isSubmitting = true;

    this.bookingService.updateBooking(
      this.bookingId,
      {
        check_in: checkIn,
        check_out: checkOut,
        price_per_night: this.pricePerNight
      }
    )
    .pipe(finalize(() => this.isSubmitting = false))
    .subscribe({
      next: () => {
        this.isUpdated = true;
      },

      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.status === 0
          ? 'Cannot connect to the Flask server.'
          : error.error?.message ||
            'Unable to update booking.';
      }
    });
  }

  private getToday(): string {

    const date = new Date();

    const year = date.getFullYear();
    const month = String(
      date.getMonth() + 1
    ).padStart(2, '0');

    const day = String(
      date.getDate()
    ).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

}
