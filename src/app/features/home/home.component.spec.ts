import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { CaseCounts, CaseListItem } from '../../core/models/case.model';
import { CasesService } from '../clinical-assessment/cases.service';
import { HomeComponent } from './home.component';

// Exactly the data from GET clinicalAssessment/counts.
const COUNTS: CaseCounts = {
  total: 57,
  pending: 57,
  pendingInitial: 57,
  pendingReReview: 0,
  reReviewWithNewEvidence: 0,
  inReview: 0,
  completed: 0,
};

const row = (status: 'pending' | 'completed', cxrAvailable: boolean) =>
  ({ status, cxrAvailable }) as CaseListItem;

function render(counts: Observable<CaseCounts>, list: Observable<CaseListItem[]>) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: CasesService, useValue: { counts: () => counts, list: () => list } },
    ],
  });
  const fixture = TestBed.createComponent(HomeComponent);
  fixture.detectChanges();
  const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  // "<badge> | <title> | <counts line>"
  const cards = () =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('a')].map(
      (a) =>
        `${text(a.querySelector('span'))} | ${text(a.querySelector('h2'))} | ${text(a.querySelector('p'))}`,
    );
  return { cards };
}

describe('HomeComponent cards', () => {
  it("shows the Clinical Assessment card from the server's counts", () => {
    const { cards } = render(of(COUNTS), of([]));
    expect(cards()[0]).toBe('57 | Clinical Assessment | 57 pending · 0 completed');
  });

  it('derives the CXR card from the line list', () => {
    const { cards } = render(
      of(COUNTS),
      of([row('pending', true), row('completed', true), row('pending', false)]),
    );
    expect(cards()[1]).toBe('2 | CXR Assessment | 1 pending · 1 completed');
  });

  it('keeps the CXR card working when the counts call fails', () => {
    const { cards } = render(
      throwError(() => new Error('down')),
      of([row('pending', true)]),
    );
    expect(cards()[0]).toContain('Loading…');
    expect(cards()[1]).toBe('1 | CXR Assessment | 1 pending · 0 completed');
  });

  it('keeps the counts card working when the list call fails', () => {
    const { cards } = render(
      of(COUNTS),
      throwError(() => new Error('down')),
    );
    expect(cards()[0]).toBe('57 | Clinical Assessment | 57 pending · 0 completed');
    expect(cards()[1]).toContain('Loading…');
  });
});
