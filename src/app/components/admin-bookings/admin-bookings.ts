
import { Component, OnInit, inject } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';

import { AdminDataService } from '../../services/admin-data';
import {
  Booking,
  BookingDataService
} from '../../services/booking-data';

@Component({
  selector: 'app-admin-bookings',
  imports: [RouterLink, CurrencyPipe],
  templateUrl: './admin-bookings.html',
  styleUrl: './admin-bookings.css'
})
export class AdminBookings implements OnInit {

  private adminService = inject(AdminDataService);
  private bookingService = inject(BookingDataService);

  bookings: Booking[] = [];

  searchTerm = '';
  selectedStatus = '';

  isLoading = true;
  cancellingBookingId: number | null = null;

  errorMessage = '';
  successMessage = '';

  ngOnInit(): void {
    this.loadBookings();
  }

  // Load all reservations from the admin API
  loadBookings(): void {

    this.isLoading = true;
    this.errorMessage = '';

    this.adminService.getAllBookings().subscribe({
      next: (data) => {

        this.bookings = data.sort((a, b) =>
          b.reservation.stay.check_in.localeCompare(
            a.reservation.stay.check_in
          )
        );

        this.isLoading = false;
      },

      error: (error: HttpErrorResponse) => {

        if (error.status === 403) {
          this.errorMessage = 'Administrator access is required.';
        } else if (error.status === 401) {
          this.errorMessage = 'Your session has expired. Please log in again.';
        } else {
          this.errorMessage = 'Unable to load bookings from the server.';
        }

        this.isLoading = false;
      }
    });
  }

  // Find the actual statuses in the MongoDB dataset
  get bookingStatuses(): string[] {

    const statuses = this.bookings
      .map(booking => booking.reservation.status)
      .filter(status => !!status);

    return [...new Set(statuses)].sort();
  }

  // Search and filter booking records
  get filteredBookings(): Booking[] {

    const query = this.searchTerm.trim().toLowerCase();

    return this.bookings.filter(booking => {

      const matchesStatus =
        !this.selectedStatus ||
        booking.reservation.status === this.selectedStatus;

      const searchableText = [
        booking.booking_id,
        booking.user_id,
        booking.room_id ?? '',
        booking.room_number ?? '',
        booking.room_type ?? ''
      ].join(' ').toLowerCase();

      const matchesSearch =
        !query || searchableText.includes(query);

      return matchesStatus && matchesSearch;
    });
  }

  // Cancel an existing confirmed booking
  cancelBooking(booking: Booking): void {

    if (
      this.cancellingBookingId !== null ||
      booking.reservation.status !== 'confirmed'
    ) {
      return;
    }

    const confirmed = window.confirm(
      `Cancel booking #${booking.booking_id}? This action cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';
    this.cancellingBookingId = booking.booking_id;

    this.bookingService.cancelBooking(booking.booking_id)
      .pipe(
        finalize(() => {
          this.cancellingBookingId = null;
        })
      )
      .subscribe({
        next: () => {
          this.successMessage =
            `Booking #${booking.booking_id} cancelled successfully.`;

          this.loadBookings();
        },

        error: (error: HttpErrorResponse) => {
          this.errorMessage =
            error.error?.message ||
            'Unable to cancel the selected booking.';
        }
      });
  }

}
