import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';

import { Navigation } from './navigation';
import { AuthService, AuthUser } from '../../services/auth';
import { ToastService } from '../../core/services/toast';
import { environment } from '../../../environments/environment';

describe('Navigation — additional interactions', () => {
  let fixture: ComponentFixture<Navigation>;
  let component: Navigation;
  let auth: AuthService;
  let router: Router;
  let toast: ToastService;
  let http: HttpTestingController;

  const customer: AuthUser = {
    user_id: 8, first_name: 'Alex', last_name: 'Morgan',
    email: 'alex@example.test', role: 'customer'
  };

  function loggedIn(user: AuthUser = customer): void {
    sessionStorage.setItem('booknest_access_token', 'test-jwt');
    sessionStorage.setItem('booknest_token_expiry', String(Date.now() + 60_000));
    auth.currentUser.set(user);
  }

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [Navigation],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
    toast = TestBed.inject(ToastService);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Navigation);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  it('shows the customer links but hides Admin actions for a customer session', () => {
    loggedIn();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('My Bookings');
    expect(root.textContent).toContain('My Reviews');
    expect(root.querySelector('a[href="/admin"]')).toBeNull();
    expect(root.textContent).not.toContain('Register');
  });

  it('shows Admin actions for an admin session', () => {
    loggedIn({ ...customer, role: 'admin' });
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('a[href="/admin"]')).not.toBeNull();
    expect(root.querySelector('a[href="/admin/rooms"]')).not.toBeNull();
    expect(root.querySelector('a[href="/admin/bookings"]')).not.toBeNull();
    expect(root.querySelector('.bn-view-site-link')).not.toBeNull();
  });

  it('closes the mobile menu when the user selects a link', () => {
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const menuButton = root.querySelector<HTMLButtonElement>('.bn-menu-toggle')!;
    menuButton.click();
    fixture.detectChanges();
    expect(component.menuOpen()).toBeTrue();
    component.closeMenu();
    fixture.detectChanges();
    expect(component.menuOpen()).toBeFalse();
    expect(menuButton.getAttribute('aria-expanded')).toBe('false');
  });

  it('uses the full name for the account label and falls back to email', () => {
    auth.currentUser.set(customer);
    expect(component.accountName()).toBe('Alex Morgan');
    expect(component.emailInitial()).toBe('A');
    auth.currentUser.set({ ...customer, first_name: ' ', last_name: '', email: 'm@example.test' });
    expect(component.accountName()).toBe('m@example.test');
    expect(component.emailInitial()).toBe('M');
    auth.currentUser.set(null);
    expect(component.accountName()).toBe('My Account');
    expect(component.emailInitial()).toBe('?');
  });

  it('logs out through the API, clears the session and navigates home', () => {
    loggedIn();
    spyOn(router, 'navigateByUrl').and.returnValue(Promise.resolve(true));
    spyOn(toast, 'success');
    component.menuOpen.set(true);
    component.logout();
    expect(component.isLoggingOut()).toBeTrue();
    // A second click while logging out must not initiate a second API request.
    component.logout();
    const request = http.expectOne(req =>
      req.url === `${environment.apiUrl}/logout` && req.method === 'POST'
    );
    request.flush({ message: 'Logged out' });
    expect(component.isLoggingOut()).toBeFalse();
    expect(component.menuOpen()).toBeFalse();
    expect(auth.getToken()).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
    expect(toast.success).toHaveBeenCalledWith('You have been logged out.');
  });

  it('still clears the session if the logout endpoint returns an error', () => {
    loggedIn();
    spyOn(router, 'navigateByUrl').and.returnValue(Promise.resolve(true));
    component.logout();
    http.expectOne(req => req.url === `${environment.apiUrl}/logout`).flush(
      { message: 'Connection failed' }, { status: 503, statusText: 'Unavailable' }
    );
    expect(component.isLoggingOut()).toBeFalse();
    expect(auth.getToken()).toBeNull();
    expect(auth.currentUser()).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
  });
});
