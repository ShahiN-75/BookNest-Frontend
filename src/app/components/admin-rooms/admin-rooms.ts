
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';

import { Room } from '../../services/room-data';
import {
  AdminRoomDataService,
  RoomStatus
} from '../../services/admin-room-data';
import { ConfirmDialogService } from '../../core/services/confirm-dialog';
import { ToastService } from '../../core/services/toast';
import { RoomDataService } from '../../services/room-data';

@Component({
  selector: 'app-admin-rooms',
  imports: [FormsModule, RouterLink],
  templateUrl: './admin-rooms.html',
  styleUrl: './admin-rooms.css'
})
export class AdminRooms implements OnInit {

  private roomService = inject(AdminRoomDataService);
  private roomData = inject(RoomDataService);
  private confirm = inject(ConfirmDialogService);
  private toast = inject(ToastService);

  rooms: Room[] = [];
  isLoading = true;
  isCreating = false;
  busyRoomId: number | null = null;

  errorMessage = '';
  successMessage = '';
  searchTerm = '';

  roomTypes: string[] = [];

  // New room form
  newRoomType = 'Standard Double';
  newRoomId: number | null = null;
  newRoomNumber = '';
  newDescription = '';
  newGuests: number | null = 2;
  newPrice: number | null = null;

  // Edit room price
  editingRoomId: number | null = null;
  priceDraft: number | null = null;

  ngOnInit(): void {
    this.loadRooms();

    // Room categories come from the API rather than a hard-coded list
    this.roomData.getRoomTypes().subscribe({
      next: data => {
        this.roomTypes = data.room_types.map(type => type.room_type);
        this.newRoomType = this.roomTypes[0] ?? this.newRoomType;
      }
    });
  }

  loadRooms(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.roomService.getRooms().subscribe({
      next: (data) => {
        this.rooms = data.sort(
          (a, b) => a.room_id - b.room_id
        );
        this.isLoading = false;
      },
      error: () => {
        this.errorMessage = 'Unable to load rooms.';
        this.isLoading = false;
      }
    });
  }

  get filteredRooms(): Room[] {
    const query = this.searchTerm.trim().toLowerCase();

    return this.rooms.filter(room =>
      String(room.room_id).includes(query) ||
      room.room_number.toLowerCase().includes(query) ||
      room.room_type.toLowerCase().includes(query)
    );
  }

  getPrice(room: Room): number {
    return room.pricing.rate_plans[0]
      ?.rate_details.base_price_per_night ?? 0;
  }

  // Open the price editing field
  editPrice(room: Room): void {
    this.editingRoomId = room.room_id;
    this.priceDraft = this.getPrice(room);
  }

  // Save the new price to Flask
  savePrice(roomId: number): void {

    if (
      this.priceDraft === null ||
      !Number.isFinite(this.priceDraft) ||
      this.priceDraft < 0
    ) {
      this.errorMessage = 'Enter a valid room price.';
      return;
    }

    const price = this.priceDraft;

    this.errorMessage = '';
    this.successMessage = '';
    this.busyRoomId = roomId;

    this.roomService.updateRoomPrice(roomId, price)
      .pipe(finalize(() => this.busyRoomId = null))
      .subscribe({
        next: () => {
          this.editingRoomId = null;
          this.successMessage =
            `Room ${roomId} price updated successfully.`;
          this.loadRooms();
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage =
            error.error?.message || 'Unable to update room.';
        }
      });
  }

  // Add a room using the existing category structure
  addRoom(): void {

    const roomId = this.newRoomId;
    const roomNumber = this.newRoomNumber.trim();
    const guests = this.newGuests;
    const price = this.newPrice;

    if (
      roomId === null ||
      !Number.isInteger(roomId) ||
      roomId <= 0 ||
      !roomNumber ||
      guests === null ||
      !Number.isInteger(guests) ||
      guests < 1 ||
      price === null ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      this.errorMessage =
        'Enter a valid room ID, number, capacity and price.';
      return;
    }

    if (this.rooms.some(room =>
      room.room_id === roomId ||
      room.room_number === roomNumber
    )) {
      this.errorMessage =
        'Room ID or room number already exists.';
      return;
    }

    const template = this.rooms.find(
      room => room.room_type === this.newRoomType
    );

    if (!template || !template.pricing.rate_plans[0]) {
      this.errorMessage =
        'No template room found for this category.';
      return;
    }

    // Copy the nested structure from an existing room
    const { room_type: _type, ...newRoom } =
      structuredClone(template);

    newRoom.room_id = roomId;
    newRoom.room_number = roomNumber;

    newRoom.room_information.description =
      this.newDescription.trim() ||
      `${this.newRoomType} room for up to ${guests} guests`;

    newRoom.room_information.occupancy.maximum_guests =
      guests;

    newRoom.pricing.rate_plans[0]
      .rate_details.base_price_per_night = price;

    newRoom.room_management.availability.current_status =
      'available';

    this.errorMessage = '';
    this.successMessage = '';
    this.isCreating = true;

    this.roomService.addRoom(this.newRoomType, newRoom)
      .pipe(finalize(() => this.isCreating = false))
      .subscribe({
        next: () => {
          this.successMessage =
            `Room ${roomNumber} added successfully.`;

          this.newRoomId = null;
          this.newRoomNumber = '';
          this.newDescription = '';
          this.newPrice = null;

          this.loadRooms();
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage =
            error.error?.message || 'Unable to add room.';
        }
      });
  }

  // Delete an existing room
  async deleteRoom(room: Room): Promise<void> {

    if (this.busyRoomId !== null) {
      return;
    }

    const confirmed = await this.confirm.ask({
      title: `Delete room ${room.room_number}?`,
      message: 'Rooms with booking history cannot be deleted. Close the room for maintenance instead if it has past stays.',
      confirmText: 'Delete room',
      danger: true
    });

    if (!confirmed) {
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';
    this.busyRoomId = room.room_id;

    this.roomService.deleteRoom(room.room_id)
      .pipe(finalize(() => this.busyRoomId = null))
      .subscribe({
        next: () => {
          this.successMessage =
            `Room ${room.room_number} deleted successfully.`;
          this.loadRooms();
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage =
            error.error?.message || 'Unable to delete room.';
        }
      });
  }

  // Open a room for booking or close it for maintenance
  setStatus(room: Room, status: RoomStatus): void {

    if (this.busyRoomId !== null) {
      return;
    }

    this.errorMessage = '';
    this.busyRoomId = room.room_id;

    this.roomService.updateRoomStatus(room.room_id, status)
      .pipe(finalize(() => this.busyRoomId = null))
      .subscribe({
        next: () => {
          this.toast.success(
            status === 'available'
              ? `Room ${room.room_number} is open for bookings.`
              : `Room ${room.room_number} is closed for maintenance.`
          );
          this.loadRooms();
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = error.error?.message || 'Unable to change the room status.';
        }
      });
  }
}
