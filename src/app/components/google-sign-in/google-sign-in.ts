import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  NgZone,
  OnDestroy,
  Output,
  ViewChild,
  inject
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService, AuthUser } from '../../services/auth';
import { environment } from '../../../environments/environment';

interface CredentialResponse {
  credential: string;
}
interface GoogleIdentityApi {
  accounts: {
    id: {
      initialize(options: {
        client_id: string;
        callback: (response: CredentialResponse) => void;
        ux_mode: 'popup';
        auto_select: boolean;
      }): void;
      renderButton(
        element: HTMLElement,
        options: {
          theme: 'outline';
          size: 'large';
          shape: 'rectangular';
          text: 'continue_with';
          logo_alignment: 'left';
          width: number;
        }
      ): void;
    };
  };
}

type GoogleWindow = Window & { google?: GoogleIdentityApi };
let scriptPromise: Promise<void> | null = null;
let activeCredentialHandler: ((credential: string) => void) | null = null;
let initializedClientId: string | null = null;

// Load the official Google Identity Services library, once per page.
function loadGoogleScript(): Promise<void> {
  if ((window as GoogleWindow).google?.accounts?.id) {
    return Promise.resolve();
  }
  if (scriptPromise) {
    return scriptPromise;
  }
  scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Google sign-in could not load. Check your connection.'));
    document.head.appendChild(script);
  }).catch(error => {
    scriptPromise = null;
    throw error;
  });
  return scriptPromise;
}

@Component({
  selector: 'app-google-sign-in',
  standalone: true,
  templateUrl: './google-sign-in.html',
  styleUrl: './google-sign-in.css'
})
export class GoogleSignIn implements AfterViewInit, OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly zone = inject(NgZone);
  @ViewChild('googleButton') googleButton?: ElementRef<HTMLDivElement>;

  @Output() signedIn = new EventEmitter<AuthUser>();
  @Output() failed = new EventEmitter<string>();

  readonly configured = Boolean(environment.googleClientId.trim());
  isLoading = false;
  private destroyed = false;
  private credentialHandler = (credential: string) => this.handleCredential(credential);

  ngAfterViewInit(): void {
    if (!this.configured || typeof window === 'undefined') {
      return;
    }

    activeCredentialHandler = this.credentialHandler;
    loadGoogleScript().then(() => {
      if (this.destroyed || !this.googleButton) return;
      const google = (window as GoogleWindow).google;
      if (!google) throw new Error('Google sign-in is unavailable.');

      // Google's initialize should happen only once; route changes swap
      // activeCredentialHandler without re-initializing the library.
      if (initializedClientId !== environment.googleClientId) {
        google.accounts.id.initialize({
          client_id: environment.googleClientId,
          callback: (result) => {
            activeCredentialHandler?.(result.credential);
          },
          ux_mode: 'popup',
          auto_select: false
        });
        initializedClientId = environment.googleClientId;
      }

      google.accounts.id.renderButton(this.googleButton.nativeElement, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text: 'continue_with',
        logo_alignment: 'left',
        width: 300
      });
    }).catch((error: Error) => {
      if (!this.destroyed) {
        this.zone.run(() => this.failed.emit(error.message));
      }
    });
  }

  private handleCredential(credential: string): void {
    this.zone.run(() => {
      if (this.destroyed || this.isLoading || !credential) return;
      this.isLoading = true;
      this.auth.loginWithGoogle(credential).subscribe({
        next: response => {
          this.isLoading = false;
          if (!this.destroyed) this.signedIn.emit(response.user);
        },
        error: (error: HttpErrorResponse) => {
          this.isLoading = false;
          if (!this.destroyed) {
            this.failed.emit(
              error.status === 0
                ? 'Cannot reach the BookNest API. Is Flask running?'
                : error.error?.message || 'Google sign-in failed. Please try again.'
            );
          }
        }
      });
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    if (activeCredentialHandler === this.credentialHandler) {
      activeCredentialHandler = null;
    }
  }
}
