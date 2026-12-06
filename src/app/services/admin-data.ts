import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from '../../environments/environment';
import { Booking, BookingDataService } from './booking-data';

export interface BookingStatistics {
  total_bookings: number;
  confirmed_bookings: number;
  cancelled_bookings: number;
  cancellation_rate: number;
  total_booking_value: number;
}

@Injectable({
  providedIn: 'root'
})
export class AdminDataService {

  private http = inject(HttpClient);
  private bookingService = inject(BookingDataService);

  private apiUrl = environment.apiUrl;

  getStatistics(): Observable<BookingStatistics> {
    return this.http.get<BookingStatistics>(`${this.apiUrl}/bookings/statistics`);
  }

  // Most recent stays, sorted and limited by the API
  getRecentBookings(limit = 8): Observable<Booking[]> {
    return this.bookingService
      .getBookings({ sort: 'check_in_desc', perPage: limit })
      .pipe(map(page => page.items));
  }
}
