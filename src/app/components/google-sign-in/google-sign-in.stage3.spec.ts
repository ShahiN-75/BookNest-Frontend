import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';

import { GoogleSignIn } from './google-sign-in';
import { AuthService } from '../../services/auth';

/**
 * Exercise the component's credential handler without rendering the button.
 * No Google script is injected, downloaded or initialized by these tests.
 */
describe('GoogleSignIn – Stage 3 API outcome tests', () => {
  let component: GoogleSignIn;
  let loginWithGoogle: jasmine.Spy;
  const user = {
    user_id: 77, first_name: 'Taylor', last_name: 'Guest',
    email: 'taylor@example.com', role: 'customer'
  };

  function credential(value: string): void {
    // Access the verified private callback directly to isolate API outcomes.
    (component as unknown as { handleCredential: (value: string) => void })
      .handleCredential(value);
  }

  beforeEach(() => {
    loginWithGoogle = jasmine.createSpy('loginWithGoogle');
    TestBed.configureTestingModule({
      imports: [GoogleSignIn],
      providers: [{ provide: AuthService, useValue: { loginWithGoogle } }]
    });

    // Intentionally DO NOT call detectChanges(): that would trigger
    // ngAfterViewInit and could load the real Google Identity script.
    component = TestBed.createComponent(GoogleSignIn).componentInstance;
  });

  it('ignores an empty credential', () => {
    credential('');
    expect(loginWithGoogle).not.toHaveBeenCalled();
    expect(component.isLoading).toBeFalse();
  });

  it('emits the signed-in user and resets the pending state on success', () => {
    const signedIn = spyOn(component.signedIn, 'emit');
    loginWithGoogle.and.returnValue(of({ user }));

    credential('fake-credential');

    expect(loginWithGoogle).toHaveBeenCalledOnceWith('fake-credential');
    expect(signedIn).toHaveBeenCalledWith(user as Parameters<typeof component.signedIn.emit>[0]);
    expect(component.isLoading).toBeFalse();
  });

  it('does not issue a second login request while the first is pending', () => {
    const pending = new Subject<{ user: typeof user }>();
    loginWithGoogle.and.returnValue(pending.asObservable());

    credential('first');
    credential('second');

    expect(loginWithGoogle).toHaveBeenCalledTimes(1);
    expect(component.isLoading).toBeTrue();
    pending.next({ user });
    pending.complete();
    expect(component.isLoading).toBeFalse();
  });

  it('shows a connection hint for a network failure', () => {
    const failed = spyOn(component.failed, 'emit');
    loginWithGoogle.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));

    credential('offline');

    expect(failed).toHaveBeenCalledWith('Cannot reach the BookNest API. Is Flask running?');
    expect(component.isLoading).toBeFalse();
  });

  it('uses a server-provided authentication error', () => {
    const failed = spyOn(component.failed, 'emit');
    loginWithGoogle.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 401, error: { message: 'Invalid Google credential' }
    })));

    credential('invalid');

    expect(failed).toHaveBeenCalledWith('Invalid Google credential');
  });

  it('uses the fallback message if the API gives no message', () => {
    const failed = spyOn(component.failed, 'emit');
    loginWithGoogle.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500 })));

    credential('server-error');

    expect(failed).toHaveBeenCalledWith('Google sign-in failed. Please try again.');
  });

  it('does not emit a successful login after the component is destroyed', () => {
    const pending = new Subject<{ user: typeof user }>();
    const signedIn = spyOn(component.signedIn, 'emit');
    loginWithGoogle.and.returnValue(pending.asObservable());

    credential('pending');
    component.ngOnDestroy();
    pending.next({ user });
    pending.complete();

    expect(signedIn).not.toHaveBeenCalled();
  });

  it('ignores credentials after destruction', () => {
    component.ngOnDestroy();
    credential('too-late');
    expect(loginWithGoogle).not.toHaveBeenCalled();
  });
});
