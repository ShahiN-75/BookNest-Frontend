import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';

import { App } from './app';

describe('App – Stage 3 accessibility tests', () => {
  let events: Subject<NavigationEnd>;

  beforeEach(() => {
    events = new Subject<NavigationEnd>();
    TestBed.configureTestingModule({
      imports: [App],
      providers: [{ provide: Router, useValue: { events: events.asObservable() } }]
    });
  });

  function render(template: string): ComponentFixture<App> {
    // Replace only the template in this test so no application services run.
    TestBed.overrideComponent(App, { set: { template, imports: [] } });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    return fixture;
  }

  it('does not move focus during the initial navigation', fakeAsync(() => {
    const fixture = render('<main id="main-content" tabindex="-1"><h1>Home</h1></main>');
    const heading = fixture.nativeElement.querySelector('h1') as HTMLElement;
    const focus = spyOn(heading, 'focus');

    events.next(new NavigationEnd(1, '/', '/'));
    tick();

    expect(focus).not.toHaveBeenCalled();
    expect(heading.hasAttribute('tabindex')).toBeFalse();
  }));

  it('moves focus to a heading on later navigations and makes it focusable', fakeAsync(() => {
    const fixture = render('<main id="main-content" tabindex="-1"><h1>Rooms</h1></main>');
    const heading = fixture.nativeElement.querySelector('h1') as HTMLElement;
    const focus = spyOn(heading, 'focus');

    events.next(new NavigationEnd(1, '/', '/'));
    events.next(new NavigationEnd(2, '/rooms', '/rooms'));
    tick();

    expect(heading.getAttribute('tabindex')).toBe('-1');
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  }));

  it('focuses the main region when no heading exists', fakeAsync(() => {
    const fixture = render('<main id="main-content" tabindex="-1"></main>');
    const main = fixture.nativeElement.querySelector('main') as HTMLElement;
    const focus = spyOn(main, 'focus');

    events.next(new NavigationEnd(1, '/', '/'));
    events.next(new NavigationEnd(2, '/account', '/account'));
    tick();

    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  }));

  it('prevents default skip-link navigation and focuses main content', () => {
    const fixture = render('<main id="main-content" tabindex="-1"></main>');
    const main = fixture.nativeElement.querySelector('main') as HTMLElement;
    const focus = spyOn(main, 'focus');
    const event = new Event('click', { cancelable: true });

    fixture.componentInstance.skipToContent(event);

    expect(event.defaultPrevented).toBeTrue();
    expect(focus).toHaveBeenCalled();
  });
});
