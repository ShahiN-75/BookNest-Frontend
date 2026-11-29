
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

import { AuthService } from './auth';
import { Room, RoomDataService } from './room-data';

@Injectable({
  providedIn: 'root'
})
export class AdminRoomDataService {

  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private roomService = inject(RoomDataService);

  private apiUrl = 'http://127.0.0.1:5000/api/v1.0/rooms';

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({
      'x-access-token': this.auth.getToken() || ''
    });
  }

  // Get all rooms
  getRooms(): Observable<Room[]> {
    return this.roomService.getRooms();
  }

  // Add a room to an existing category
  addRoom(
    roomType: string,
    room: Omit<Room, 'room_type'>
  ): Observable<{ message: string; room_id: number }> {

    return this.http.post<{
      message: string;
      room_id: number;
    }>(
      this.apiUrl,
      {
        room_type: roomType,
        room
      },
      { headers: this.getHeaders() }
    );
  }

  // Update a room's nightly price
  updateRoomPrice(
    roomId: number,
    price: number
  ): Observable<{ message: string }> {

    return this.http.put<{ message: string }>(
      `${this.apiUrl}/${roomId}`,
      { base_price: price },
      { headers: this.getHeaders() }
    );
  }

  // Delete a room
  deleteRoom(
    roomId: number
  ): Observable<{ message: string }> {

    return this.http.delete<{ message: string }>(
      `${this.apiUrl}/${roomId}`,
      { headers: this.getHeaders() }
    );
  }
}
