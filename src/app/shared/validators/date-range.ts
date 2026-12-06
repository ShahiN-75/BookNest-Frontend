import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

// Today's date as YYYY-MM-DD in the user's local time zone
export function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

// Add days to a YYYY-MM-DD date string
export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) {
    return 0;
  }

  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);

  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return 0;
  }

  return Math.max(0, Math.round((end - start) / 86400000));
}

/**
 * Cross-field validator for a form group with checkIn and checkOut controls.
 *
 * Errors: pastCheckIn, checkOutBeforeCheckIn, stayTooLong
 */
export function dateRangeValidator(maxNights = 30, allowPast = false): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const checkIn: string = group.get('checkIn')?.value ?? '';
    const checkOut: string = group.get('checkOut')?.value ?? '';

    if (!checkIn || !checkOut) {
      return null;
    }

    if (!allowPast && checkIn < todayIso()) {
      return { pastCheckIn: true };
    }

    if (checkOut <= checkIn) {
      return { checkOutBeforeCheckIn: true };
    }

    if (nightsBetween(checkIn, checkOut) > maxNights) {
      return { stayTooLong: { max: maxNights } };
    }

    return null;
  };
}
