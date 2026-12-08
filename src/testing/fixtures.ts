import type { Booking as __BookNestTestBooking } from '../app/services/booking-data';
import { Room, RoomTypesResponse } from '../app/services/room-data';

// Sample data shaped exactly like the Flask API responses (used by specs only)
export function sampleRoom(overrides: Partial<Room> = {}): Room {
  return {
    room_id: 101,
    room_number: '101',
    room_type: 'Standard Double',
    price_per_night: 75,
    amenities: ['WiFi', 'TV', 'Tea/Coffee'],
    average_rating: 4,
    review_count: 2,
    facilities: {
      amenity_groups: [
        { category: 'Connectivity', items: [{ available: true, name: 'WiFi' }] },
        { category: 'Entertainment', items: [{ available: true, name: 'TV' }] }
      ]
    },
    pricing: {
      rate_plans: [
        { plan_name: 'Standard Rate', rate_details: { base_price_per_night: 75, rate_unit: 'night' } }
      ]
    },
    room_information: {
      description: 'Standard Double room for up to 2 guests',
      occupancy: { maximum_guests: 2 }
    },
    room_management: { availability: { current_status: 'available' } },
    ...overrides
  } as Room;
}

export const sampleRoomTypes: RoomTypesResponse = {
  room_types: [
    { room_type: 'Standard Double', room_count: 8, min_price: 75, max_price: 75, max_guests: 2,
      amenities: ['TV', 'Tea/Coffee', 'WiFi'] },
    { room_type: 'Suite', room_count: 2, min_price: 250, max_price: 250, max_guests: 4,
      amenities: ['WiFi', 'Living Area'] }
  ],
  amenities: ['Living Area', 'TV', 'Tea/Coffee', 'WiFi']
} as RoomTypesResponse;

export function sampleBooking(overrides: Partial<__BookNestTestBooking> = {}): __BookNestTestBooking {
  return {
    booking_id: 1042,
    user_id: 7,
    room_id: 101,
    room_number: '101',
    room_type: 'Standard Double',
    review_id: null,
    reservation: {
      status: 'confirmed',
      stay: { check_in: '2030-03-01', check_out: '2030-03-03', total_nights: 2 }
    },
    guest_information: { party: [{ type: 'adult', count: 2 }, { type: 'child', count: 0 }] },
    booking_preferences: { meal: { code: 'BB' } },
    payment_summary: { pricing: { price_per_night: 75, total_nights: 2, total_price: 150 } },
    ...overrides
  };
}
