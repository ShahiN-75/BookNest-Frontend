import { RoomImagePipe } from './room-image-pipe';
import { StatusLabelPipe } from './status-label-pipe';

describe('StatusLabelPipe', () => {
  const pipe = new StatusLabelPipe();

  it('turns API codes into readable labels', () => {
    expect(pipe.transform('checked_in')).toBe('Checked in');
    expect(pipe.transform('no-show')).toBe('No show');
    expect(pipe.transform('CONFIRMED')).toBe('Confirmed');
  });

  it('returns an empty string for missing values', () => {
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
  });
});

describe('RoomImagePipe', () => {
  const pipe = new RoomImagePipe();

  it('maps a room type to its photo', () => {
    expect(pipe.transform('Suite')).toBe('/images/rooms/suite.jpg');
    expect(pipe.transform('Family Room')).toBe('/images/rooms/family-room.jpg');
  });

  it('falls back to a default photo', () => {
    expect(pipe.transform('Treehouse')).toBe('/images/rooms/standard-double.jpg');
    expect(pipe.transform(null)).toBe('/images/rooms/standard-double.jpg');
  });
});
