import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, filter, of, switchMap, tap } from 'rxjs';

import { Room, RoomAvailability, RoomDataService } from '../../services/room-data';
import { AuthService } from '../../services/auth';
import { RoomReviews } from '../room-reviews/room-reviews';
import { StarRating } from '../../shared/components/star-rating/star-rating';
import { RoomImagePipe } from '../../shared/pipes/room-image-pipe';
import { addDays, dateRangeValidator, nightsBetween, todayIso } from '../../shared/validators/date-range';
import { apiErrorMessage } from '../../core/services/api-error';

@Component({
  selector: 'app-room-details',
  imports: [RouterLink, ReactiveFormsModule, RoomReviews, StarRating, RoomImagePipe],
  templateUrl: './room-details.html',
  styleUrl: './room-details.css'
})
export class RoomDetails implements OnInit {

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private roomDataService = inject(RoomDataService);
  private fb = inject(FormBuilder);
  private destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);

  readonly roomId = Number(this.route.snapshot.paramMap.get('id'));
  readonly today = todayIso();

  readonly room = signal<Room | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');

  readonly availability = signal<RoomAvailability | null>(null);
  readonly checkingAvailability = signal(false);
  readonly availabilityError = signal('');

  readonly isOpen = computed(
    () => this.room()?.room_management.availability.current_status === 'available'
  );

  // Dates can arrive from the search page, e.g. ?checkIn=...&checkOut=...
  private query = this.route.snapshot.queryParamMap;

  readonly stayForm = this.fb.nonNullable.group({
    checkIn: [this.query.get('checkIn') ?? ''],
    checkOut: [this.query.get('checkOut') ?? ''],
    guests: [Number(this.query.get('guests')) || 1]
  }, { validators: dateRangeValidator() });

  ngOnInit(): void {

    if (!Number.isInteger(this.roomId) || this.roomId <= 0) {
      this.errorMessage.set('Invalid room ID.');
      this.isLoading.set(false);
      return;
    }

    this.roomDataService.getRoomById(this.roomId).subscribe({
      next: room => {
        this.room.set(room);
        this.isLoading.set(false);

        const guests = this.stayForm.controls.guests;
        guests.setValue(Math.min(guests.value, this.maxGuests()), { emitEvent: false });
        this.checkSelectedDates();
      },
      error: error => {
        this.errorMessage.set(
          error.status === 404 ? 'This room does not exist.' : apiErrorMessage(error, 'Unable to load room details.')
        );
        this.isLoading.set(false);
      }
    });

    // Re-check availability whenever valid dates are chosen
    this.stayForm.valueChanges
      .pipe(
        debounceTime(300),
        tap(() => {
          this.availability.set(null);
          this.availabilityError.set('');
        }),
        filter(() => this.hasValidDates()),
        tap(() => this.checkingAvailability.set(true)),
        switchMap(() => {
          const { checkIn, checkOut } = this.stayForm.getRawValue();
          return this.roomDataService.checkAvailability(this.roomId, checkIn, checkOut).pipe(
            catchError(error => {
              this.availabilityError.set(apiErrorMessage(error, 'Could not check availability.'));
              return of(null);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(result => {
        this.availability.set(result);
        this.checkingAvailability.set(false);
      });
  }

  maxGuests(): number {
    return this.room()?.room_information.occupancy.maximum_guests ?? 1;
  }

  guestOptions(): number[] {
    return Array.from({ length: this.maxGuests() }, (_, i) => i + 1);
  }

  get minCheckOut(): string {
    const checkIn = this.stayForm.controls.checkIn.value;
    return checkIn ? addDays(checkIn, 1) : addDays(this.today, 1);
  }

  get nights(): number {
    const { checkIn, checkOut } = this.stayForm.getRawValue();
    return nightsBetween(checkIn, checkOut);
  }

  get dateError(): string {
    const errors = this.stayForm.errors;

    if (errors?.['pastCheckIn']) { return 'Check-in cannot be in the past.'; }
    if (errors?.['checkOutBeforeCheckIn']) { return 'Check-out must be after check-in.'; }
    if (errors?.['stayTooLong']) { return 'Stays are limited to 30 nights.'; }
    return '';
  }

  onCheckInChange(): void {
    const { checkIn, checkOut } = this.stayForm.getRawValue();

    if (checkIn && (!checkOut || checkOut <= checkIn)) {
      this.stayForm.controls.checkOut.setValue(addDays(checkIn, 1));
    }
  }

  continueToBooking(): void {
    const { checkIn, checkOut, guests } = this.stayForm.getRawValue();

    void this.router.navigate(['/book', this.roomId], {
      queryParams: { checkIn, checkOut, guests }
    });
  }

  private hasValidDates(): boolean {
    const { checkIn, checkOut } = this.stayForm.getRawValue();
    return !!checkIn && !!checkOut && this.stayForm.valid;
  }

  private checkSelectedDates(): void {
    if (this.hasValidDates()) {
      // Trigger the availability pipeline for dates passed in the URL
      this.stayForm.updateValueAndValidity();
    }
  }
}
