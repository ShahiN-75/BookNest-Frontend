
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth';
import { ToastService } from '../../core/services/toast';

@Component({
  selector: 'app-navigation',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navigation.html',
  styleUrl: './navigation.css'
})
export class Navigation {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly menuOpen = signal(false);
  readonly isLoggingOut = signal(false);

  readonly emailInitial = computed(() => {
    const email = this.auth.currentUser()?.email?.trim() ?? '';
    return email ? email.charAt(0).toUpperCase() : '?';
  });

  readonly accountName = computed(() => {
    const user = this.auth.currentUser();

    if (!user) return 'My Account';

    const name = [user.first_name, user.last_name]
      .filter(Boolean)
      .join(' ')
      .trim();

    return name || user.email || 'My Account';
  });

  toggleMenu(): void {
    this.menuOpen.update(open => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  logout(): void {
    if (this.isLoggingOut()) return;

    this.isLoggingOut.set(true);

    this.auth.logout().subscribe({
      next: () => {
        this.isLoggingOut.set(false);
        this.closeMenu();
        this.toast.success('You have been logged out.');
        void this.router.navigateByUrl('/');
      },
      error: () => {
        this.isLoggingOut.set(false);
        this.auth.clearLocalSession();
        this.closeMenu();
        void this.router.navigateByUrl('/');
      }
    });
  }
}
