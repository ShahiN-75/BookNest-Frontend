
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { Room, RoomDataService } from '../../services/room-data';

@Component({
  selector: 'app-home',
  imports: [FormsModule, RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.css'
})
export class Home implements OnInit {

  private roomService = inject(RoomDataService);

  rooms: Room[] = [];
  featuredRooms: Room[] = [];
  displayedRooms: Room[] = [];

  selectedRoomType = '';
  selectedGuests = 2;

  isLoading = true;
  errorMessage = '';
  hasSearched = false;
  matchingCount = 0;

  readonly roomTypes = [
    'Standard Double',
    'Standard Twin',
    'Superior Double',
    'Deluxe Double',
    'Family Room',
    'Executive Room',
    'Suite'
  ];

  ngOnInit(): void {

    this.roomService.getRooms().subscribe({
      next: (data) => {

        this.rooms = data;

        const availableRooms = data.filter(
          room => this.isAvailable(room)
        );

        // Select different categories for the homepage
        const featuredTypes = [
          'Standard Double',
          'Family Room',
          'Suite'
        ];

        const selected: Room[] = [];

        for (const type of featuredTypes) {
          const room = availableRooms.find(
            item => item.room_type === type
          );

          if (room && !selected.includes(room)) {
            selected.push(room);
          }
        }

        // Fill any remaining spaces with other available rooms
        for (const room of availableRooms) {
          if (selected.length >= 3) {
            break;
          }

          if (!selected.includes(room)) {
            selected.push(room);
          }
        }

        this.featuredRooms = selected.slice(0, 3);
        this.displayedRooms = [...this.featuredRooms];

        this.isLoading = false;
      },

      error: (error) => {
        this.errorMessage =
          'Room information is temporarily unavailable.';

        this.isLoading = false;

        console.error('Error loading homepage rooms:', error);
      }
    });
  }

  // Search the rooms loaded from the Flask API
  searchRooms(): void {

    this.hasSearched = true;

    const matches = this.rooms.filter(room => {

      const matchesType =
        !this.selectedRoomType ||
        room.room_type === this.selectedRoomType;

      const matchesGuests =
        room.room_information.occupancy.maximum_guests
        >= this.selectedGuests;

      return (
        this.isAvailable(room) &&
        matchesType &&
        matchesGuests
      );
    });

    this.matchingCount = matches.length;
    this.displayedRooms = matches.slice(0, 6);

    document.getElementById('featured-rooms')
      ?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
  }

  clearSearch(): void {
    this.selectedRoomType = '';
    this.selectedGuests = 2;
    this.hasSearched = false;
    this.displayedRooms = [...this.featuredRooms];
  }

  // Check the room's current status
  private isAvailable(room: Room): boolean {

    const status =
      room.room_management.availability.current_status;

    return status.trim().toLowerCase() === 'available';
  }

  // Select an image for the room category
  getRoomImage(roomType: string): string {

    const images: Record<string, string> = {
      'Standard Double': 'standard-double.jpg',
      'Standard Twin': 'standard-twin.jpg',
      'Superior Double': 'superior-double.jpg',
      'Deluxe Double': 'deluxe-double.jpg',
      'Family Room': 'family-room.jpg',
      'Executive Room': 'executive-room.jpg',
      'Suite': 'suite.jpg'
    };

    const filename = images[roomType] || 'standard-double.jpg';

    return `/images/rooms/${filename}`;
  }

  // Display the correct nightly price
  getRoomPrice(room: Room): number | null {

    const plans = room.pricing.rate_plans;

    const selectedPlan =
      plans.find(plan => plan.plan_name === 'Standard Rate')
      || plans[0];

    const price =
      selectedPlan?.rate_details.base_price_per_night;

    return typeof price === 'number' && Number.isFinite(price)
      ? price
      : null;
  }

}
