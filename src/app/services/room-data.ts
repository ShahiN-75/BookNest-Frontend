import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, shareReplay } from 'rxjs';

import { environment } from '../../environments/environment';
import { Paginated } from '../shared/models/paginated';

export interface Room {
  room_id: number;
  room_number: string;
  room_type: string;

  room_information: {
    description?: string;
    occupancy: {
      maximum_guests: number;
    };
  };

  pricing: {
    rate_plans: {
      plan_name: string;
      rate_details: {
        base_price_per_night: number;
      };
    }[];
  };

  facilities?: {
    amenity_groups: {
      category: string;
      items: {
        name: string;
        available: boolean;
      }[];
    }[];
  };

  room_management: {
    availability: {
      current_status: string;
    };
  };

  // Derived fields added by the API
  price_per_night?: number | null;
  amenities?: string[];
  average_rating?: number | null;
  review_count?: number;
}

export interface RoomTypeSummary {
  room_type: string;
  room_count: number;
  min_price: number | null;
  max_price: number | null;
  max_guests: number;
  amenities: string[];
}

export interface RoomTypesResponse {
  room_types: RoomTypeSummary[];
  amenities: string[];
}

export type RoomSort =
  'room_number' | 'price_asc' | 'price_desc' | 'capacity_desc' | 'rating_desc';

// Every filter the /rooms/search endpoint understands
export interface RoomSearchFilters {
  roomTypes?: string[];
  amenities?: string[];
  minPrice?: number | null;
  maxPrice?: number | null;
  guests?: number | null;
  checkIn?: string | null;
  checkOut?: string | null;
  q?: string | null;
  sort?: RoomSort;
  page?: number;
  perPage?: number;
}

export interface RoomAvailability {
  room_id: number;
  room_status: string;
  price_per_night: number | null;
  maximum_guests: number;
  booked_ranges: { check_in: string; check_out: string }[];
  check_in?: string;
  check_out?: string;
  available?: boolean;
  reason?: string | null;
  total_nights?: number;
  total_price?: number;
}

@Injectable({
  providedIn: 'root'
})
export class RoomDataService {

  private http = inject(HttpClient);

  private apiUrl = `${environment.apiUrl}/rooms`;

  // Room types rarely change, so the response is cached and shared
  private roomTypes$ = this.http
    .get<RoomTypesResponse>(`${environment.apiUrl}/room-types`)
    .pipe(shareReplay({ bufferSize: 1, refCount: false }));

  getRooms(): Observable<Room[]> {
    return this.http.get<Room[]>(this.apiUrl);
  }

  getRoomTypes(): Observable<RoomTypesResponse> {
    return this.roomTypes$;
  }

  // Build the querystring from the filters and call /rooms/search
  searchRooms(filters: RoomSearchFilters): Observable<Paginated<Room>> {
    return this.http.get<Paginated<Room>>(`${this.apiUrl}/search`, {
      params: RoomDataService.toParams(filters)
    });
  }

  getRoomById(roomId: number): Observable<Room> {
    return this.http.get<Room>(`${this.apiUrl}/${roomId}`);
  }

  checkAvailability(
    roomId: number,
    checkIn?: string,
    checkOut?: string,
    ignoreBookingId?: number
  ): Observable<RoomAvailability> {

    let params = new HttpParams();

    if (checkIn && checkOut) {
      params = params.set('check_in', checkIn).set('check_out', checkOut);
    }

    if (ignoreBookingId) {
      params = params.set('ignore_booking_id', ignoreBookingId);
    }

    return this.http.get<RoomAvailability>(
      `${this.apiUrl}/${roomId}/availability`,
      { params }
    );
  }

  static toParams(filters: RoomSearchFilters): HttpParams {
    let params = new HttpParams();

    // Multi-valued parameters are sent as repeated keys
    for (const type of filters.roomTypes ?? []) {
      params = params.append('room_type', type);
    }

    for (const amenity of filters.amenities ?? []) {
      params = params.append('amenities', amenity);
    }

    const single: [string, string | number | null | undefined][] = [
      ['min_price', filters.minPrice],
      ['max_price', filters.maxPrice],
      ['guests', filters.guests],
      ['check_in', filters.checkIn],
      ['check_out', filters.checkOut],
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

    return params;
  }

}
