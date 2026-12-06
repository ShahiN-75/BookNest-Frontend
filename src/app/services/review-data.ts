
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';

export interface RoomReview {
  review_id: number;
  room_id: number;
  user_id: number;
  booking_id: number;

  review_details: {
    rating: {
      overall: number;
      categories: {
        cleanliness: number;
        comfort: number;
        service: number;
      };
    };
    feedback: {
      title: string;
      comment: string;
    };
  };

  review_management: {
    status: string;
    created_at: string;
    updated_at: string | null;
  };

  // Added by GET /user/reviews
  room_number?: string;
  room_type?: string;
}

export interface ReviewInput {
  rating: {
    overall: number;
    cleanliness: number;
    comfort: number;
    service: number;
  };
  feedback: {
    title: string;
    comment: string;
  };
}

export interface ReviewSummary {
  average_overall: number | null;
  average_cleanliness: number | null;
  average_comfort: number | null;
  average_service: number | null;
  rating_breakdown: Record<string, number>;
}

export interface RoomReviewsResponse {
  room_id: number;
  total_reviews: number;
  summary: ReviewSummary;
  reviews: RoomReview[];
  page: number;
  per_page: number;
  total: number;
  pages: number;
}

export type ReviewSort = 'newest' | 'oldest' | 'highest' | 'lowest';

export interface ReviewListResponse {
  total_reviews: number;
  reviews: RoomReview[];
}

@Injectable({
  providedIn: 'root'
})
export class ReviewDataService {

  private http = inject(HttpClient);

  private apiUrl = environment.apiUrl;

  // Public: published reviews for a room, sorted and paginated
  getRoomReviews(
    roomId: number,
    options: { sort?: ReviewSort; minRating?: number | null; page?: number; perPage?: number } = {}
  ): Observable<RoomReviewsResponse> {

    let params = new HttpParams();

    if (options.sort) { params = params.set('sort', options.sort); }
    if (options.minRating) { params = params.set('min_rating', options.minRating); }
    if (options.page) { params = params.set('page', options.page); }
    if (options.perPage) { params = params.set('per_page', options.perPage); }

    return this.http.get<RoomReviewsResponse>(
      `${this.apiUrl}/rooms/${roomId}/reviews`,
      { params }
    );
  }

  // Customer: review a completed booking
  createReview(
    roomId: number,
    bookingId: number,
    review: ReviewInput
  ): Observable<{ message: string; review: RoomReview }> {
    return this.http.post<{ message: string; review: RoomReview }>(
      `${this.apiUrl}/rooms/${roomId}/reviews`,
      { booking_id: bookingId, ...review }
    );
  }

  // Customer: their own reviews
  getMyReviews(): Observable<ReviewListResponse> {
    return this.http.get<ReviewListResponse>(`${this.apiUrl}/user/reviews`);
  }

  // Customer: update an existing review
  updateReview(reviewId: number, review: ReviewInput): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(
      `${this.apiUrl}/user/reviews/${reviewId}`,
      review
    );
  }

  // Customer: delete own review
  deleteReview(reviewId: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/user/reviews/${reviewId}`);
  }

  // Admin: retrieve all reviews
  getAllReviews(): Observable<ReviewListResponse> {
    return this.http.get<ReviewListResponse>(`${this.apiUrl}/admin/reviews`);
  }

  // Admin: publish or hide a review
  setReviewStatus(
    reviewId: number,
    status: 'published' | 'hidden'
  ): Observable<{ message: string; status: string }> {
    return this.http.patch<{ message: string; status: string }>(
      `${this.apiUrl}/admin/reviews/${reviewId}/status`,
      { status }
    );
  }

  // Admin: remove a review
  adminDeleteReview(reviewId: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/admin/reviews/${reviewId}`);
  }
}
