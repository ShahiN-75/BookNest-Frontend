import { Pipe, PipeTransform } from '@angular/core';

/**
 * Turns API status codes into readable text, e.g. "checked_in" -> "Checked in".
 */
@Pipe({
  name: 'statusLabel'
})
export class StatusLabelPipe implements PipeTransform {
  transform(status: string | null | undefined): string {
    if (!status) {
      return '';
    }

    const text = status.replace(/[_-]+/g, ' ').trim().toLowerCase();
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
}
