/*
 * AMRIT – Accessible Medical Records via Integrated Technology
 * Integrated EHR (Electronic Health Records) Solution
 *
 * Copyright (C) "Piramal Swasthya Management and Research Institute"
 *
 * This file is part of AMRIT.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see https://www.gnu.org/licenses/.
 */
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
  referHc: 4,
};

const CXR_COUNTS: CaseCounts = { ...COUNTS, total: 9, pending: 6, completed: 3 };

function render(counts: (aiInvalidCxr: boolean) => Observable<CaseCounts>) {
  const asked: boolean[] = [];
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      // No `list` here on purpose: the Home page must not call the (non-existent) cases/list.
      {
        provide: CasesService,
        useValue: {
          counts: (aiInvalidCxr: boolean) => {
            asked.push(aiInvalidCxr);
            return counts(aiInvalidCxr);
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
  return { cards, asked };
}

const both = (aiInvalidCxr: boolean) => of(aiInvalidCxr ? CXR_COUNTS : COUNTS);

describe('HomeComponent cards', () => {
  it('shows each card from its own counts', () => {
    const { cards } = render(both);
    expect(cards()[0]).toBe('57 | Clinical Assessment | 57 pending · 0 completed');
    expect(cards()[1]).toBe('9 | CXR Assessment | 6 pending · 3 completed');
  });

  it('shows the Referrals card with only the referHc total', () => {
    const { cards } = render(both);
    expect(cards()[2]).toBe('4 | Referred to a Specialist / Higher Centre | ');
  });

  it('asks the counts API with aiInvalidCxr false for Clinical Assessment and true for CXR', () => {
    const { asked } = render(both);
    expect(asked).toEqual([false, true]);
  });

  it('keeps a card on Loading… when only its counts call fails', () => {
    const { cards } = render((x) => (x ? throwError(() => new Error('down')) : of(COUNTS)));
    expect(cards()[0]).toContain('57 pending');
    expect(cards()[1]).toContain('Loading…');
  });
});
