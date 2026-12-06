import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Pagination } from './pagination';

describe('Pagination', () => {
  let fixture: ComponentFixture<Pagination>;

  function render(page: number, pages: number): HTMLElement {
    fixture.componentRef.setInput('page', page);
    fixture.componentRef.setInput('pages', pages);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Pagination] }).compileComponents();
    fixture = TestBed.createComponent(Pagination);
  });

  it('is hidden when there is only one page', () => {
    expect(render(1, 1).querySelector('nav')).toBeNull();
  });

  it('shows first, last and neighbouring pages with gaps', () => {
    render(5, 10);
    expect(fixture.componentInstance.pageNumbers()).toEqual([1, null, 4, 5, 6, null, 10]);
  });

  it('marks the current page for screen readers', () => {
    const el = render(2, 3);
    const current = el.querySelector('[aria-current="page"]');
    expect(current?.textContent?.trim()).toBe('2');
  });

  it('disables Previous on the first page and emits the next page', () => {
    const el = render(1, 3);
    const emitted: number[] = [];
    fixture.componentInstance.pageChange.subscribe(p => emitted.push(p));

    const buttons = el.querySelectorAll<HTMLButtonElement>('.bn-button');
    expect(buttons[0].disabled).toBeTrue();

    buttons[1].click();
    expect(emitted).toEqual([2]);
  });
});
