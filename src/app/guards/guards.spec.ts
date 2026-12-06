import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import {
  ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot, UrlTree, provideRouter
} from '@angular/router';

import { authGuard } from './auth-guard';
import { adminGuard } from './admin-guard';
import { guestGuard } from './guest-guard';
import { AuthService, AuthUser } from '../services/auth';

describe('Route guards', () => {
  let auth: AuthService;
  let router: Router;

  const route = {} as ActivatedRouteSnapshot;
  const state = (url: string) => ({ url } as RouterStateSnapshot);

  const run = (guard: CanActivateFn, url = '/my-bookings') =>
    TestBed.runInInjectionContext(() => guard(route, state(url)));

  function logInAs(role: string): void {
    sessionStorage.setItem('booknest_access_token', 'token');
    sessionStorage.setItem('booknest_token_expiry', String(Date.now() + 60000));
    auth.currentUser.set({
      user_id: 1, first_name: 'Test', last_name: 'User', email: 't@example.com', role
    } as AuthUser);
  }

  beforeEach(() => {
    sessionStorage.clear();

    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });

    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  afterEach(() => sessionStorage.clear());

  it('authGuard sends guests to login and remembers the page', () => {
    const result = run(authGuard, '/book/101?checkIn=2030-01-01') as UrlTree;

    expect(result instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(result))
      .toBe('/login?returnUrl=%2Fbook%2F101%3FcheckIn%3D2030-01-01');
  });

  it('authGuard lets logged-in users through', () => {
    logInAs('customer');
    expect(run(authGuard)).toBeTrue();
  });

  it('adminGuard sends customers to their account page', () => {
    logInAs('customer');
    expect(router.serializeUrl(run(adminGuard, '/admin') as UrlTree)).toBe('/account');
  });

  it('adminGuard sends guests to login with a returnUrl', () => {
    expect(router.serializeUrl(run(adminGuard, '/admin/bookings') as UrlTree))
      .toBe('/login?returnUrl=%2Fadmin%2Fbookings');
  });

  it('adminGuard lets admins through', () => {
    logInAs('admin');
    expect(run(adminGuard, '/admin')).toBeTrue();
  });

  it('guestGuard keeps logged-in users away from login and register', () => {
    expect(run(guestGuard, '/login')).toBeTrue();
    logInAs('customer');
    expect(router.serializeUrl(run(guestGuard, '/login') as UrlTree)).toBe('/account');
  });
});
