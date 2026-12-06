import { Pipe, PipeTransform } from '@angular/core';

const ROOM_IMAGES: Record<string, string> = {
  'Standard Double': 'standard-double.jpg',
  'Standard Twin': 'standard-twin.jpg',
  'Superior Double': 'superior-double.jpg',
  'Deluxe Double': 'deluxe-double.jpg',
  'Family Room': 'family-room.jpg',
  'Executive Room': 'executive-room.jpg',
  'Suite': 'suite.jpg'
};

/**
 * Maps a room type to its representative photo.
 * Usage: <img [src]="room.room_type | roomImage">
 */
@Pipe({
  name: 'roomImage'
})
export class RoomImagePipe implements PipeTransform {
  transform(roomType: string | null | undefined): string {
    const file = (roomType && ROOM_IMAGES[roomType]) || 'standard-double.jpg';
    return `/images/rooms/${file}`;
  }
}
