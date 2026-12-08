import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { RoomReviews } from './room-reviews';
import { AuthService, AuthUser } from '../../services/auth';
import { ConfirmDialogService } from '../../core/services/confirm-dialog';
import { ToastService } from '../../core/services/toast';
import { environment } from '../../../environments/environment';
import type { RoomReview, RoomReviewsResponse } from '../../services/review-data';

describe('RoomReviews — additional behaviours', () => {
  let fixture: ComponentFixture<RoomReviews>;
  let component: RoomReviews;
  let http: HttpTestingController;
  let auth: AuthService;
  let confirm: ConfirmDialogService;
  let toast: ToastService;

  const reviewsUrl = `${environment.apiUrl}/rooms/7/reviews`;
  const reviewUrl = `${environment.apiUrl}/user/reviews/42`;
  const customer: AuthUser = {
    user_id: 9, first_name: 'Sam', last_name: 'Jones',
    email: 'sam@example.test', role: 'customer'
  };
  const review: RoomReview = {
    review_id: 42, room_id: 7, user_id: 9, booking_id: 100,
    review_details: {
      rating: { overall: 5, categories: { cleanliness: 4, comfort: 5, service: 5 } },
      feedback: { title: 'Very good', comment: 'A comfortable room.' }
    },
    review_management: {
      status: 'published', created_at: '2026-11-30T09:00:00Z', updated_at: null
    }
  };
  const summary: RoomReviewsResponse['summary'] = {
    average_overall: 5, average_cleanliness: 4, average_comfort: 5,
    average_service: 5, rating_breakdown: { '5': 1, '4': 0, '3': 0, '2': 0, '1': 0 }
  };
  const populated: RoomReviewsResponse = {
    room_id: 7, total_reviews: 1, total: 1, page: 1, per_page: 4,
    pages: 1, reviews: [review], summary
  };
  const empty: RoomReviewsResponse = {
    ...populated, total_reviews: 0, total: 0, reviews: [],
    summary: {
      average_overall: null, average_cleanliness: null, average_comfort: null,
      average_service: null, rating_breakdown: {}
    }
  };

  function start(): void {
    fixture.componentRef.setInput('roomId', 7);
    fixture.detectChanges();
  }

  function load(response: RoomReviewsResponse = populated): void {
    start();
    http.expectOne(req => req.url === reviewsUrl).flush(response);
    fixture.detectChanges();
  }

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [RoomReviews],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    confirm = TestBed.inject(ConfirmDialogService);
    toast = TestBed.inject(ToastService);
    fixture = TestBed.createComponent(RoomReviews);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  it('shows the empty state when the room has no published reviews', () => {
    load(empty);
    expect(component.totalReviews).toBe(0);
    expect(component.breakdownPercent(5)).toBe(0);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No reviews yet');
  });

  it('shows the Flask error and retries the same review request', () => {
    start();
    http.expectOne(req => req.url === reviewsUrl).flush(
      { message: 'Reviews temporarily unavailable' },
      { status: 503, statusText: 'Service Unavailable' }
    );
    fixture.detectChanges();
    expect(component.isLoading).toBeFalse();
    expect(component.errorMessage).toBe('Reviews temporarily unavailable');
    const retry = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.reviews-message button'
    );
    expect(retry).not.toBeNull();
    retry!.click();
    http.expectOne(req => req.url === reviewsUrl).flush(empty);
    fixture.detectChanges();
    expect(component.errorMessage).toBe('');
  });

  it('forwards the rating filter and returns to the first page', () => {
    load();
    component.goToPage(2);
    http.expectOne(req => req.url === reviewsUrl && req.params.get('page') === '2')
      .flush({ ...populated, page: 2, pages: 3 });
    component.minRating = 4;
    component.changeFilters();
    const request = http.expectOne(req => req.url === reviewsUrl);
    expect(request.request.params.get('min_rating')).toBe('4');
    expect(request.request.params.get('page')).toBe('1');
    request.flush(populated);
    expect(component.page).toBe(1);
  });

  it('bounds star displays and handles missing breakdown buckets', () => {
    load(empty);
    expect(component.getStars(-10)).toBe('☆☆☆☆☆');
    expect(component.getStars(2.5)).toBe('★★★☆☆');
    expect(component.getStars(9)).toBe('★★★★★');
    expect(component.breakdownCount(1)).toBe(0);
    expect(component.averageRating).toBe(0);
  });

  it('allows editing only for the review owner', () => {
    load();
    expect(component.isMyReview(review)).toBeFalse();
    component.startEdit(review);
    expect(component.editingReviewId).toBeNull();
    auth.currentUser.set({ ...customer, user_id: 100 });
    expect(component.isMyReview(review)).toBeFalse();
    auth.currentUser.set(customer);
    expect(component.isMyReview(review)).toBeTrue();
    component.startEdit(review);
    expect(component.editingReviewId).toBe(42);
    expect(component.editForm.feedback.title).toBe('Very good');
    expect(component.editForm.rating.cleanliness).toBe(4);
  });

  it('does not allow cancelling an edit while a save is in progress', () => {
    load();
    auth.currentUser.set(customer);
    component.startEdit(review);
    component.isSaving = true;
    component.cancelEdit();
    expect(component.editingReviewId).toBe(42);
    component.isSaving = false;
    component.cancelEdit();
    expect(component.editingReviewId).toBeNull();
    expect(component.editForm.rating.overall).toBe(5);
  });

  it('validates blank feedback and out-of-range ratings before making a PUT', () => {
    load();
    auth.currentUser.set(customer);
    component.startEdit(review);
    component.editForm.feedback.title = '  ';
    component.saveReview();
    expect(component.editErrorMessage).toContain('title and a comment');
    component.editForm.feedback.title = 'Valid title';
    component.editForm.rating.overall = 6;
    component.saveReview();
    expect(component.editErrorMessage).toContain('valid rating');
    component.editForm.rating.overall = 5;
    component.editForm.feedback.comment = 'x'.repeat(2001);
    component.saveReview();
    expect(component.editErrorMessage).toContain('character limit');
    http.expectNone(reviewUrl);
  });

  it('trims feedback on PUT, refreshes the list and shows success', () => {
    load();
    auth.currentUser.set(customer);
    spyOn(toast, 'success');
    component.startEdit(review);
    component.editForm.feedback.title = '  Updated stay  ';
    component.editForm.feedback.comment = '  Excellent staff  ';
    component.saveReview();
    const request = http.expectOne(req => req.url === reviewUrl && req.method === 'PUT');
    expect(request.request.body.feedback).toEqual({
      title: 'Updated stay', comment: 'Excellent staff'
    });
    expect(component.isSaving).toBeTrue();
    request.flush({ message: 'Updated' });
    http.expectOne(req => req.url === reviewsUrl).flush(populated);
    expect(component.editingReviewId).toBeNull();
    expect(component.isSaving).toBeFalse();
    expect(toast.success).toHaveBeenCalledWith('Your review was updated.');
  });

  it('keeps the edit form open after a failed PUT', () => {
    load();
    auth.currentUser.set(customer);
    component.startEdit(review);
    component.saveReview();
    http.expectOne(req => req.url === reviewUrl && req.method === 'PUT').flush(
      { message: 'Review editing is unavailable' },
      { status: 409, statusText: 'Conflict' }
    );
    expect(component.isSaving).toBeFalse();
    expect(component.editingReviewId).toBe(42);
    expect(component.editErrorMessage).toBe('Review editing is unavailable');
  });

  it('does not DELETE when the owner declines the confirmation', async () => {
    load();
    auth.currentUser.set(customer);
    spyOn(confirm, 'ask').and.returnValue(Promise.resolve(false));
    await component.deleteReview(review);
    expect(confirm.ask).toHaveBeenCalled();
    http.expectNone(reviewUrl);
    expect(component.deletingReviewId).toBeNull();
  });

  it('DELETEs only after confirmation, then reloads the first page', async () => {
    load();
    auth.currentUser.set(customer);
    spyOn(confirm, 'ask').and.returnValue(Promise.resolve(true));
    spyOn(toast, 'success');
    component.page = 2;
    await component.deleteReview(review);
    const request = http.expectOne(req => req.url === reviewUrl && req.method === 'DELETE');
    expect(component.deletingReviewId).toBe(42);
    request.flush({ message: 'Removed' });
    const reload = http.expectOne(req => req.url === reviewsUrl);
    expect(reload.request.params.get('page')).toBe('1');
    reload.flush(empty);
    expect(component.deletingReviewId).toBeNull();
    expect(toast.success).toHaveBeenCalledWith('Your review was deleted.');
  });

  it('reports a failed DELETE and restores the buttons', async () => {
    load();
    auth.currentUser.set(customer);
    spyOn(confirm, 'ask').and.returnValue(Promise.resolve(true));
    await component.deleteReview(review);
    http.expectOne(req => req.url === reviewUrl && req.method === 'DELETE').flush(
      { message: 'Only your own reviews can be removed' },
      { status: 403, statusText: 'Forbidden' }
    );
    expect(component.deletingReviewId).toBeNull();
    expect(component.errorMessage).toContain('Only your own reviews');
  });
});
