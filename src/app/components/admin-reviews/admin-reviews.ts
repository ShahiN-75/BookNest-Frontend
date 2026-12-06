
import { Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmDialogService } from '../../core/services/confirm-dialog';
import { ToastService } from '../../core/services/toast';

import {
  ReviewDataService,
  RoomReview
} from '../../services/review-data';

@Component({
  selector: 'app-admin-reviews',
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './admin-reviews.html',
  styleUrl: './admin-reviews.css'
})
export class AdminReviews implements OnInit {

  private reviewService = inject(ReviewDataService);
  private confirm = inject(ConfirmDialogService);
  private toast = inject(ToastService);

  reviews: RoomReview[] = [];

  isLoading = true;
  errorMessage = '';
  successMessage = '';

  deletingReviewId: number | null = null;

  searchTerm = '';
  statusFilter = 'all';
  ratingFilter = 'all';

  ngOnInit(): void {
    this.loadReviews();
  }

  // Retrieve all customer reviews
  loadReviews(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.reviewService.getAllReviews().subscribe({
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
          'Unable to load customer reviews.';

        this.isLoading = false;
      }
    });
  }

  // Calculate review statistics
  get totalReviews(): number {
    return this.reviews.length;
  }

  get publishedReviews(): number {
    return this.reviews.filter(
      review =>
        review.review_management.status === 'published'
    ).length;
  }

  get averageRating(): number {
    const published = this.reviews.filter(
      review =>
        review.review_management.status === 'published'
    );

    if (published.length === 0) {
      return 0;
    }

    const total = published.reduce(
      (sum, review) =>
        sum + review.review_details.rating.overall,
      0
    );

    return total / published.length;
  }

  get lowRatingReviews(): number {
    return this.reviews.filter(
      review =>
        review.review_details.rating.overall <= 2
    ).length;
  }

  // Search and filter reviews
  get filteredReviews(): RoomReview[] {
    const search = this.searchTerm.trim().toLowerCase();

    return this.reviews.filter(review => {

      const matchesSearch =
        !search ||
        String(review.review_id).includes(search) ||
        String(review.room_id).includes(search) ||
        String(review.user_id).includes(search) ||
        String(review.booking_id).includes(search) ||
        review.review_details.feedback.title
          .toLowerCase()
          .includes(search) ||
        review.review_details.feedback.comment
          .toLowerCase()
          .includes(search);

      const status = review.review_management.status;

      const matchesStatus =
        this.statusFilter === 'all' ||
        (
          this.statusFilter === 'published' &&
          status === 'published'
        ) ||
        (
          this.statusFilter === 'other' &&
          status !== 'published'
        );

      const rating = review.review_details.rating.overall;

      const matchesRating =
        this.ratingFilter === 'all' ||
        (
          this.ratingFilter === 'high' &&
          rating >= 4
        ) ||
        (
          this.ratingFilter === 'low' &&
          rating <= 2
        );

      return matchesSearch &&
        matchesStatus &&
        matchesRating;
    });
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.statusFilter = 'all';
    this.ratingFilter = 'all';
  }

  getStars(rating: number): string {
    const safeRating = Math.max(
      0,
      Math.min(5, Math.round(rating))
    );

    return '★'.repeat(safeRating) +
           '☆'.repeat(5 - safeRating);
  }

  // Delete a customer review as administrator
  async deleteReview(review: RoomReview): Promise<void> {

    if (this.deletingReviewId !== null) {
      return;
    }

    const confirmed = await this.confirm.ask({
      title: `Delete review #${review.review_id}?`,
      message: 'The review will be removed permanently. Consider hiding it instead if you may want to restore it.',
      confirmText: 'Delete permanently',
      danger: true
    });

    if (!confirmed) {
      return;
    }

    this.deletingReviewId = review.review_id;
    this.errorMessage = '';
    this.successMessage = '';

    this.reviewService.adminDeleteReview(
      review.review_id
    ).subscribe({
      next: () => {
        this.reviews = this.reviews.filter(
          item => item.review_id !== review.review_id
        );

        this.deletingReviewId = null;
        this.toast.success(`Review #${review.review_id} was deleted.`);
      },

      error: (error) => {
        this.deletingReviewId = null;

        this.errorMessage =
          error.error?.message ||
          'Unable to delete the selected review.';
      }
    });
  }

  // Hide a review from the public room page, or publish it again
  toggleVisibility(review: RoomReview): void {

    if (this.deletingReviewId !== null) {
      return;
    }

    const newStatus = review.review_management.status === 'hidden' ? 'published' : 'hidden';
    this.deletingReviewId = review.review_id;

    this.reviewService.setReviewStatus(review.review_id, newStatus).subscribe({
      next: () => {
        this.reviews = this.reviews.map(item =>
          item.review_id === review.review_id
            ? { ...item, review_management: { ...item.review_management, status: newStatus } }
            : item
        );
        this.deletingReviewId = null;
        this.toast.success(`Review #${review.review_id} is now ${newStatus}.`);
      },
      error: (error) => {
        this.deletingReviewId = null;
        this.toast.error(error.error?.message || 'Unable to update the review.');
      }
    });
  }
}
