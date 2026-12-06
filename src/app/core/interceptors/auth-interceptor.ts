import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AuthService } from '../../services/auth';
import { ToastService } from '../services/toast';

/**
 * Adds the JWT to every request sent to the BookNest API and handles
 * expired or revoked sessions in one place.
 *
 * Login is excluded because it uses HTTP Basic authentication instead.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {

  const auth = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);

  const isApiRequest = req.url.startsWith(environment.apiUrl);
  const isLoginRequest = req.url.endsWith('/login');
  const token = auth.getToken();

  const request = isApiRequest && token && !isLoginRequest
    ? req.clone({ setHeaders: { 'x-access-token': token } })
    : req;

  return next(request).pipe(
    catchError((error: HttpErrorResponse) => {

      // The token was rejected: clear it and send the user to log in,
      // remembering the page they were on
      if (error.status === 401 && token && isApiRequest && !isLoginRequest) {
        auth.clearLocalSession();
        toast.show('Your session has expired. Please log in again.', 'error');

        void router.navigate(['/login'], {
          queryParams: { returnUrl: router.url }
        });
      }

      return throwError(() => error);
    })
  );
};
