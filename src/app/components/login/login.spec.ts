import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { Login } from './login';
import { AuthUser } from '../../services/auth';
import { environment } from '../../../environments/environment';

describe('Login', () => {
  let http: HttpTestingController;
  let navigateByUrl: jasmine.Spy;
  const api = environment.apiUrl;

  const user = (role: string): AuthUser =>
    ({ user_id: 1, first_name: 'Test', last_name: 'User', email: 't@example.com', role });

  async function open(url = '/login') {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl(url, Login);
    navigateByUrl = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    return { component, harness, page: harness.routeNativeElement as HTMLElement };
  }

  function signIn(component: Login, role = 'customer'): void {
    component.form.setValue({ email: 't@example.com', password: 'password1' });
    component.submit();
    http.expectOne(`${api}/login`).flush({
      message: 'ok', token: 'jwt', token_type: 'Bearer', expires_in_minutes: 60, user: user(role)
    });
  }

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      // Keep the @defer Google button as a placeholder, so no third-party script loads
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [
        provideRouter([{ path: 'login', component: Login }]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  it('does not call the API when the form is invalid and shows field errors', async () => {
    const { component, harness, page } = await open();

    component.form.setValue({ email: 'not-an-email', password: '' });
    component.submit();
    harness.detectChanges();

    http.expectNone(`${api}/login`);
    expect(page.querySelectorAll('.field-error').length).toBe(2);
  });

  it('sends customers to their account page after login', async () => {
    const { component } = await open();
    signIn(component, 'customer');
    expect(navigateByUrl).toHaveBeenCalledWith('/account');
    expect(component.isSubmitting).toBeFalse();
  });

  it('sends admins to the admin dashboard after login', async () => {
    const { component } = await open();
    signIn(component, 'admin');
    expect(navigateByUrl).toHaveBeenCalledWith('/admin');
  });

  it('returns to the page the guard remembered', async () => {
    const { component } = await open('/login?returnUrl=%2Fbook%2F101');
    signIn(component);
    expect(navigateByUrl).toHaveBeenCalledWith('/book/101');
  });

  it('ignores an external returnUrl to prevent open redirects', async () => {
    const { component } = await open('/login?returnUrl=%2F%2Fevil.example.com');
    signIn(component);
    expect(navigateByUrl).toHaveBeenCalledWith('/account');
  });

  it('shows the API message when the credentials are wrong', async () => {
    const { component, harness, page } = await open();

    component.form.setValue({ email: 't@example.com', password: 'wrong-pass' });
    component.submit();
    http.expectOne(`${api}/login`)
      .flush({ message: 'Invalid email or password' }, { status: 401, statusText: 'Unauthorized' });
    harness.detectChanges();

    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Invalid email or password');
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('shows the success banner after registering', async () => {
    const { page } = await open('/login?registered=1');
    expect(page.querySelector('.auth-success')?.textContent).toContain('Your account is ready');
  });
});
