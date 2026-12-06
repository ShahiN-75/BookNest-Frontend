import { Component, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService, AuthUser } from '../../services/auth';
import { GoogleSignIn } from '../google-sign-in/google-sign-in';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, GoogleSignIn],
  templateUrl: './register.html',
  styleUrl: '../../styles/auth.css'
})
export class Register {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  form = this.fb.nonNullable.group({
    first_name: ['', [Validators.required, Validators.maxLength(100)]],
    last_name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', Validators.required]
  });

  showPassword = false;
  showConfirmPassword = false;
  errorMessage = '';
  isSubmitting = false;

  get passwordLengthValid(): boolean {
    const value = this.form.controls.password.value;
    return value.length >= 8 && new TextEncoder().encode(value).length <= 72;
  }

  get passwordsMatch(): boolean {
    const password = this.form.controls.password.value;
    return Boolean(password) && password === this.form.controls.confirmPassword.value;
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const {first_name, last_name, email, password, confirmPassword} = this.form.getRawValue();
    if (!first_name.trim() || !last_name.trim()) {
      this.errorMessage = 'First name and last name are required.';
      return;
    }
    if (!this.passwordLengthValid) {
      this.errorMessage = 'Choose a password with at least 8 characters (maximum 72 bytes).';
      return;
    }
    if (password !== confirmPassword) {
      this.errorMessage = 'Passwords do not match.';
      return;
    }
    this.errorMessage = '';
    this.isSubmitting = true;
    this.auth.register({
      first_name: first_name.trim(),
      last_name: last_name.trim(),
      email: email.trim().toLowerCase(),
      password
    }).pipe(finalize(() => this.isSubmitting = false))
      .subscribe({
        next: () => {
          void this.router.navigate(['/login'], {queryParams: {registered: '1'}});
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = error.status === 0
            ? 'Cannot connect to BookNest API. Check Flask and CORS.'
            : error.error?.message || 'Registration failed. Please try again.';
        }
      });
  }

  onGoogleSignedIn(user: AuthUser): void {
    this.errorMessage = '';
    void this.router.navigateByUrl(user.role === 'admin' ? '/admin' : '/account');
  }
}
