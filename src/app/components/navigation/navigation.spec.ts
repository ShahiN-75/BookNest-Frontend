import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { Navigation } from './navigation';
import { AuthService } from '../../services/auth';

describe('Navigation', () => {
  let fixture: ComponentFixture<Navigation>;
  let auth: AuthService;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Navigation],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    auth = TestBed.inject(AuthService);
    fixture = TestBed.createComponent(Navigation);
  });

  afterEach(() => sessionStorage.clear());

  it('shows Login and Register links to guests', () => {
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Login');
    expect(text).toContain('Register');
    expect((fixture.nativeElement as HTMLElement).querySelector('.bn-avatar')).toBeNull();
  });

  it('shows the initial of the email, not the first name', () => {
    sessionStorage.setItem('booknest_access_token', 'token');
    sessionStorage.setItem('booknest_token_expiry', String(Date.now() + 60000));
    auth.currentUser.set({
      user_id: 1, first_name: 'Dana', last_name: 'Smith', email: 'hello@example.com', role: 'customer'
    });

    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.bn-avatar')?.textContent?.trim()).toBe('H');
    expect(el.querySelector<HTMLAnchorElement>('.bn-account-link')?.getAttribute('href')).toBe('/account');
    expect(el.textContent).not.toContain('Register');
  });

  it('toggles the mobile menu', () => {
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.bn-menu-toggle')!;
    expect(button.getAttribute('aria-expanded')).toBe('false');
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });
});
