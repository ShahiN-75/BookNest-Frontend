import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import {
  Booking,
  BookingDataService,
  MyBookingsFilter,
  mealLabel,
  partyCount
} from '../../services/booking-data';
import { ConfirmDialogService } from '../../core/services/confirm-dialog';
import { ToastService } from '../../core/services/toast';
import { apiErrorMessage } from '../../core/services/api-error';
import { StatusLabelPipe } from '../../shared/pipes/status-label-pipe';

@Component({
  selector: 'app-my-bookings',
  imports: [RouterLink, StatusLabelPipe],
  templateUrl: './my-bookings.html',
  styleUrl: './my-bookings.css'
})
export class MyBookings implements OnInit {

  private bookingService = inject(BookingDataService);
  private confirm = inject(ConfirmDialogService);
  private toast = inject(ToastService);

  readonly tabs: { value: MyBookingsFilter; label: string }[] = [
    { value: 'upcoming', label: 'Upcoming' },
    { value: 'past', label: 'Past stays' },
    { value: 'cancelled', label: 'Cancelled' }
  ];

  readonly partyCount = partyCount;
  readonly mealLabel = mealLabel;

  readonly activeTab = signal<MyBookingsFilter>('upcoming');
  readonly bookings = signal<Booking[]>([]);
  readonly isLoading = signal(true);
  readonly busyBookingId = signal<number | null>(null);
  readonly errorMessage = signal('');

  ngOnInit(): void {
    this.loadBookings();
  }

  selectTab(tab: MyBookingsFilter): void {
    this.activeTab.set(tab);
    this.loadBookings();
  }

  // Arrow keys move between tabs (WAI-ARIA tabs pattern)
  onTabKeydown(event: KeyboardEvent, index: number): void {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;

    if (!step) {
      return;
    }

    event.preventDefault();
    const next = (index + step + this.tabs.length) % this.tabs.length;
    this.selectTab(this.tabs[next].value);
    document.getElementById(`tab-${this.tabs[next].value}`)?.focus();
  }

  // The API filters bookings by ?status=upcoming|past|cancelled
  loadBookings(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.bookingService.getMyBookings(this.activeTab()).subscribe({
      next: data => {
        this.bookings.set(data);
        this.isLoading.set(false);
      },
      error: error => {
        this.errorMessage.set(apiErrorMessage(error, 'Unable to load your bookings.'));
        this.isLoading.set(false);
      }
    });
  }

  async cancelBooking(booking: Booking): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'Cancel this booking?',
      message: `Booking #${booking.booking_id} for ${booking.reservation.stay.check_in} will be cancelled and the room released.`,
      confirmText: 'Cancel booking',
      cancelText: 'Keep booking',
      danger: true
    });

    if (!confirmed) {
      return;
    }

    this.busyBookingId.set(booking.booking_id);

    this.bookingService.cancelBooking(booking.booking_id)
      .pipe(finalize(() => this.busyBookingId.set(null)))
      .subscribe({
        next: () => {
          this.toast.success(`Booking #${booking.booking_id} was cancelled.`);
          this.loadBookings();
        },
        error: error => this.toast.error(apiErrorMessage(error, 'Unable to cancel booking.'))
      });
  }

  async removeBooking(booking: Booking): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'Remove from your history?',
      message: `Cancelled booking #${booking.booking_id} will be deleted permanently.`,
      confirmText: 'Remove',
      danger: true
    });

    if (!confirmed) {
      return;
    }

    this.busyBookingId.set(booking.booking_id);

    this.bookingService.deleteBooking(booking.booking_id)
      .pipe(finalize(() => this.busyBookingId.set(null)))
      .subscribe({
        next: () => {
          this.toast.success('Booking removed.');
          this.bookings.update(list => list.filter(b => b.booking_id !== booking.booking_id));
        },
        error: error => this.toast.error(apiErrorMessage(error, 'Unable to remove booking.'))
      });
  }
}
