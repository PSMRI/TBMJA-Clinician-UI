import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { CaseCounts } from '../../core/models/case.model';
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

function render(counts: Observable<CaseCounts>) {
  const calls = { counts: 0 };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      // No `list` here on purpose: the Home page must not call the (non-existent) cases/list.
      {
        provide: CasesService,
        useValue: {
          counts: () => {
            calls.counts++;
            return counts;
          },
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(HomeComponent);
  fixture.detectChanges();
  const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  // "<badge or -> | <title> | <subtitle>"
  const cards = () =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('a')].map(
      (a) =>
        `${text(a.querySelector('span'))} | ${text(a.querySelector('h2'))} | ${text(a.querySelector('p'))}`,
    );
  return { cards, calls };
}

describe('HomeComponent cards', () => {
  it("shows the Clinical Assessment card from the server's counts", () => {
    const { cards } = render(of(COUNTS));
    expect(cards()[0]).toBe('57 | Clinical Assessment | 57 pending · 0 completed');
  });

  it('shows the CXR card with a badge and 0 pending / 0 completed (its count API is not there yet)', () => {
    const { cards } = render(of(COUNTS));
    expect(cards()[1]).toBe('0 | CXR Assessment | 0 pending · 0 completed');
  });

  it('makes exactly one request: the counts (nothing for the CXR card)', () => {
    const { calls } = render(of(COUNTS));
    expect(calls.counts).toBe(1);
  });

  it('keeps the CXR card at 0 when the counts call fails', () => {
    const { cards } = render(throwError(() => new Error('down')));
    expect(cards()[0]).toContain('Loading…');
    expect(cards()[1]).toBe('0 | CXR Assessment | 0 pending · 0 completed');
  });
});
