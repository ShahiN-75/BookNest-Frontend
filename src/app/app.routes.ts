
import { Routes } from '@angular/router';

import { Home } from './components/home/home';
import { Rooms } from './components/rooms/rooms';
import { RoomDetails } from './components/room-details/room-details';

import { Login } from './components/login/login';
import { Register } from './components/register/register';
import { Account } from './components/account/account';

import { ForgotPassword } from './components/forgot-password/forgot-password';
import { ResetPassword } from './components/reset-password/reset-password';

import { CreateBooking } from './components/create-booking/create-booking';
import { MyBookings } from './components/my-bookings/my-bookings';
import { EditBooking } from './components/edit-booking/edit-booking';
import { WriteReview } from './components/write-review/write-review';

import { AdminDashboard } from './components/admin-dashboard/admin-dashboard';
import { AdminBookings } from './components/admin-bookings/admin-bookings';
import { AdminRooms } from './components/admin-rooms/admin-rooms';
import { AdminReviews } from './components/admin-reviews/admin-reviews';
import { AdminAnalytics } from './components/admin-analytics/admin-analytics';

import { authGuard } from './guards/auth-guard';
import { adminGuard } from './guards/admin-guard';

export const routes: Routes = [

  { path: '', component: Home },

  { path: 'rooms', component: Rooms },
  { path: 'rooms/:id', component: RoomDetails },

  { path: 'login', component: Login },
  { path: 'register', component: Register },

  { path: 'forgot-password', component: ForgotPassword },
  { path: 'reset-password', component: ResetPassword },

  {
    path: 'account',
    component: Account,
    canActivate: [authGuard]
  },

  {
    path: 'book/:roomId',
    component: CreateBooking,
    canActivate: [authGuard]
  },

  {
    path: 'my-bookings',
    component: MyBookings,
    canActivate: [authGuard]
  },

  {
    path: 'edit-booking/:bookingId',
    component: EditBooking,
    canActivate: [authGuard]
  },

  {
    path: 'write-review/:roomId/:bookingId',
    component: WriteReview,
    canActivate: [authGuard]
  },

  {
    path: 'admin',
    component: AdminDashboard,
    canActivate: [adminGuard]
  },

  {
    path: 'admin/bookings',
    component: AdminBookings,
    canActivate: [adminGuard]
  },

  {
    path: 'admin/rooms',
    component: AdminRooms,
    canActivate: [adminGuard]
  },

  {
    path: 'admin/reviews',
    component: AdminReviews,
    canActivate: [adminGuard]
  },

  {
    path: 'admin/analytics',
    component: AdminAnalytics,
    canActivate: [adminGuard]
  }

];
