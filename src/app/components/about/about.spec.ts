import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { About } from './about';

describe('About page', () => {
  it('identifies the demonstration property and links to rooms', async () => {
    await TestBed.configureTestingModule({ imports: [About], providers: [provideRouter([])] }).compileComponents();
    const fixture = TestBed.createComponent(About);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('BookNest Stratford');
    expect(element.textContent).toContain('demonstration');
    expect(element.querySelector('a[href="/rooms"]')).not.toBeNull();
  });
});
