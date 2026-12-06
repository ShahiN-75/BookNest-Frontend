import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, finalize, of, tap } from 'rxjs';

import { environment } from '../../environments/environment';

export interface AuthUser {
  user_id: number;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
}

export interface RegisterRequest {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
}

interface RegisterResponse {
  message: string;
  user: AuthUser;
}

interface LoginResponse {
  message: string;
  token: string;
  token_type: string;
  expires_in_minutes: number;
  user: AuthUser;
}

export interface ProfileResponse {
  user_id: number;
  profile: {
    personal_details: {
      first_name: string;
      last_name: string;
    };
    contact: {
      email: string;
      phone: string | null;
    };
  };
  account: {
    role: string;
    registered: boolean;
  };
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private http = inject(HttpClient);

  private apiUrl = environment.apiUrl;

  private tokenKey = 'booknest_access_token';
  private expiryKey = 'booknest_token_expiry';
  private userKey = 'booknest_current_user';

  currentUser = signal<AuthUser | null>(this.restoreUser());

  private expiryTimer: ReturnType<typeof setTimeout> | null = null;

  // Derived state used by the navigation and guards
  readonly isAdmin = computed(() => this.currentUser()?.role === 'admin');
  readonly displayName = computed(() => this.currentUser()?.first_name ?? '');

  // Register a new customer
  register(data: RegisterRequest): Observable<RegisterResponse> {
    return this.http.post<RegisterResponse>(
      `${this.apiUrl}/register`,
      data
    );
  }

  // Login using HTTP Basic Authentication
  login(email: string, password: string): Observable<LoginResponse> {

    const credentials = `${email.trim()}:${password}`;

    const encoded = btoa(
      Array.from(
        new TextEncoder().encode(credentials),
        byte => String.fromCharCode(byte)
      ).join('')
    );

    const headers = new HttpHeaders({
      Authorization: `Basic ${encoded}`
    });

    return this.http.post<LoginResponse>(
      `${this.apiUrl}/login`,
      null,
      { headers }
    ).pipe(
      tap(response => {
        this.storeToken(response.token, response.expires_in_minutes);
        this.storeUser(response.user);
      })
    );
  }

  // Exchange the Google Identity Services ID token for a BookNest JWT.
  // Google tokens are VERIFIED by Flask, never trusted directly in Angular.
  loginWithGoogle(googleIdToken: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(
      `${this.apiUrl}/auth/google`,
      { credential: googleIdToken }
    ).pipe(
      tap(response => {
        this.storeToken(response.token, response.expires_in_minutes);
        this.storeUser(response.user);
      })
    );
  }

  // Retrieve the JWT if it has not expired.
  // This method has no side effects, so templates can call it safely.
  getToken(): string | null {

    if (typeof sessionStorage === 'undefined') {
      return null;
    }

    const token = sessionStorage.getItem(this.tokenKey);

    const expiresAt = Number(
      sessionStorage.getItem(this.expiryKey) || '0'
    );

    if (!token || Date.now() >= expiresAt) {
      return null;
    }

    return token;
  }

  isLoggedIn(): boolean {
    return this.getToken() !== null;
  }

  // Milliseconds until the current token expires (0 when logged out)
  millisecondsUntilExpiry(): number {
    if (typeof sessionStorage === 'undefined' || !this.getToken()) {
      return 0;
    }

    const expiresAt = Number(sessionStorage.getItem(this.expiryKey) || '0');
    return Math.max(0, expiresAt - Date.now());
  }

  // Update first name, last name and phone number
  updateProfile(data: {
    first_name?: string;
    last_name?: string;
    phone?: string | null;
  }): Observable<ProfileResponse & { message: string }> {
    return this.http.put<ProfileResponse & { message: string }>(
      `${this.apiUrl}/users/me`,
      data
    ).pipe(
      tap(response => {
        const user = this.currentUser();

        if (user) {
          this.storeUser({
            ...user,
            first_name: response.profile.personal_details.first_name,
            last_name: response.profile.personal_details.last_name
          });
        }
      })
    );
  }

  // Change password; the API returns a fresh token for this session
  changePassword(
    currentPassword: string,
    newPassword: string
  ): Observable<{ message: string; token: string; expires_in_minutes: number }> {
    return this.http.put<{ message: string; token: string; expires_in_minutes: number }>(
      `${this.apiUrl}/users/me/password`,
      { current_password: currentPassword, new_password: newPassword }
    ).pipe(
      tap(response => this.storeToken(response.token, response.expires_in_minutes))
    );
  }

  // Read the authenticated user's profile
  getProfile(): Observable<ProfileResponse> {

    return this.http.get<ProfileResponse>(`${this.apiUrl}/users/me`);
  }

  // Logout and revoke the JWT in Flask
  logout(): Observable<{ message: string } | null> {

    const token = this.getToken();

    if (!token) {
      this.clearLocalSession();
      return of(null);
    }

    return this.http.post<{ message: string }>(
      `${this.apiUrl}/logout`,
      {}
    ).pipe(
      finalize(() => this.clearLocalSession())
    );
  }

  private storeToken(token: string, expiresInMinutes: number): void {
    const expiresAt = Date.now() + expiresInMinutes * 60000;

    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(this.tokenKey, token);
      sessionStorage.setItem(this.expiryKey, String(expiresAt));
    }

    this.scheduleExpiry(expiresAt);
  }

  // Clear the session automatically when the token expires
  private scheduleExpiry(expiresAt: number): void {
    if (this.expiryTimer) {
      clearTimeout(this.expiryTimer);
    }

    const delay = Math.max(0, expiresAt - Date.now());
    this.expiryTimer = setTimeout(() => this.clearLocalSession(), delay);
  }

  private storeUser(user: AuthUser): void {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(this.userKey, JSON.stringify(user));
    }

    this.currentUser.set(user);
  }

  clearLocalSession(): void {

    if (this.expiryTimer) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }

    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(this.tokenKey);
      sessionStorage.removeItem(this.expiryKey);
      sessionStorage.removeItem(this.userKey);
    }

    this.currentUser.set(null);
  }

  private restoreUser(): AuthUser | null {

    if (typeof sessionStorage === 'undefined') {
      return null;
    }

    const token = sessionStorage.getItem(this.tokenKey);

    const expiresAt = Number(
      sessionStorage.getItem(this.expiryKey) || '0'
    );

    if (!token || Date.now() >= expiresAt) {
      sessionStorage.removeItem(this.tokenKey);
      sessionStorage.removeItem(this.expiryKey);
      sessionStorage.removeItem(this.userKey);
      return null;
    }

    // setTimeout is safe here: it runs later, outside of rendering
    setTimeout(() => this.scheduleExpiry(expiresAt));

    try {
      const storedUser = sessionStorage.getItem(this.userKey);

      return storedUser
        ? JSON.parse(storedUser) as AuthUser
        : null;

    } catch {
      return null;
    }
  }

  // Request a password-reset email
  requestPasswordReset(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${this.apiUrl}/forgot-password`,
      { email }
    );
  }

  // Set a new password using the reset token
  resetPassword(token: string, password: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${this.apiUrl}/reset-password`,
      { token, password }
    );
  }

}
