import { TestBed } from '@angular/core/testing';

import { StarRating } from './star-rating';

describe('StarRating', () => {

  function render(value: number | null, showValue = true): HTMLElement {
    const fixture = TestBed.createComponent(StarRating);
    fixture.componentRef.setInput('value', value);
    fixture.componentRef.setInput('showValue', showValue);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('fills stars to the nearest whole rating', () => {
    const el = render(3.6);
    expect(el.querySelectorAll('.filled').length).toBe(4);
    expect(el.querySelector('.bn-star-value')?.textContent).toBe('3.6');
  });

  it('gives screen readers a text alternative', () => {
    expect(render(4.25).querySelector('[role="img"]')?.getAttribute('aria-label'))
      .toBe('Rated 4.3 out of 5');
    expect(render(null).querySelector('[role="img"]')?.getAttribute('aria-label'))
      .toBe('Not yet rated');
  });

  it('shows no filled stars or number when there are no reviews', () => {
    const el = render(null);
    expect(el.querySelectorAll('.filled').length).toBe(0);
    expect(el.querySelector('.bn-star-value')).toBeNull();
  });

  it('can hide the number', () => {
    expect(render(5, false).querySelector('.bn-star-value')).toBeNull();
  });
});
