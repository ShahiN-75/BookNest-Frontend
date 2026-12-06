import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import { Paginated } from '../shared/models/paginated';

export type MealCode = 'SC' | 'BB' | 'HB';

export const MEAL_PLANS: { code: MealCode; label: string }[] = [
  { code: 'SC', label: 'Room only (self catering)' },
  { code: 'BB', label: 'Bed & breakfast' },
  { code: 'HB', label: 'Half board (breakfast & dinner)' }
];

export interface Booking {
  booking_id: number;
  user_id: number;
  room_id?: number;
  room_number?: string;
  room_type?: string;
  review_id?: number | null;

  reservation: {
    status: string;
    stay: {
      check_in: string;
      check_out: string;
      total_nights: number;
    };
  };

  guest_information?: {
    party: { type: string; count: number }[];
  };

  booking_preferences?: {
    meal?: { code: string };
    additional_services?: {
      parking?: { required: boolean };
      special_requests?: { count: number };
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

// The server decides the booking ID, the customer and the price
export interface CreateBookingRequest {
  room_id: number;
  check_in: string;
  check_out: string;
  adults: number;
  children: number;
  meal_code: MealCode;
  parking: boolean;
}

export interface UpdateBookingRequest {
  check_in: string;
  check_out: string;
  adults?: number;
  children?: number;
  meal_code?: MealCode;
  parking?: boolean;
}

export type MyBookingsFilter = 'upcoming' | 'past' | 'cancelled';

export interface AdminBookingFilters {
  statuses?: string[];
  roomTypes?: string[];
  from?: string | null;
  to?: string | null;
  q?: string | null;
  sort?: 'check_in_desc' | 'check_in_asc' | 'total_desc';
  page?: number;
  perPage?: number;
}

@Injectable({
  providedIn: 'root'
})
export class BookingDataService {

  private http = inject(HttpClient);

  private apiUrl = `${environment.apiUrl}/bookings`;

  // Create a new reservation
  createBooking(
    booking: CreateBookingRequest
  ): Observable<{ message: string; booking: Booking }> {
    return this.http.post<{ message: string; booking: Booking }>(
      this.apiUrl,
      booking
    );
  }

  // Get one booking
  getBookingById(bookingId: number): Observable<Booking> {
    return this.http.get<Booking>(`${this.apiUrl}/${bookingId}`);
  }

  // Update an existing booking
  updateBooking(
    bookingId: number,
    data: UpdateBookingRequest
  ): Observable<{ message: string; booking?: Booking }> {
    return this.http.put<{ message: string; booking?: Booking }>(
      `${this.apiUrl}/${bookingId}`,
      data
    );
  }

  // Cancel a booking
  cancelBooking(
    bookingId: number
  ): Observable<{ message: string; status: string }> {
    return this.http.patch<{ message: string; status: string }>(
      `${this.apiUrl}/${bookingId}/cancel`,
      {}
    );
  }

  // Delete a cancelled booking from the records
  deleteBooking(bookingId: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/${bookingId}`);
  }

  // Retrieve bookings belonging to the logged-in customer
  getMyBookings(status?: MyBookingsFilter): Observable<Booking[]> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<Booking[]>(`${this.apiUrl}/my`, { params });
  }

  // Admin: filtered, paginated list of every booking
  getBookings(filters: AdminBookingFilters = {}): Observable<Paginated<Booking>> {
    let params = new HttpParams();

    for (const status of filters.statuses ?? []) {
      params = params.append('status', status);
    }

    for (const type of filters.roomTypes ?? []) {
      params = params.append('room_type', type);
    }

    const single: [string, string | number | null | undefined][] = [
      ['from', filters.from],
      ['to', filters.to],
      ['q', filters.q?.trim()],
      ['sort', filters.sort],
      ['page', filters.page],
      ['per_page', filters.perPage]
    ];

    for (const [key, value] of single) {
      if (value !== null && value !== undefined && value !== '') {
        params = params.set(key, String(value));
      }
    }

    return this.http.get<Paginated<Booking>>(this.apiUrl, { params });
  }

  // Admin: check in, complete or mark a booking as a no-show
  updateStatus(
    bookingId: number,
    status: string
  ): Observable<{ message: string; status: string }> {
    return this.http.patch<{ message: string; status: string }>(
      `${this.apiUrl}/${bookingId}/status`,
      { status }
    );
  }

}

// Helpers shared by the booking pages
export function partyCount(booking: Booking, type: 'adult' | 'child'): number {
  return booking.guest_information?.party.find(p => p.type === type)?.count ?? 0;
}

export function mealLabel(code: string | undefined): string {
  return MEAL_PLANS.find(plan => plan.code === code)?.label ?? 'Not specified';
}
