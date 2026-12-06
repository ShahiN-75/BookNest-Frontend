
import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin, Subscription, map } from 'rxjs';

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

interface MonthlyTrend {
  month: string;
  label: string;
  revenue: number;
  occupancyRate: number;
  occupiedRoomNights: number;
  bookedNights: number;
}

@Component({
  selector: 'app-admin-analytics',
  imports: [FormsModule, RouterLink, CurrencyPipe, DecimalPipe],
  templateUrl: './admin-analytics.html',
  styleUrl: './admin-analytics.css'
})
export class AdminAnalytics implements OnInit, OnDestroy {

  private analyticsService = inject(AnalyticsDataService);

  private mainSubscription?: Subscription;
  private trendSubscription?: Subscription;

  selectedMonth = this.currentMonth();
  loadedMonth = '';

  report: AnalyticsReport | null = null;

  isLoading = false;
  errorMessage = '';
  lastUpdated = '';

  trend: MonthlyTrend[] = [];
  isTrendLoading = false;
  trendError = '';
  exportMessage = '';

  roomSearch = '';
  sortBy: 'utilisation' | 'nights' | 'room' = 'utilisation';
  showAllRooms = false;

  ngOnInit(): void {
    this.loadReports();
  }

  ngOnDestroy(): void {
    this.mainSubscription?.unsubscribe();
    this.trendSubscription?.unsubscribe();
  }

  // Get current month
  private currentMonth(): string {
    const today = new Date();

    return `${today.getFullYear()}-${String(
      today.getMonth() + 1
    ).padStart(2, '0')}`;
  }

  // Validate selected month
  private isValidMonth(month: string): boolean {
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
  }

  private monthLabel(
    month: string,
    short = false
  ): string {

    if (!this.isValidMonth(month)) {
      return 'Selected Month';
    }

    const [year, monthNumber] = month.split('-').map(Number);

    return new Date(
      year,
      monthNumber - 1,
      1
    ).toLocaleDateString('en-GB', {
      month: short ? 'short' : 'long',
      year: short ? '2-digit' : 'numeric'
    });
  }

  get selectedMonthLabel(): string {
    return this.monthLabel(
      this.loadedMonth || this.selectedMonth
    );
  }

  // Generate six months ending at the selected month
  private previousSixMonths(endMonth: string): string[] {

    const [year, monthNumber] = endMonth.split('-').map(Number);
    const months: string[] = [];

    for (let offset = 5; offset >= 0; offset--) {

      const date = new Date(
        year,
        monthNumber - 1 - offset,
        1
      );

      months.push(
        `${date.getFullYear()}-${String(
          date.getMonth() + 1
        ).padStart(2, '0')}`
      );
    }

    return months;
  }

  // Load all five main Flask analytics endpoints
  loadReports(): void {

    const month = this.selectedMonth;

    if (!this.isValidMonth(month)) {
      this.errorMessage =
        'Please select a valid month (YYYY-MM).';
      return;
    }

    this.mainSubscription?.unsubscribe();
    this.trendSubscription?.unsubscribe();

    this.isLoading = true;
    this.isTrendLoading = true;

    this.errorMessage = '';
    this.trendError = '';
    this.exportMessage = '';

    this.report = null;
    this.trend = [];
    this.showAllRooms = false;

    this.mainSubscription = forkJoin({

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
        this.errorMessage = this.describeError(error);
      }

    });

    // Load history separately from the main report
    this.loadTrend(month);
  }

  // Fetch revenue and occupancy for six months
  private loadTrend(endMonth: string): void {

    this.trendSubscription?.unsubscribe();

    this.isTrendLoading = true;
    this.trendError = '';
    this.trend = [];

    const requests = this.previousSixMonths(endMonth).map(
      month =>

        forkJoin({

          occupancy:
            this.analyticsService.getOccupancy(month),

          revenue:
            this.analyticsService.getMonthlyRevenue(month)

        }).pipe(

          map(({ occupancy, revenue }): MonthlyTrend => ({
            month,
            label: this.monthLabel(month, true),
            revenue: revenue.total_booking_revenue,
            occupancyRate: occupancy.occupancy_rate,
            occupiedRoomNights:
              occupancy.occupied_room_nights,
            bookedNights:
              revenue.total_booked_nights
          }))

        )
    );

    this.trendSubscription = forkJoin(requests).subscribe({

      next: months => {
        this.trend = months;
        this.isTrendLoading = false;
      },

      error: (error: HttpErrorResponse) => {
        this.trendError = this.describeError(error);
        this.isTrendLoading = false;
      }

    });
  }

  // Retry historical chart requests
  retryTrend(): void {

    if (this.loadedMonth && !this.isTrendLoading) {
      this.loadTrend(this.loadedMonth);
    }
  }

  // API error messages
  private describeError(
    error: HttpErrorResponse
  ): string {

    if (error.status === 0) {
      return 'Cannot connect to Flask. Check that the backend is running on port 5000.';
    }

    if (error.status === 401 || error.status === 403) {
      return 'Administrator access is required. Please sign in using your admin account.';
    }

    if (typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return 'Unable to load report data. Please try again.';
  }

  // Limit progress indicators to 0-100%
  safePercentage(value: number): number {

    return Number.isFinite(value)
      ? Math.max(0, Math.min(100, value))
      : 0;
  }

  // Room-nights that were not occupied
  get unoccupiedRoomNights(): number {

    if (!this.report) {
      return 0;
    }

    return Math.max(
      0,
      this.report.occupancy.available_room_nights -
      this.report.occupancy.occupied_room_nights
    );
  }

  // Largest monthly booking value in chart
  get maxTrendRevenue(): number {

    return Math.max(
      0,
      ...this.trend.map(item => item.revenue)
    );
  }

  // Largest occupancy percentage in chart
  get maxTrendOccupancy(): number {

    return Math.max(
      0,
      ...this.trend.map(item => item.occupancyRate)
    );
  }

  // Calculate relative booking value bar width
  revenueBarWidth(value: number): number {

    const maximum = this.maxTrendRevenue;

    return maximum > 0
      ? this.safePercentage((value / maximum) * 100)
      : 0;
  }

  // Calculate relative occupancy bar width
  occupancyBarWidth(value: number): number {

    const maximum = this.maxTrendOccupancy;

    return maximum > 0
      ? this.safePercentage((value / maximum) * 100)
      : 0;
  }

  // Top 5 rooms with at least one booked night
  get topRooms(): RoomUtilisationItem[] {

    return [...(this.report?.utilisation.rooms ?? [])]

      .filter(room => room.booked_nights > 0)

      .sort(
        (a, b) =>
          b.utilisation_rate - a.utilisation_rate ||
          b.booked_nights - a.booked_nights
      )

      .slice(0, 5);
  }

  // Search and sort the detailed room table
  get filteredRooms(): RoomUtilisationItem[] {

    const rooms = this.report?.utilisation.rooms ?? [];
    const search = this.roomSearch.trim().toLowerCase();

    return [...rooms]

      .filter(room =>
        String(room.room_id).includes(search) ||
        String(room.room_number)
          .toLowerCase()
          .includes(search) ||
        String(room.room_type)
          .toLowerCase()
          .includes(search)
      )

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

    return this.showAllRooms
      ? this.filteredRooms
      : this.filteredRooms.slice(0, 10);
  }

  clearRoomSearch(): void {
    this.roomSearch = '';
    this.sortBy = 'utilisation';
    this.showAllRooms = false;
  }

  // Prepare a value for CSV export
  private csvCell(value: string | number): string {

    const text = String(value);

    // Protect spreadsheet applications from text formulas
    const safe = /^[\s]*[=+@\-]/.test(text)
      ? `'${text}`
      : text;

    return `"${safe.replace(/"/g, '""')}"`;
  }

  // Download the room utilisation report
  exportRoomUtilisationCsv(): void {

    if (!this.report || this.filteredRooms.length === 0) {
      return;
    }

    const headers = [
      'Month',
      'Room ID',
      'Room Number',
      'Room Type',
      'Bookings',
      'Booked Nights',
      'Nights in Month',
      'Utilisation Percentage'
    ];

    const records = this.filteredRooms.map(room => [
      this.loadedMonth,
      room.room_id,
      room.room_number,
      room.room_type,
      room.total_bookings,
      room.booked_nights,
      room.available_nights,
      room.utilisation_rate.toFixed(2)
    ]);

    const csv = [headers, ...records]

      .map(row =>
        row.map(cell => this.csvCell(cell)).join(',')
      )

      .join('\r\n');

    // Create the CSV file
    const file = new Blob(
      ['\uFEFF', csv],
      {
        type: 'text/csv;charset=utf-8;'
      }
    );

    const url = URL.createObjectURL(file);
    const link = document.createElement('a');

    link.href = url;

    link.download =
      `BookNest_Room_Utilisation_${this.loadedMonth}.csv`;

    document.body.appendChild(link);

    link.click();
    link.remove();

    window.setTimeout(
      () => URL.revokeObjectURL(url),
      1000
    );

    this.exportMessage =
      `Exported ${records.length} rooms for ${this.selectedMonthLabel}.`;
  }

}
