import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';

import { authInterceptor } from './auth-interceptor';
import { AuthService } from '../../services/auth';
import { ToastService } from '../services/toast';
import { environment } from '../../../environments/environment';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let router: Router;
  let toast: ToastService;
  const api = environment.apiUrl;

  function logIn(): void {
    sessionStorage.setItem('booknest_access_token', 'abc.def.ghi');
    sessionStorage.setItem('booknest_token_expiry', String(Date.now() + 60000));
  }

  beforeEach(() => {
    sessionStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting()
      ]
    });

    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    toast = TestBed.inject(ToastService);
  });

  afterEach(() => {
    backend.verify();
    sessionStorage.clear();
  });

  it('adds the token to API requests', () => {
    logIn();
    http.get(`${api}/bookings/my`).subscribe();

    const req = backend.expectOne(`${api}/bookings/my`);
    expect(req.request.headers.get('x-access-token')).toBe('abc.def.ghi');
    req.flush([]);
  });

  it('does not add a token when logged out', () => {
    http.get(`${api}/rooms`).subscribe();

    const req = backend.expectOne(`${api}/rooms`);
    expect(req.request.headers.has('x-access-token')).toBeFalse();
    req.flush([]);
  });

  it('never sends the token to other sites or to /login', () => {
    logIn();
    http.get('https://example.com/data').subscribe();
    http.post(`${api}/login`, null).subscribe();

    const external = backend.expectOne('https://example.com/data');
    expect(external.request.headers.has('x-access-token')).toBeFalse();
    external.flush({});

    const login = backend.expectOne(`${api}/login`);
    expect(login.request.headers.has('x-access-token')).toBeFalse();
    login.flush({});
  });

  it('clears the session and redirects to login on a 401', () => {
    logIn();
    const auth = TestBed.inject(AuthService);
    const navigate = spyOn(router, 'navigate').and.resolveTo(true);
    const show = spyOn(toast, 'show');
    let failed = false;

    http.get(`${api}/bookings/my`).subscribe({ error: () => (failed = true) });
    backend.expectOne(`${api}/bookings/my`)
      .flush({ message: 'Token expired' }, { status: 401, statusText: 'Unauthorized' });

    expect(failed).toBeTrue();
    expect(auth.isLoggedIn()).toBeFalse();
    expect(show).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/login'], jasmine.objectContaining({
      queryParams: jasmine.objectContaining({ returnUrl: jasmine.any(String) })
    }));
  });

  it('passes other errors through untouched', () => {
    logIn();
    const navigate = spyOn(router, 'navigate');
    let status = 0;

    http.get(`${api}/bookings/my`).subscribe({ error: e => (status = e.status) });
    backend.expectOne(`${api}/bookings/my`)
      .flush({ message: 'Server error' }, { status: 500, statusText: 'Error' });

    expect(status).toBe(500);
    expect(navigate).not.toHaveBeenCalled();
    expect(TestBed.inject(AuthService).isLoggedIn()).toBeTrue();
  });
});
