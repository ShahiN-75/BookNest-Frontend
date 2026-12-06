import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';

import { ReviewDataService, RoomReview } from '../../services/review-data';
import { ConfirmDialogService } from '../../core/services/confirm-dialog';
import { ToastService } from '../../core/services/toast';
import { apiErrorMessage } from '../../core/services/api-error';
import { StarRating } from '../../shared/components/star-rating/star-rating';
import { StatusLabelPipe } from '../../shared/pipes/status-label-pipe';

// Lists the logged-in customer's reviews (GET /user/reviews)
@Component({
  selector: 'app-my-reviews',
  imports: [DatePipe, RouterLink, StarRating, StatusLabelPipe],
  templateUrl: './my-reviews.html',
  styleUrl: './my-reviews.css'
})
export class MyReviews implements OnInit {

  private reviewService = inject(ReviewDataService);
  private confirm = inject(ConfirmDialogService);
  private toast = inject(ToastService);

  readonly reviews = signal<RoomReview[]>([]);
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');
  readonly deletingId = signal<number | null>(null);

  ngOnInit(): void {
    this.loadReviews();
  }

  loadReviews(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.reviewService.getMyReviews().subscribe({
      next: response => {
        this.reviews.set(response.reviews);
        this.isLoading.set(false);
      },
      error: error => {
        this.errorMessage.set(apiErrorMessage(error, 'Unable to load your reviews.'));
        this.isLoading.set(false);
      }
    });
  }

  async deleteReview(review: RoomReview): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'Delete this review?',
      message: `"${review.review_details.feedback.title}" will be removed permanently.`,
      confirmText: 'Delete review',
      danger: true
    });

    if (!confirmed) {
      return;
    }

    this.deletingId.set(review.review_id);

    this.reviewService.deleteReview(review.review_id).subscribe({
      next: () => {
        this.reviews.update(list => list.filter(r => r.review_id !== review.review_id));
        this.deletingId.set(null);
        this.toast.success('Review deleted.');
      },
      error: error => {
        this.deletingId.set(null);
        this.toast.error(apiErrorMessage(error, 'Unable to delete the review.'));
      }
    });
  }
}
