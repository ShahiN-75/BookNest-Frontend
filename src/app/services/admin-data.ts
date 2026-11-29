
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

import { AuthService } from './auth';
import { Booking } from './booking-data';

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
  private auth = inject(AuthService);

  private apiUrl = 'http://127.0.0.1:5000/api/v1.0';

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({
      'x-access-token': this.auth.getToken() || ''
    });
  }

  getStatistics(): Observable<BookingStatistics> {
    return this.http.get<BookingStatistics>(
      `${this.apiUrl}/bookings/statistics`,
      { headers: this.getHeaders() }
    );
  }

  getAllBookings(): Observable<Booking[]> {
    return this.http.get<Booking[]>(
      `${this.apiUrl}/bookings`,
      { headers: this.getHeaders() }
    );
  }
}
