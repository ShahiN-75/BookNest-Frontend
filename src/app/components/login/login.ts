import { Component, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService, AuthUser } from '../../services/auth';
import { GoogleSignIn } from '../google-sign-in/google-sign-in';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, GoogleSignIn],
  templateUrl: './login.html',
  styleUrl: '../../styles/auth.css'
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly registered = this.route.snapshot.queryParamMap.get('registered') === '1';
  readonly returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  showPassword = false;
  errorMessage = '';
  isSubmitting = false;

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.errorMessage = '';
    this.isSubmitting = true;
    const {email, password} = this.form.getRawValue();
    this.auth.login(email, password)
      .pipe(finalize(() => this.isSubmitting = false))
      .subscribe({
        next: response => this.navigateAfterLogin(response.user),
        error: (error: HttpErrorResponse) => {
          this.errorMessage = error.status === 0
            ? 'Cannot connect to BookNest API. Check Flask and CORS.'
            : error.error?.message || 'Login failed. Please try again.';
        }
      });
  }

  onGoogleSignedIn(user: AuthUser): void {
    this.errorMessage = '';
    this.navigateAfterLogin(user);
  }

  private navigateAfterLogin(user: AuthUser): void {
    const fallback = user.role === 'admin' ? '/admin' : '/account';
    void this.router.navigateByUrl(this.safeReturnUrl() ?? fallback);
  }

  // Prevent open redirects: internal paths only.
  private safeReturnUrl(): string | null {
    const url = this.returnUrl;
    return url && url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/login')
      ? url : null;
  }
}
