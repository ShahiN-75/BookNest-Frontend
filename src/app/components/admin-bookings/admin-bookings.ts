import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CurrencyPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, catchError, debounceTime, finalize, of, startWith, switchMap, tap } from 'rxjs';

import {
  AdminBookingFilters,
  Booking,
  BookingDataService
} from '../../services/booking-data';
import { RoomDataService } from '../../services/room-data';
import { Paginated } from '../../shared/models/paginated';
import { Pagination } from '../../shared/components/pagination/pagination';
import { StatusLabelPipe } from '../../shared/pipes/status-label-pipe';
import { ConfirmDialogService } from '../../core/services/confirm-dialog';
import { ToastService } from '../../core/services/toast';
import { apiErrorMessage } from '../../core/services/api-error';

export const BOOKING_STATUSES = ['confirmed', 'checked_in', 'completed', 'no_show', 'cancelled'];

/**
 * Admin bookings table. Filtering, sorting and pagination all happen on
 * the server through GET /bookings?status=&room_type=&from=&to=&q=&page=
 */
@Component({
  selector: 'app-admin-bookings',
  imports: [RouterLink, CurrencyPipe, ReactiveFormsModule, Pagination, StatusLabelPipe],
  templateUrl: './admin-bookings.html',
  styleUrl: './admin-bookings.css'
})
export class AdminBookings implements OnInit {

  private bookingService = inject(BookingDataService);
  private roomService = inject(RoomDataService);
  private confirm = inject(ConfirmDialogService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);
  private destroyRef = inject(DestroyRef);

  readonly statuses = BOOKING_STATUSES;
  readonly roomTypes = signal<string[]>([]);

  readonly result = signal<Paginated<Booking> | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');
  readonly busyBookingId = signal<number | null>(null);

  readonly selectedStatuses = signal<string[]>([]);
  page = 1;

  readonly filterForm = this.fb.nonNullable.group({
    q: [''],
    roomType: [''],
    from: [''],
    to: [''],
    sort: ['check_in_desc' as NonNullable<AdminBookingFilters['sort']>]
  });

  private reload$ = new Subject<void>();

  ngOnInit(): void {

    this.roomService.getRoomTypes().subscribe({
      next: data => this.roomTypes.set(data.room_types.map(t => t.room_type))
    });

    // Typing in a filter resets to page 1 and reloads
    this.filterForm.valueChanges
      .pipe(debounceTime(350), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page = 1;
        this.reload$.next();
      });

    this.reload$
      .pipe(
        startWith(undefined),
        tap(() => {
          this.isLoading.set(true);
          this.errorMessage.set('');
        }),
        switchMap(() =>
          this.bookingService.getBookings(this.currentFilters()).pipe(
            catchError(error => {
              this.errorMessage.set(apiErrorMessage(error, 'Unable to load bookings from the server.'));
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
  }

  toggleStatus(status: string, checked: boolean): void {
    this.selectedStatuses.update(list =>
      checked ? [...list, status] : list.filter(s => s !== status)
    );
    this.page = 1;
    this.reload$.next();
  }

  clearFilters(): void {
    this.selectedStatuses.set([]);
    this.filterForm.reset();
  }

  goToPage(page: number): void {
    this.page = page;
    this.reload$.next();
  }

  get dateRangeError(): string {
    const { from, to } = this.filterForm.getRawValue();
    return from && to && from > to ? "'From' must be on or before 'To'." : '';
  }

  // Status changes an administrator can make from each status
  nextStatuses(booking: Booking): { value: string; label: string }[] {
    switch (booking.reservation.status) {
      case 'confirmed':
        return [
          { value: 'checked_in', label: 'Check in' },
          { value: 'no_show', label: 'Mark no-show' }
        ];
      case 'checked_in':
        return [{ value: 'completed', label: 'Check out' }];
      default:
        return [];
    }
  }

  changeStatus(booking: Booking, status: string, label: string): void {
    this.busyBookingId.set(booking.booking_id);

    this.bookingService.updateStatus(booking.booking_id, status)
      .pipe(finalize(() => this.busyBookingId.set(null)))
      .subscribe({
        next: () => {
          this.toast.success(`Booking #${booking.booking_id}: ${label.toLowerCase()} done.`);
          this.reload$.next();
        },
        error: error => this.toast.error(apiErrorMessage(error, 'Unable to update the booking.'))
      });
  }

  async cancelBooking(booking: Booking): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: `Cancel booking #${booking.booking_id}?`,
      message: 'The guest will lose this reservation and the room will be released for these dates.',
      confirmText: 'Cancel booking',
      cancelText: 'Keep it',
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
          this.toast.success(`Booking #${booking.booking_id} cancelled.`);
          this.reload$.next();
        },
        error: error => this.toast.error(apiErrorMessage(error, 'Unable to cancel the booking.'))
      });
  }

  async deleteBooking(booking: Booking): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: `Delete booking #${booking.booking_id}?`,
      message: 'This cancelled booking will be permanently removed from the records.',
      confirmText: 'Delete',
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
          this.toast.success(`Booking #${booking.booking_id} deleted.`);
          this.reload$.next();
        },
        error: error => this.toast.error(apiErrorMessage(error, 'Unable to delete the booking.'))
      });
  }

  private currentFilters(): AdminBookingFilters {
    const value = this.filterForm.getRawValue();

    return {
      statuses: this.selectedStatuses(),
      roomTypes: value.roomType ? [value.roomType] : [],
      from: value.from || null,
      to: this.dateRangeError ? null : value.to || null,
      q: value.q,
      sort: value.sort || 'check_in_desc',
      page: this.page,
      perPage: 15
    };
  }
}
