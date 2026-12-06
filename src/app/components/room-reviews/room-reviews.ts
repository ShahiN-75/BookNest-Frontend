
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
  ReviewSort,
  ReviewSummary,
  RoomReview,
  ReviewInput
} from '../../services/review-data';
import { ConfirmDialogService } from '../../core/services/confirm-dialog';
import { ToastService } from '../../core/services/toast';
import { Pagination } from '../../shared/components/pagination/pagination';

@Component({
  selector: 'app-room-reviews',
  imports: [DatePipe, FormsModule, Pagination],
  templateUrl: './room-reviews.html',
  styleUrl: './room-reviews.css'
})
export class RoomReviews implements OnInit {

  @Input({ required: true }) roomId!: number;

  private reviewService = inject(ReviewDataService);
  private authService = inject(AuthService);
  private confirm = inject(ConfirmDialogService);
  private toast = inject(ToastService);

  reviews: RoomReview[] = [];

  // Server-side sorting, filtering and pagination
  summary: ReviewSummary | null = null;
  totalReviews = 0;
  matchingReviews = 0;
  sort: ReviewSort = 'newest';
  minRating: number | null = null;
  page = 1;
  pages = 1;
  readonly perPage = 4;

  readonly sortOptions: { value: ReviewSort; label: string }[] = [
    { value: 'newest', label: 'Newest first' },
    { value: 'oldest', label: 'Oldest first' },
    { value: 'highest', label: 'Highest rated' },
    { value: 'lowest', label: 'Lowest rated' }
  ];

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

  // Retrieve one page of published reviews from Flask
  loadReviews(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.reviewService.getRoomReviews(this.roomId, {
      sort: this.sort,
      minRating: this.minRating,
      page: this.page,
      perPage: this.perPage
    }).subscribe({
      next: (response) => {
        this.reviews = response.reviews;
        this.summary = response.summary;
        this.totalReviews = response.total_reviews;
        this.matchingReviews = response.total;
        this.pages = response.pages;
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

  // Sorting or filtering always starts again from page 1
  changeFilters(): void {
    this.page = 1;
    this.loadReviews();
  }

  goToPage(page: number): void {
    this.page = page;
    this.loadReviews();
  }

  // Average overall rating across every published review
  get averageRating(): number {
    return this.summary?.average_overall ?? 0;
  }

  get roundedAverageRating(): number {
    return Math.round(this.averageRating);
  }

  // Percentage of reviews with the given star rating (for the bar chart)
  breakdownPercent(star: number): number {
    const count = this.summary?.rating_breakdown[String(star)] ?? 0;
    return this.totalReviews ? Math.round((count / this.totalReviews) * 100) : 0;
  }

  breakdownCount(star: number): number {
    return this.summary?.rating_breakdown[String(star)] ?? 0;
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

        this.toast.success('Your review was updated.');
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
  async deleteReview(review: RoomReview): Promise<void> {
    if (!this.isMyReview(review) || this.isBusy) {
      return;
    }

    const confirmed = await this.confirm.ask({
      title: 'Delete your review?',
      message: 'Your review will be removed permanently. This cannot be undone.',
      confirmText: 'Delete review',
      danger: true
    });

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

        this.toast.success('Your review was deleted.');
        this.page = 1;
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
