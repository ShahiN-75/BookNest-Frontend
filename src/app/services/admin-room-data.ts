import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import { Room, RoomDataService } from './room-data';

export type RoomStatus = 'available' | 'maintenance' | 'out_of_service';

@Injectable({
  providedIn: 'root'
})
export class AdminRoomDataService {

  private http = inject(HttpClient);
  private roomService = inject(RoomDataService);

  private apiUrl = `${environment.apiUrl}/rooms`;

  // Get all rooms
  getRooms(): Observable<Room[]> {
    return this.roomService.getRooms();
  }

  // Add a room to an existing category
  addRoom(
    roomType: string,
    room: Omit<Room, 'room_type'>
  ): Observable<{ message: string; room_id: number }> {
    return this.http.post<{ message: string; room_id: number }>(
      this.apiUrl,
      { room_type: roomType, room }
    );
  }

  // Update a room's nightly price
  updateRoomPrice(roomId: number, price: number): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(
      `${this.apiUrl}/${roomId}`,
      { base_price: price }
    );
  }

  // Open a room or close it for maintenance
  updateRoomStatus(roomId: number, status: RoomStatus): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(
      `${this.apiUrl}/${roomId}`,
      { current_status: status }
    );
  }

  // Delete a room
  deleteRoom(roomId: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/${roomId}`);
  }
}
