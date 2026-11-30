
import { Component, OnInit, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { AuthService } from '../../services/auth';

import {
  Booking,
  BookingDataService
} from '../../services/booking-data';

import { ReviewDataService } from '../../services/review-data';

@Component({
  selector: 'app-write-review',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './write-review.html',
  styleUrl: './write-review.css'
})
export class WriteReview implements OnInit {

  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private bookingService = inject(BookingDataService);
  private reviewService = inject(ReviewDataService);

  roomId = Number(
    this.route.snapshot.paramMap.get('roomId')
  );

  bookingId = Number(
    this.route.snapshot.paramMap.get('bookingId')
  );

  booking: Booking | null = null;

  isLoading = true;
  isSubmitting = false;
  isSubmitted = false;

  errorMessage = '';

  readonly ratingOptions = [1, 2, 3, 4, 5];

  form = this.fb.nonNullable.group({
    overall: [5, [
      Validators.required,
      Validators.min(1),
      Validators.max(5)
    ]],

    cleanliness: [5, [
      Validators.required,
      Validators.min(1),
      Validators.max(5)
    ]],

    comfort: [5, [
      Validators.required,
      Validators.min(1),
      Validators.max(5)
    ]],

    service: [5, [
      Validators.required,
      Validators.min(1),
      Validators.max(5)
    ]],

    title: ['', [
      Validators.required,
      Validators.maxLength(150)
    ]],

    comment: ['', [
      Validators.required,
      Validators.maxLength(2000)
    ]]
  });

  ngOnInit(): void {

    if (
      !Number.isInteger(this.roomId) ||
      this.roomId <= 0 ||
      !Number.isInteger(this.bookingId) ||
      this.bookingId <= 0
    ) {
      this.errorMessage = 'Invalid booking or room reference.';
      this.isLoading = false;
      return;
    }

    if (this.auth.currentUser()?.role !== 'customer') {
      this.errorMessage =
        'Only customer accounts can submit reviews.';
      this.isLoading = false;
      return;
    }

    this.loadBooking();
  }

  loadBooking(): void {

    this.isLoading = true;
    this.errorMessage = '';

    this.bookingService.getBookingById(this.bookingId)
      .subscribe({
        next: (booking) => {

          const currentUser = this.auth.currentUser();

          const today = new Date()
            .toISOString()
            .slice(0, 10);

          if (
            !currentUser ||
            booking.user_id !== currentUser.user_id ||
            booking.room_id !== this.roomId
          ) {
            this.errorMessage =
              'This booking is not eligible for your review.';

          } else if (
            booking.reservation.status !== 'completed'
          ) {
            this.errorMessage =
              'You can only review a completed stay.';

          } else if (
            booking.reservation.stay.check_out > today
          ) {
            this.errorMessage =
              'You can review this room after your stay ends.';

          } else {
            this.booking = booking;
          }

          this.isLoading = false;
        },

        error: (error: HttpErrorResponse) => {
          this.errorMessage =
            error.error?.message ||
            'Unable to load booking information.';

          this.isLoading = false;
        }
      });
  }

  submitReview(): void {

    if (
      this.isSubmitting ||
      this.isSubmitted ||
      !this.booking
    ) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const values = this.form.getRawValue();

    const title = values.title.trim();
    const comment = values.comment.trim();

    if (!title || !comment) {
      this.errorMessage =
        'Please enter a review title and comment.';
      return;
    }

    this.errorMessage = '';
    this.isSubmitting = true;

    this.reviewService.createReview(
      this.roomId,
      this.bookingId,
      {
        rating: {
          overall: values.overall,
          cleanliness: values.cleanliness,
          comfort: values.comfort,
          service: values.service
        },

        feedback: {
          title,
          comment
        }
      }
    )
    .pipe(
      finalize(() => {
        this.isSubmitting = false;
      })
    )
    .subscribe({
      next: () => {
        this.isSubmitted = true;
      },

      error: (error: HttpErrorResponse) => {

        if (error.status === 409) {
          this.errorMessage =
            'This booking has already been reviewed.';

        } else if (error.status === 403) {
          this.errorMessage =
            error.error?.message ||
            'You are not eligible to review this booking.';

        } else if (error.status === 0) {
          this.errorMessage =
            'Cannot connect to the Flask server.';

        } else {
          this.errorMessage =
            error.error?.message ||
            'Unable to submit your review.';
        }
      }
    });
  }

}
