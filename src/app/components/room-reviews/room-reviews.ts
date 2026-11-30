
import {
  Component,
  Input,
  OnInit,
  inject
} from '@angular/core';

import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../services/auth';

import {
  ReviewDataService,
  RoomReview,
  ReviewInput
} from '../../services/review-data';

@Component({
  selector: 'app-room-reviews',
  imports: [DatePipe, FormsModule],
  templateUrl: './room-reviews.html',
  styleUrl: './room-reviews.css'
})
export class RoomReviews implements OnInit {

  @Input({ required: true }) roomId!: number;

  private reviewService = inject(ReviewDataService);
  private authService = inject(AuthService);

  reviews: RoomReview[] = [];

  isLoading = true;
  errorMessage = '';
  actionMessage = '';

  editingReviewId: number | null = null;
  isSaving = false;
  deletingReviewId: number | null = null;
  editErrorMessage = '';

  ratingOptions = [1, 2, 3, 4, 5];

  editForm: ReviewInput = this.emptyForm();

  ngOnInit(): void {
    this.loadReviews();
  }

  private emptyForm(): ReviewInput {
    return {
      rating: {
        overall: 5,
        cleanliness: 5,
        comfort: 5,
        service: 5
      },
      feedback: {
        title: '',
        comment: ''
      }
    };
  }

  // Retrieve published reviews from Flask
  loadReviews(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.reviewService.getRoomReviews(this.roomId).subscribe({
      next: (response) => {
        this.reviews = [...response.reviews].sort(
          (a, b) =>
            b.review_management.created_at.localeCompare(
              a.review_management.created_at
            )
        );

        this.isLoading = false;
      },

      error: (error) => {
        this.errorMessage =
          error.error?.message ||
          'Unable to load room reviews.';

        this.isLoading = false;
      }
    });
  }

  // Calculate the average overall rating
  get averageRating(): number {
    if (this.reviews.length === 0) {
      return 0;
    }

    const total = this.reviews.reduce(
      (sum, review) =>
        sum + review.review_details.rating.overall,
      0
    );

    return total / this.reviews.length;
  }

  get roundedAverageRating(): number {
    return Math.round(this.averageRating);
  }

  getStars(rating: number): string {
    const safeRating = Math.max(
      0,
      Math.min(5, Math.round(rating))
    );

    return '★'.repeat(safeRating) +
           '☆'.repeat(5 - safeRating);
  }

  // Check whether this review belongs to the logged-in user
  isMyReview(review: RoomReview): boolean {
    const currentUser = this.authService.currentUser();

    return !!currentUser &&
      Number(currentUser.user_id) === Number(review.user_id);
  }

  get isBusy(): boolean {
    return this.isSaving || this.deletingReviewId !== null;
  }

  // Open the editing form with existing review values
  startEdit(review: RoomReview): void {
    if (!this.isMyReview(review) || this.isBusy) {
      return;
    }

    this.editingReviewId = review.review_id;
    this.editErrorMessage = '';
    this.actionMessage = '';

    this.editForm = {
      rating: {
        overall: review.review_details.rating.overall,
        cleanliness:
          review.review_details.rating.categories.cleanliness,
        comfort:
          review.review_details.rating.categories.comfort,
        service:
          review.review_details.rating.categories.service
      },
      feedback: {
        title: review.review_details.feedback.title,
        comment: review.review_details.feedback.comment
      }
    };
  }

  // Close the editing form
  cancelEdit(): void {
    if (this.isSaving) {
      return;
    }

    this.editingReviewId = null;
    this.editErrorMessage = '';
    this.editForm = this.emptyForm();
  }

  // Save updated ratings and feedback
  saveReview(): void {
    if (this.editingReviewId === null || this.isBusy) {
      return;
    }

    const title = this.editForm.feedback.title.trim();
    const comment = this.editForm.feedback.comment.trim();

    if (!title || !comment) {
      this.editErrorMessage =
        'Please enter a title and a comment.';
      return;
    }

    if (title.length > 150 || comment.length > 2000) {
      this.editErrorMessage =
        'Title or comment exceeds the character limit.';
      return;
    }

    const ratings = Object.values(this.editForm.rating);

    if (
      ratings.some(
        value =>
          !Number.isInteger(value) ||
          value < 1 ||
          value > 5
      )
    ) {
      this.editErrorMessage =
        'Please select a valid rating between 1 and 5.';
      return;
    }

    const updatedReview: ReviewInput = {
      rating: { ...this.editForm.rating },
      feedback: { title, comment }
    };

    this.isSaving = true;
    this.editErrorMessage = '';

    this.reviewService.updateReview(
      this.editingReviewId,
      updatedReview
    ).subscribe({
      next: () => {
        this.isSaving = false;
        this.cancelEdit();

        this.actionMessage = 'Your review was updated successfully.';
        this.loadReviews();
      },

      error: (error) => {
        this.isSaving = false;

        this.editErrorMessage =
          error.error?.message ||
          'Unable to update your review.';
      }
    });
  }

  // Delete the logged-in customer's review
  deleteReview(review: RoomReview): void {
    if (!this.isMyReview(review) || this.isBusy) {
      return;
    }

    const confirmed = window.confirm(
      'Are you sure you want to permanently delete this review?'
    );

    if (!confirmed) {
      return;
    }

    this.deletingReviewId = review.review_id;
    this.actionMessage = '';
    this.errorMessage = '';

    this.reviewService.deleteReview(
      review.review_id
    ).subscribe({
      next: () => {
        this.deletingReviewId = null;

        if (this.editingReviewId === review.review_id) {
          this.cancelEdit();
        }

        this.actionMessage = 'Your review was deleted successfully.';
        this.loadReviews();
      },

      error: (error) => {
        this.deletingReviewId = null;

        this.errorMessage =
          error.error?.message ||
          'Unable to delete your review.';
      }
    });
  }

}
