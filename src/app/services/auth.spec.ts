import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { AuthService, AuthUser } from './auth';
import { environment } from '../../environments/environment';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  const api = environment.apiUrl;

  const customer: AuthUser = {
    user_id: 7, first_name: 'Sam', last_name: 'Guest', email: 'sam@example.com', role: 'customer'
  };

  const loginResponse = (minutes = 60) => ({
    message: 'ok', token: 'jwt-123', token_type: 'Bearer', expires_in_minutes: minutes, user: customer
  });

  beforeEach(() => {
    sessionStorage.clear();

    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    service.clearLocalSession();
    sessionStorage.clear();
  });

  it('logs in with an HTTP Basic header and no request body', () => {
    service.login('  sam@example.com ', 'secret').subscribe();

    const req = http.expectOne(`${api}/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    // The email is trimmed before it is encoded
    expect(req.request.headers.get('Authorization')).toBe(`Basic ${btoa('sam@example.com:secret')}`);
    req.flush(loginResponse());
  });

  it('stores the token and user after login and exposes them as signals', () => {
    service.login('sam@example.com', 'secret').subscribe();
    http.expectOne(`${api}/login`).flush(loginResponse());

    expect(service.getToken()).toBe('jwt-123');
    expect(service.isLoggedIn()).toBeTrue();
    expect(service.currentUser()).toEqual(customer);
    expect(service.displayName()).toBe('Sam');
    expect(service.isAdmin()).toBeFalse();
    expect(JSON.parse(sessionStorage.getItem('booknest_current_user')!)).toEqual(customer);
  });

  it('treats an expired token as logged out', () => {
    sessionStorage.setItem('booknest_access_token', 'old');
    sessionStorage.setItem('booknest_token_expiry', String(Date.now() - 1000));

    expect(service.getToken()).toBeNull();
    expect(service.isLoggedIn()).toBeFalse();
    expect(service.millisecondsUntilExpiry()).toBe(0);
  });

  it('clears the session automatically when the token expires', fakeAsync(() => {
    service.login('sam@example.com', 'secret').subscribe();
    http.expectOne(`${api}/login`).flush(loginResponse(1));

    expect(service.isLoggedIn()).toBeTrue();
    tick(60_000);

    expect(service.currentUser()).toBeNull();
    expect(sessionStorage.getItem('booknest_access_token')).toBeNull();
  }));

  it('revokes the token on the server, then clears the local session', () => {
    service.login('sam@example.com', 'secret').subscribe();
    http.expectOne(`${api}/login`).flush(loginResponse());

    service.logout().subscribe();
    const req = http.expectOne(`${api}/logout`);
    expect(req.request.method).toBe('POST');
    req.flush({ message: 'Logged out' });

    expect(service.currentUser()).toBeNull();
    expect(service.getToken()).toBeNull();
  });

  it('still clears the local session if the logout request fails', () => {
    service.login('sam@example.com', 'secret').subscribe();
    http.expectOne(`${api}/login`).flush(loginResponse());

    service.logout().subscribe({ error: () => undefined });
    http.expectOne(`${api}/logout`).flush({}, { status: 500, statusText: 'Server Error' });

    expect(service.currentUser()).toBeNull();
  });

  it('does not call the API when logging out without a token', () => {
    let result: unknown = 'not emitted';
    service.logout().subscribe(value => (result = value));

    http.expectNone(`${api}/logout`);
    expect(result).toBeNull();
  });

  it('keeps the navigation name in sync after a profile update', () => {
    service.login('sam@example.com', 'secret').subscribe();
    http.expectOne(`${api}/login`).flush(loginResponse());

    service.updateProfile({ first_name: 'Samuel' }).subscribe();
    const req = http.expectOne(`${api}/users/me`);
    expect(req.request.method).toBe('PUT');
    req.flush({
      message: 'updated',
      user_id: 7,
      profile: {
        personal_details: { first_name: 'Samuel', last_name: 'Guest' },
        contact: { email: 'sam@example.com', phone: null }
      },
      account: { role: 'customer', registered: true }
    });

    expect(service.displayName()).toBe('Samuel');
  });

  it('replaces the token after a password change', () => {
    service.login('sam@example.com', 'secret').subscribe();
    http.expectOne(`${api}/login`).flush(loginResponse());

    service.changePassword('secret', 'new-secret').subscribe();
    const req = http.expectOne(`${api}/users/me/password`);
    expect(req.request.body).toEqual({ current_password: 'secret', new_password: 'new-secret' });
    req.flush({ message: 'changed', token: 'jwt-456', expires_in_minutes: 60 });

    expect(service.getToken()).toBe('jwt-456');
  });
});
