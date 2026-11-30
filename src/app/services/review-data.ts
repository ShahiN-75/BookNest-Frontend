
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from './auth';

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

export interface RoomReviewsResponse {
  room_id: number;
  total_reviews: number;
  reviews: RoomReview[];
}

@Injectable({
  providedIn: 'root'
})
export class ReviewDataService {

  private http = inject(HttpClient);
  private auth = inject(AuthService);

  private apiUrl = 'http://127.0.0.1:5000/api/v1.0';

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({
      'x-access-token': this.auth.getToken() || ''
    });
  }

  // Public: get published reviews for a room
  getRoomReviews(roomId: number): Observable<RoomReviewsResponse> {
    return this.http.get<RoomReviewsResponse>(
      `${this.apiUrl}/rooms/${roomId}/reviews`
    );
  }

  // Customer: review a completed booking
  createReview(
    roomId: number,
    bookingId: number,
    review: ReviewInput
  ): Observable<{ message: string; review: RoomReview }> {
    return this.http.post<{
      message: string;
      review: RoomReview;
    }>(
      `${this.apiUrl}/rooms/${roomId}/reviews`,
      {
        booking_id: bookingId,
        ...review
      },
      { headers: this.getHeaders() }
    );
  }

  // Customer: update an existing review
  updateReview(
    reviewId: number,
    review: ReviewInput
  ): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(
      `${this.apiUrl}/user/reviews/${reviewId}`,
      review,
      { headers: this.getHeaders() }
    );
  }

  // Customer: delete own review
  deleteReview(reviewId: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(
      `${this.apiUrl}/user/reviews/${reviewId}`,
      { headers: this.getHeaders() }
    );
  }

  // Admin: retrieve all reviews
  getAllReviews(): Observable<{
    total_reviews: number;
    reviews: RoomReview[];
  }> {
    return this.http.get<{
      total_reviews: number;
      reviews: RoomReview[];
    }>(
      `${this.apiUrl}/admin/reviews`,
      { headers: this.getHeaders() }
    );
  }

  // Admin: remove a review
  adminDeleteReview(reviewId: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(
      `${this.apiUrl}/admin/reviews/${reviewId}`,
      { headers: this.getHeaders() }
    );
  }
}
