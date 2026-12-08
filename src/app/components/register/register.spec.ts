import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { Register } from './register';
import { environment } from '../../../environments/environment';

describe('Register', () => {
  let http: HttpTestingController;
  let component: Register;
  let navigate: jasmine.Spy;
  const api = environment.apiUrl;

  const valid = {
    first_name: ' Sam ', last_name: ' Guest ', email: 'Sam@Example.COM',
    password: 'password1', confirmPassword: 'password1'
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [
        provideRouter([{ path: 'register', component: Register }]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });
    http = TestBed.inject(HttpTestingController);

    const harness = await RouterTestingHarness.create();
    component = await harness.navigateByUrl('/register', Register);
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
  });

  afterEach(() => http.verify());

  it('requires a password of at least 8 characters', () => {
    component.form.setValue({ ...valid, password: 'short', confirmPassword: 'short' });
    expect(component.form.controls.password.hasError('minlength')).toBeTrue();
    expect(component.passwordLengthValid).toBeFalse();

    component.submit();
    http.expectNone(`${api}/register`);
  });

  it('stops when the two passwords do not match', () => {
    component.form.setValue({ ...valid, confirmPassword: 'password2' });
    expect(component.passwordsMatch).toBeFalse();

    component.submit();

    http.expectNone(`${api}/register`);
    expect(component.errorMessage).toBe('Passwords do not match.');
  });

  it('rejects names that are only spaces', () => {
    component.form.setValue({ ...valid, first_name: '   ' });
    component.submit();

    http.expectNone(`${api}/register`);
    expect(component.errorMessage).toBe('First name and last name are required.');
  });

  it('trims the names, lower-cases the email and never sends confirmPassword', () => {
    component.form.setValue(valid);
    component.submit();

    const req = http.expectOne(`${api}/register`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      first_name: 'Sam', last_name: 'Guest', email: 'sam@example.com', password: 'password1'
    });
    req.flush({ message: 'created', user: {} });

    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { registered: '1' } });
  });

  it('shows the API message when the email is already registered', () => {
    component.form.setValue(valid);
    component.submit();
    http.expectOne(`${api}/register`)
      .flush({ message: 'Email already registered' }, { status: 409, statusText: 'Conflict' });

    expect(component.errorMessage).toBe('Email already registered');
    expect(component.isSubmitting).toBeFalse();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('explains when the API cannot be reached', () => {
    component.form.setValue(valid);
    component.submit();
    http.expectOne(`${api}/register`).error(new ProgressEvent('error'), { status: 0 });

    expect(component.errorMessage).toContain('Cannot connect to BookNest API');
  });
});
