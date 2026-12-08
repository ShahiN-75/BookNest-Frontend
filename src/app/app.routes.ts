import { Routes } from '@angular/router';

import { Home } from './components/home/home';
import { Rooms } from './components/rooms/rooms';
import { RoomDetails } from './components/room-details/room-details';

import { Login } from './components/login/login';
import { Register } from './components/register/register';
import { NotFound } from './components/not-found/not-found';

import { authGuard } from './guards/auth-guard';
import { adminGuard } from './guards/admin-guard';
import { guestGuard } from './guards/guest-guard';

export const routes: Routes = [

  // Public pages (loaded with the app)
  { path: '', component: Home, title: 'Home' },
  { path: 'about', title: 'About us', loadComponent: () => import('./components/about/about').then(m => m.About) },
  { path: 'contact', title: 'Location and contact', loadComponent: () => import('./components/contact/contact').then(m => m.Contact) },
  { path: 'rooms', component: Rooms, title: 'Find a room' },
  { path: 'rooms/:id', component: RoomDetails, title: 'Room details' },

  { path: 'login', component: Login, title: 'Log in', canActivate: [guestGuard] },
  { path: 'register', component: Register, title: 'Create account', canActivate: [guestGuard] },

  {
    path: 'forgot-password',
    title: 'Forgot password',
    loadComponent: () =>
      import('./components/forgot-password/forgot-password').then(m => m.ForgotPassword)
  },
  {
    path: 'reset-password',
    title: 'Reset password',
    loadComponent: () =>
      import('./components/reset-password/reset-password').then(m => m.ResetPassword)
  },

  // Customer pages (lazy loaded, login required)
  {
    path: 'account',
    title: 'My account',
    canActivate: [authGuard],
    loadComponent: () => import('./components/account/account').then(m => m.Account)
  },
  {
    path: 'book/:roomId',
    title: 'Book a room',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./components/create-booking/create-booking').then(m => m.CreateBooking)
  },
  {
    path: 'my-bookings',
    title: 'My bookings',
    canActivate: [authGuard],
    loadComponent: () => import('./components/my-bookings/my-bookings').then(m => m.MyBookings)
  },
  {
    path: 'my-reviews',
    title: 'My reviews',
    canActivate: [authGuard],
    loadComponent: () => import('./components/my-reviews/my-reviews').then(m => m.MyReviews)
  },
  {
    path: 'edit-booking/:bookingId',
    title: 'Change booking',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./components/edit-booking/edit-booking').then(m => m.EditBooking)
  },
  {
    path: 'write-review/:roomId/:bookingId',
    title: 'Write a review',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./components/write-review/write-review').then(m => m.WriteReview)
  },

  // Administrator area (lazy loaded, admin role required)
  {
    path: 'admin',
    canActivate: [adminGuard],
    canActivateChild: [adminGuard],
    children: [
      {
        path: '',
        title: 'Admin dashboard',
        loadComponent: () =>
          import('./components/admin-dashboard/admin-dashboard').then(m => m.AdminDashboard)
      },
      {
        path: 'bookings',
        title: 'Manage bookings',
        loadComponent: () =>
          import('./components/admin-bookings/admin-bookings').then(m => m.AdminBookings)
      },
      {
        path: 'rooms',
        title: 'Manage rooms',
        loadComponent: () =>
          import('./components/admin-rooms/admin-rooms').then(m => m.AdminRooms)
      },
      {
        path: 'reviews',
        title: 'Moderate reviews',
        loadComponent: () =>
          import('./components/admin-reviews/admin-reviews').then(m => m.AdminReviews)
      },
      {
        path: 'analytics',
        title: 'Analytics',
        loadComponent: () =>
          import('./components/admin-analytics/admin-analytics').then(m => m.AdminAnalytics)
      }
    ]
  },

  { path: '**', component: NotFound, title: 'Page not found' }

];
