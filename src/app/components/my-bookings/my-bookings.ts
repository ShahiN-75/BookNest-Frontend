
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';

import {
  Booking,
  BookingDataService
} from '../../services/booking-data';

@Component({
  selector: 'app-my-bookings',
  imports: [RouterLink],
  templateUrl: './my-bookings.html',
  styleUrl: './my-bookings.css'
})
export class MyBookings implements OnInit {

  private bookingService = inject(BookingDataService);

  bookings: Booking[] = [];

  isLoading = true;
  cancellingBookingId: number | null = null;

  errorMessage = '';
  successMessage = '';

  ngOnInit(): void {
    this.loadBookings();
  }

  // Retrieve the customer's reservations
  loadBookings(): void {

    this.isLoading = true;
    this.errorMessage = '';

    this.bookingService.getMyBookings().subscribe({
      next: (data) => {
        this.bookings = data;
        this.isLoading = false;
      },

      error: (error: HttpErrorResponse) => {
        this.errorMessage =
          error.error?.message ||
          'Unable to load your bookings.';

        this.isLoading = false;
      }
    });
  }

  // Cancel a reservation
  cancelBooking(bookingId: number): void {

    if (this.cancellingBookingId !== null) {
      return;
    }

    const confirmed = window.confirm(
      'Are you sure you want to cancel this booking?'
    );

    if (!confirmed) {
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';
    this.cancellingBookingId = bookingId;

    this.bookingService.cancelBooking(bookingId)
      .pipe(
        finalize(() => {
          this.cancellingBookingId = null;
        })
      )
      .subscribe({
        next: () => {
          this.successMessage =
            'Booking cancelled successfully.';

          this.loadBookings();
        },

        error: (error: HttpErrorResponse) => {
          this.errorMessage =
            error.error?.message ||
            'Unable to cancel booking.';
        }
      });
  }

}
