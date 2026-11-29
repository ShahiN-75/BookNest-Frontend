
import { Component, OnInit, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import {
  ActivatedRoute,
  RouterLink
} from '@angular/router';

import { finalize } from 'rxjs';

import {
  Room,
  RoomDataService
} from '../../services/room-data';

import {
  BookingDataService
} from '../../services/booking-data';

import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-create-booking',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './create-booking.html',
  styleUrl: './create-booking.css'
})
export class CreateBooking implements OnInit {

  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);

  private roomService = inject(RoomDataService);
  private bookingService = inject(BookingDataService);
  private auth = inject(AuthService);

  roomId = Number(
    this.route.snapshot.paramMap.get('roomId')
  );

  room: Room | null = null;

  isLoading = true;
  isSubmitting = false;

  errorMessage = '';
  createdBookingId: number | null = null;

  today = this.getToday();

  form = this.fb.nonNullable.group({
    checkIn: ['', Validators.required],
    checkOut: ['', Validators.required]
  });

  ngOnInit(): void {

    if (!Number.isInteger(this.roomId) || this.roomId <= 0) {
      this.errorMessage = 'Invalid room ID.';
      this.isLoading = false;
      return;
    }

    this.roomService.getRoomById(this.roomId)
      .subscribe({
        next: (data) => {
          this.room = data;
          this.isLoading = false;
        },
        error: () => {
          this.errorMessage = 'Unable to load room information.';
          this.isLoading = false;
        }
      });
  }

  get pricePerNight(): number {
    return this.room?.pricing.rate_plans[0]
      ?.rate_details.base_price_per_night ?? 0;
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

  submitBooking(): void {

    if (this.form.invalid || !this.room) {
      this.form.markAllAsTouched();
      return;
    }

    const { checkIn, checkOut } =
      this.form.getRawValue();

    if (checkIn < this.today) {
      this.errorMessage = 'Check-in cannot be in the past.';
      return;
    }

    if (this.totalNights < 1) {
      this.errorMessage =
        'Check-out must be after check-in.';
      return;
    }

    if (
      this.room.room_management.availability.current_status
      !== 'available'
    ) {
      this.errorMessage =
        'This room is currently unavailable.';
      return;
    }

    if (this.pricePerNight <= 0) {
      this.errorMessage = 'Room price is unavailable.';
      return;
    }

    const user = this.auth.currentUser();

    if (!user || !this.auth.isLoggedIn()) {
      this.errorMessage = 'Please log in to book a room.';
      return;
    }

    this.errorMessage = '';
    this.isSubmitting = true;

    // Temporary numeric booking ID for the existing Flask API
    const bookingId =
      100000000 +
      (
        crypto.getRandomValues(new Uint32Array(1))[0]
        % 900000000
      );

    this.bookingService.createBooking({
      booking_id: bookingId,
      user_id: user.user_id,
      room_id: this.room.room_id,
      check_in: checkIn,
      check_out: checkOut,
      price_per_night: this.pricePerNight
    })
    .pipe(finalize(() => this.isSubmitting = false))
    .subscribe({
      next: (response) => {
        this.createdBookingId = response.booking.booking_id;
      },

      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.status === 0
          ? 'Cannot connect to the Flask server.'
          : error.error?.message ||
            'Unable to create booking. Please try again.';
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
