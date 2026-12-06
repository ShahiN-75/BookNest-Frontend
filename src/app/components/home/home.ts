import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { Room, RoomDataService, RoomTypeSummary } from '../../services/room-data';
import { StarRating } from '../../shared/components/star-rating/star-rating';
import { RoomImagePipe } from '../../shared/pipes/room-image-pipe';
import { addDays, dateRangeValidator, todayIso } from '../../shared/validators/date-range';

@Component({
  selector: 'app-home',
  imports: [ReactiveFormsModule, RouterLink, StarRating, RoomImagePipe],
  templateUrl: './home.html',
  styleUrl: './home.css'
})
export class Home implements OnInit {

  private roomService = inject(RoomDataService);
  private router = inject(Router);
  private fb = inject(FormBuilder);

  readonly today = todayIso();

  readonly featuredRooms = signal<Room[]>([]);
  readonly roomTypes = signal<RoomTypeSummary[]>([]);
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');

  // Default stay: tomorrow for two nights
  readonly searchForm = this.fb.nonNullable.group({
    checkIn: [addDays(this.today, 1)],
    checkOut: [addDays(this.today, 3)],
    roomType: [''],
    guests: [2]
  }, { validators: dateRangeValidator() });

  ngOnInit(): void {

    // Highest-rated rooms are featured on the homepage
    this.roomService.searchRooms({ sort: 'rating_desc', perPage: 3 })
      .subscribe({
        next: page => {
          this.featuredRooms.set(page.items);
          this.isLoading.set(false);
        },
        error: () => {
          this.errorMessage.set('Room information is temporarily unavailable.');
          this.isLoading.set(false);
        }
      });

    this.roomService.getRoomTypes().subscribe({
      next: data => this.roomTypes.set(data.room_types),
      error: () => this.roomTypes.set([])
    });
  }

  get minCheckOut(): string {
    const checkIn = this.searchForm.controls.checkIn.value;
    return checkIn ? addDays(checkIn, 1) : addDays(this.today, 1);
  }

  onCheckInChange(): void {
    const { checkIn, checkOut } = this.searchForm.getRawValue();

    if (checkIn && (!checkOut || checkOut <= checkIn)) {
      this.searchForm.controls.checkOut.setValue(addDays(checkIn, 1));
    }
  }

  get dateError(): string {
    const errors = this.searchForm.errors;

    if (errors?.['pastCheckIn']) { return 'Check-in cannot be in the past.'; }
    if (errors?.['checkOutBeforeCheckIn']) { return 'Check-out must be after check-in.'; }
    if (errors?.['stayTooLong']) { return 'Stays are limited to 30 nights.'; }
    return '';
  }

  // Open the room search with the chosen dates in the URL
  search(): void {
    if (this.searchForm.invalid) {
      this.searchForm.markAllAsTouched();
      return;
    }

    const { checkIn, checkOut, roomType, guests } = this.searchForm.getRawValue();

    void this.router.navigate(['/rooms'], {
      queryParams: {
        check_in: checkIn || null,
        check_out: checkIn && checkOut ? checkOut : null,
        room_type: roomType || null,
        guests: guests || null
      }
    });
  }
}
