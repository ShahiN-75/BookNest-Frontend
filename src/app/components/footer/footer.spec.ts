import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Footer } from './footer';

describe('BookNest footer', () => {
  it('provides navigation links to About and Contact', async () => {
    await TestBed.configureTestingModule({ imports: [Footer], providers: [provideRouter([])] }).compileComponents();
    const fixture = TestBed.createComponent(Footer);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const links = Array.from(element.querySelectorAll('a')).map(a => a.getAttribute('href'));
    expect(links).toContain('/about');
    expect(links).toContain('/contact');
  });

  it('shows sample contact details without making them callable or emailable', async () => {
    await TestBed.configureTestingModule({ imports: [Footer], providers: [provideRouter([])] }).compileComponents();
    const fixture = TestBed.createComponent(Footer);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('hello@booknest.example');
    expect(element.textContent).toContain('07700 900123');
    expect(element.textContent).toContain('Demo details only');
    expect(element.querySelectorAll('a[href^="mailto:"], a[href^="tel:"]').length).toBe(0);
  });

  it('does not publish unconfigured social accounts as clickable links', async () => {
    await TestBed.configureTestingModule({ imports: [Footer], providers: [provideRouter([])] }).compileComponents();
    const fixture = TestBed.createComponent(Footer);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('.bn-footer-social a').length).toBe(0);
    expect(element.querySelectorAll('.bn-footer-social-pending').length).toBe(3);
  });
});
