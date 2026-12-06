import { Component, OnInit, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { AuthService, ProfileResponse } from '../../services/auth';
import { ToastService } from '../../core/services/toast';
import { apiErrorMessage } from '../../core/services/api-error';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('newPassword')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return password && confirm && password !== confirm ? { mismatch: true } : null;
}

@Component({
  selector: 'app-account',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule],
  templateUrl: './account.html',
  styleUrl: './account.css'
})
export class Account implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  readonly profile = signal<ProfileResponse | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');
  readonly isEditing = signal(false);
  readonly isSavingProfile = signal(false);
  readonly profileError = signal('');
  readonly isChangingPassword = signal(false);
  readonly passwordError = signal('');
  readonly isLoggingOut = signal(false);

  readonly showCurrentPassword = signal(false);
  readonly showNewPassword = signal(false);
  readonly showConfirmPassword = signal(false);

  readonly profileForm = this.fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(100)]],
    lastName: ['', [Validators.required, Validators.maxLength(100)]],
    phone: ['', [Validators.pattern(/^\+?[0-9 ()-]{7,20}$/)]]
  });

  readonly passwordForm = this.fb.nonNullable.group({
    currentPassword: ['', Validators.required],
    newPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    confirmPassword: ['', Validators.required]
  }, { validators: passwordsMatch });

  ngOnInit(): void {
    this.auth.getProfile().subscribe({
      next: data => {
        this.profile.set(data);
        this.isLoading.set(false);
      },
      error: error => {
        this.errorMessage.set(apiErrorMessage(error, 'Unable to load your profile.'));
        this.isLoading.set(false);
      }
    });
  }

  emailInitial(email: string | null | undefined): string {
    const trimmed = (email ?? '').trim();
    return trimmed ? trimmed[0].toUpperCase() : '?';
  }

  fullName(user: ProfileResponse): string {
    const { first_name, last_name } = user.profile.personal_details;
    return [first_name, last_name].filter(Boolean).join(' ') || 'BookNest guest';
  }

  startEditing(): void {
    const user = this.profile();
    if (!user) return;

    this.profileForm.setValue({
      firstName: user.profile.personal_details.first_name ?? '',
      lastName: user.profile.personal_details.last_name ?? '',
      phone: user.profile.contact.phone ?? ''
    });
    this.profileError.set('');
    this.isEditing.set(true);
  }

  cancelEditing(): void {
    this.profileError.set('');
    this.isEditing.set(false);
  }

  saveProfile(): void {
    if (this.isSavingProfile()) return;
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    const { firstName, lastName, phone } = this.profileForm.getRawValue();
    this.isSavingProfile.set(true);
    this.profileError.set('');

    this.auth.updateProfile({
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      phone: phone.trim() || null
    })
      .pipe(finalize(() => this.isSavingProfile.set(false)))
      .subscribe({
        next: response => {
          this.profile.set(response);
          this.isEditing.set(false);
          this.toast.success('Your details have been updated.');
        },
        error: error => this.profileError.set(apiErrorMessage(error, 'Unable to update your details.'))
      });
  }

  changePassword(): void {
    if (this.isChangingPassword()) return;
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    const { currentPassword, newPassword } = this.passwordForm.getRawValue();
    this.isChangingPassword.set(true);
    this.passwordError.set('');

    this.auth.changePassword(currentPassword, newPassword)
      .pipe(finalize(() => this.isChangingPassword.set(false)))
      .subscribe({
        next: response => {
          this.passwordForm.reset();
          this.showCurrentPassword.set(false);
          this.showNewPassword.set(false);
          this.showConfirmPassword.set(false);
          this.toast.success(response.message);
        },
        error: error => this.passwordError.set(apiErrorMessage(error, 'Unable to change your password.'))
      });
  }

  showError(form: 'profile' | 'password', name: string): boolean {
    const control = form === 'profile' ? this.profileForm.get(name) : this.passwordForm.get(name);
    return !!control && control.touched && control.invalid;
  }

  passwordMatches(): boolean {
    const value = this.passwordForm.controls.confirmPassword.value;
    return !!value && !this.passwordForm.hasError('mismatch');
  }

  logout(): void {
    if (this.isLoggingOut()) return;
    this.isLoggingOut.set(true);

    this.auth.logout()
      .pipe(finalize(() => this.isLoggingOut.set(false)))
      .subscribe({
        next: () => {
          this.toast.success('You have been logged out.');
          void this.router.navigateByUrl('/');
        },
        error: () => void this.router.navigateByUrl('/')
      });
  }
}
