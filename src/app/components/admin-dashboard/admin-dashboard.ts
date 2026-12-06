
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin } from 'rxjs';

import {
  AdminDataService,
  BookingStatistics
} from '../../services/admin-data';

import { Booking } from '../../services/booking-data';

@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink],
  templateUrl: './admin-dashboard.html',
  styleUrl: './admin-dashboard.css'
})
export class AdminDashboard implements OnInit {

  private adminService = inject(AdminDataService);

  statistics: BookingStatistics | null = null;
  bookings: Booking[] = [];

  isLoading = true;
  errorMessage = '';

  ngOnInit(): void {
    this.loadDashboard();
  }

  loadDashboard(): void {

    this.isLoading = true;
    this.errorMessage = '';

    forkJoin({
      statistics: this.adminService.getStatistics(),
      bookings: this.adminService.getRecentBookings(8)
    }).subscribe({
      next: (result) => {
        this.statistics = result.statistics;
        this.bookings = result.bookings;
        this.isLoading = false;
      },
      error: (error: HttpErrorResponse) => {
        if (error.status === 403) {
          this.errorMessage =
            'Administrator access is required.';
        } else if (error.status === 401) {
          this.errorMessage =
            'Your session has expired. Please log in again.';
        } else {
          this.errorMessage =
            'Unable to load dashboard information.';
        }

        this.isLoading = false;
      }
    });
  }

  get recentBookings(): Booking[] {
    return [...this.bookings]
      .sort((a, b) =>
        b.reservation.stay.check_in.localeCompare(
          a.reservation.stay.check_in
        )
      )
      .slice(0, 8);
  }

}
