
import { Injectable, inject } from '@angular/core';

import {
  HttpClient,
  HttpHeaders,
  HttpParams
} from '@angular/common/http';

import { Observable } from 'rxjs';
import { AuthService } from './auth';

export interface BookingStatistics {
  total_bookings: number;
  confirmed_bookings: number;
  cancelled_bookings: number;
  cancellation_rate: number;
  total_booking_value: number;
}

export interface MonthlyOccupancy {
  month: string;
  total_rooms: number;
  days_in_month: number;
  available_room_nights: number;
  occupied_room_nights: number;
  occupancy_rate: number;
}

export interface AverageStay {
  total_active_bookings: number;
  total_booked_nights: number;
  average_length_of_stay: number;
}

export interface MonthlyRevenue {
  month: string;
  total_bookings: number;
  total_booked_nights: number;
  total_booking_revenue: number;
  currency: string;
}

export interface RoomUtilisationItem {
  room_id: number;
  room_number: string;
  room_type: string;
  total_bookings: number;
  booked_nights: number;
  available_nights: number;
  utilisation_rate: number;
}

export interface RoomUtilisation {
  month: string;
  total_rooms: number;
  days_in_month: number;
  rooms: RoomUtilisationItem[];
}

@Injectable({
  providedIn: 'root'
})
export class AnalyticsDataService {

  private http = inject(HttpClient);
  private auth = inject(AuthService);

  private readonly apiUrl =
    'http://127.0.0.1:5000/api/v1.0';

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({
      'x-access-token': this.auth.getToken() || ''
    });
  }

  private monthParams(month: string): HttpParams {
    return new HttpParams().set('month', month);
  }

  // All-time booking statistics
  getStatistics(): Observable<BookingStatistics> {
    return this.http.get<BookingStatistics>(
      `${this.apiUrl}/bookings/statistics`,
      {
        headers: this.getHeaders()
      }
    );
  }

  // Occupancy for a selected month
  getOccupancy(month: string): Observable<MonthlyOccupancy> {
    return this.http.get<MonthlyOccupancy>(
      `${this.apiUrl}/bookings/occupancy`,
      {
        headers: this.getHeaders(),
        params: this.monthParams(month)
      }
    );
  }

  // Overall average booking duration
  getAverageStay(): Observable<AverageStay> {
    return this.http.get<AverageStay>(
      `${this.apiUrl}/bookings/average-stay`,
      {
        headers: this.getHeaders()
      }
    );
  }

  // Revenue allocated to the selected month
  getMonthlyRevenue(month: string): Observable<MonthlyRevenue> {
    return this.http.get<MonthlyRevenue>(
      `${this.apiUrl}/bookings/monthly-revenue`,
      {
        headers: this.getHeaders(),
        params: this.monthParams(month)
      }
    );
  }

  // Utilisation for every room
  getRoomUtilisation(month: string): Observable<RoomUtilisation> {
    return this.http.get<RoomUtilisation>(
      `${this.apiUrl}/rooms/utilisation`,
      {
        headers: this.getHeaders(),
        params: this.monthParams(month)
      }
    );
  }
}
