import { FormControl, FormGroup } from '@angular/forms';

import { addDays, dateRangeValidator, nightsBetween, todayIso } from './date-range';

describe('date range helpers', () => {
  const group = (checkIn: string, checkOut: string) =>
    new FormGroup({ checkIn: new FormControl(checkIn), checkOut: new FormControl(checkOut) });

  it('adds days across month and year ends', () => {
    expect(addDays('2030-01-31', 1)).toBe('2030-02-01');
    expect(addDays('2030-12-31', 1)).toBe('2031-01-01');
    expect(addDays('2032-02-28', 1)).toBe('2032-02-29');
  });

  it('counts nights between two dates', () => {
    expect(nightsBetween('2030-03-01', '2030-03-04')).toBe(3);
    expect(nightsBetween('', '2030-03-04')).toBe(0);
    expect(nightsBetween('2030-03-04', '2030-03-01')).toBe(0);
  });

  it('accepts a valid future stay', () => {
    const start = addDays(todayIso(), 5);
    expect(dateRangeValidator()(group(start, addDays(start, 2)))).toBeNull();
  });

  it('ignores the check until both dates are filled in', () => {
    expect(dateRangeValidator()(group('', ''))).toBeNull();
  });

  it('rejects a check-in in the past', () => {
    const start = addDays(todayIso(), -1);
    expect(dateRangeValidator()(group(start, addDays(start, 2)))).toEqual({ pastCheckIn: true });
  });

  it('allows past dates when asked (e.g. editing an old booking)', () => {
    const start = addDays(todayIso(), -10);
    expect(dateRangeValidator(30, true)(group(start, addDays(start, 2)))).toBeNull();
  });

  it('rejects check-out on or before check-in', () => {
    const start = addDays(todayIso(), 3);
    expect(dateRangeValidator()(group(start, start))).toEqual({ checkOutBeforeCheckIn: true });
  });

  it('rejects stays longer than the maximum', () => {
    const start = addDays(todayIso(), 1);
    expect(dateRangeValidator(30)(group(start, addDays(start, 31))))
      .toEqual({ stayTooLong: { max: 30 } });
  });
});
