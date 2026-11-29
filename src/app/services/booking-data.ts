
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from './auth';

export interface Booking {
  booking_id: number;
  user_id: number;
  room_id?: number;
  room_number?: string;
  room_type?: string;

  reservation: {
    status: string;
    stay: {
      check_in: string;
      check_out: string;
      total_nights: number;
    };
  };

  payment_summary: {
    pricing: {
      price_per_night: number;
      total_nights: number;
      total_price: number;
    };
  };
}

export interface CreateBookingRequest {
  booking_id: number;
  user_id: number;
  room_id: number;
  check_in: string;
  check_out: string;
  price_per_night: number;
}

export interface UpdateBookingRequest {
  check_in: string;
  check_out: string;
  price_per_night: number;
}

@Injectable({
  providedIn: 'root'
})
export class BookingDataService {

  private http = inject(HttpClient);
  private auth = inject(AuthService);

  private apiUrl =
    'http://127.0.0.1:5000/api/v1.0/bookings';

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({
      'x-access-token': this.auth.getToken() || ''
    });
  }

  // Create a new reservation
  createBooking(
    booking: CreateBookingRequest
  ): Observable<{ message: string; booking: Booking }> {

    return this.http.post<{
      message: string;
      booking: Booking;
    }>(
      this.apiUrl,
      booking,
      { headers: this.getHeaders() }
    );
  }

  // Get one booking
  getBookingById(bookingId: number): Observable<Booking> {

    return this.http.get<Booking>(
      `${this.apiUrl}/${bookingId}`,
      { headers: this.getHeaders() }
    );
  }

  // Update an existing booking
  updateBooking(
    bookingId: number,
    data: UpdateBookingRequest
  ): Observable<{ message: string; booking?: Booking }> {

    return this.http.put<{
      message: string;
      booking?: Booking;
    }>(
      `${this.apiUrl}/${bookingId}`,
      data,
      { headers: this.getHeaders() }
    );
  }

  // Cancel a booking
  cancelBooking(
    bookingId: number
  ): Observable<{ message: string; status: string }> {

    return this.http.patch<{
      message: string;
      status: string;
    }>(
      `${this.apiUrl}/${bookingId}/cancel`,
      {},
      { headers: this.getHeaders() }
    );
  }

  // Delete a booking
  deleteBooking(
    bookingId: number
  ): Observable<{ message: string }> {

    return this.http.delete<{ message: string }>(
      `${this.apiUrl}/${bookingId}`,
      { headers: this.getHeaders() }
    );
  }

// Retrieve bookings belonging to the logged-in customer
getMyBookings(): Observable<Booking[]> {
  return this.http.get<Booking[]>(
    `${this.apiUrl}/my`,
    { headers: this.getHeaders() }
  );
}

}
