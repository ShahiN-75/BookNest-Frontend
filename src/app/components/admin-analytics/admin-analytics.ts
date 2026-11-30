
import {
  Component,
  OnInit,
  OnDestroy,
  inject
} from '@angular/core';

import {
  CurrencyPipe,
  DecimalPipe
} from '@angular/common';

import {
  HttpErrorResponse
} from '@angular/common/http';

import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { forkJoin, Subscription } from 'rxjs';

import {
  AnalyticsDataService,
  BookingStatistics,
  MonthlyOccupancy,
  AverageStay,
  MonthlyRevenue,
  RoomUtilisation,
  RoomUtilisationItem
} from '../../services/analytics-data';

interface AnalyticsReport {
  statistics: BookingStatistics;
  occupancy: MonthlyOccupancy;
  averageStay: AverageStay;
  revenue: MonthlyRevenue;
  utilisation: RoomUtilisation;
}

@Component({
  selector: 'app-admin-analytics',
  imports: [
    FormsModule,
    RouterLink,
    CurrencyPipe,
    DecimalPipe
  ],
  templateUrl: './admin-analytics.html',
  styleUrl: './admin-analytics.css'
})
export class AdminAnalytics implements OnInit, OnDestroy {

  private analyticsService = inject(AnalyticsDataService);

  private requestSubscription?: Subscription;

  selectedMonth = this.getCurrentMonth();
  loadedMonth = '';

  report: AnalyticsReport | null = null;

  isLoading = false;
  errorMessage = '';
  lastUpdated = '';

  roomSearch = '';
  sortBy: 'utilisation' | 'nights' | 'room' = 'utilisation';
  showAllRooms = false;

  ngOnInit(): void {
    this.loadReports();
  }

  ngOnDestroy(): void {
    this.requestSubscription?.unsubscribe();
  }

  // Set the month using the browser's local date
  private getCurrentMonth(): string {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(
      today.getMonth() + 1
    ).padStart(2, '0');

    return `${year}-${month}`;
  }

  get selectedMonthLabel(): string {
    const month = this.loadedMonth || this.selectedMonth;

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return 'Selected Month';
    }

    const [year, monthNumber] = month
      .split('-')
      .map(Number);

    return new Date(
      year,
      monthNumber - 1,
      1
    ).toLocaleDateString('en-GB', {
      month: 'long',
      year: 'numeric'
    });
  }

  // Fetch all five reports from Flask
  loadReports(): void {

    const month = this.selectedMonth;

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      this.errorMessage =
        'Please select a valid month in YYYY-MM format.';
      return;
    }

    this.requestSubscription?.unsubscribe();

    this.isLoading = true;
    this.errorMessage = '';
    this.report = null;
    this.showAllRooms = false;

    this.requestSubscription = forkJoin({

      statistics:
        this.analyticsService.getStatistics(),

      occupancy:
        this.analyticsService.getOccupancy(month),

      averageStay:
        this.analyticsService.getAverageStay(),

      revenue:
        this.analyticsService.getMonthlyRevenue(month),

      utilisation:
        this.analyticsService.getRoomUtilisation(month)

    }).subscribe({

      next: (data: AnalyticsReport) => {
        this.report = data;
        this.loadedMonth = month;
        this.isLoading = false;

        this.lastUpdated = new Date().toLocaleString(
          'en-GB',
          {
            dateStyle: 'medium',
            timeStyle: 'short'
          }
        );
      },

      error: (error: HttpErrorResponse) => {
        this.isLoading = false;
        this.errorMessage = this.getErrorMessage(error);
      }

    });
  }

  private getErrorMessage(
    error: HttpErrorResponse
  ): string {

    if (error.status === 0) {
      return 'Cannot connect to Flask. Please check that the backend is running on port 5000.';
    }

    if (error.status === 401 || error.status === 403) {
      return 'Administrator access is required. Please sign in using your admin account.';
    }

    const message = error.error?.message;

    if (typeof message === 'string' && message.trim()) {
      return message;
    }

    return 'Unable to load analytics data. Please try again.';
  }

  // Keep percentage bars within their display bounds
  safePercentage(value: number): number {
    if (!Number.isFinite(value)) {
      return 0;
    }

    return Math.max(0, Math.min(100, value));
  }

  // Top five rooms by utilisation
  get topRooms(): RoomUtilisationItem[] {
    const rooms = this.report?.utilisation.rooms ?? [];

    return [...rooms]
      .sort(
        (a, b) =>
          b.utilisation_rate - a.utilisation_rate
      )
      .slice(0, 5);
  }

  // Search and sort the room report
  get filteredRooms(): RoomUtilisationItem[] {

    const rooms = this.report?.utilisation.rooms ?? [];
    const search = this.roomSearch.trim().toLowerCase();

    return [...rooms]
      .filter(room => {

        return (
          String(room.room_id).includes(search) ||
          String(room.room_number)
            .toLowerCase()
            .includes(search) ||
          String(room.room_type)
            .toLowerCase()
            .includes(search)
        );
      })
      .sort((a, b) => {

        if (this.sortBy === 'nights') {
          return b.booked_nights - a.booked_nights;
        }

        if (this.sortBy === 'room') {
          return String(a.room_number).localeCompare(
            String(b.room_number),
            undefined,
            { numeric: true }
          );
        }

        return b.utilisation_rate - a.utilisation_rate;
      });
  }

  get visibleRooms(): RoomUtilisationItem[] {
    const rooms = this.filteredRooms;

    return this.showAllRooms
      ? rooms
      : rooms.slice(0, 10);
  }

  clearRoomSearch(): void {
    this.roomSearch = '';
    this.sortBy = 'utilisation';
    this.showAllRooms = false;
  }
}
