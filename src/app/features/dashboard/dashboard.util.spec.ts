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
import { periodRange, toDashboard, toVillages } from './dashboard.util';

const cell = (n: number, percent: number | null = null) => ({ n, percent });
const bd = (pregnant: unknown = cell(1)) => ({
  male: cell(1),
  female: cell(2),
  transgender: cell(0),
  sexUnknown: cell(1),
  children: cell(1),
  adults: cell(2),
  elderly: cell(1),
  ageUnknown: cell(0),
  pregnant,
});

describe('dashboard mapping (real response shape)', () => {
  it('maps indicators, wrapped outcome/advice rows and the flat breakdown', () => {
    const d = toDashboard({
      referred: { total: cell(10), breakdown: bd(cell(2)) },
      assessed: { total: cell(4, 40), breakdown: bd() },
      pendingInitial: { total: cell(5), breakdown: bd(null) },
      pendingReReview: { total: cell(1), breakdown: bd(null) },
      cxrAssessmentResults: [{ outcome: 'NORMAL', cases: { total: cell(3, 75), breakdown: bd() } }],
      cxrImagesReviewed: { imagesAvailable: 8, reviewed: cell(2, 25) },
      anyAdvice: { total: cell(2, 20), breakdown: bd(null) },
      advice: [{ advice: 'REPEAT_CXR', cases: { total: cell(1, 10), breakdown: bd(null) } }],
    });
    expect(d.referred.n).toBe(10);
    expect(d.referred.pct).toBeNull();
    expect(d.referred.breakdown.pregnant).toEqual({ yes: 2, no: 8 });
    expect(d.assessed.pct).toBe(40);
    expect(d.assessed.breakdown.sex).toEqual({ male: 1, female: 2, transgender: 0, unknown: 1 });
    expect(d.assessed.breakdown.age.adults).toBe(2);
    expect(d.pendingInitial.breakdown.pregnant).toEqual({ yes: 0, no: 0 });
    expect(d.cxrResults.find((o) => o.outcome === 'normal')?.n).toBe(3);
    expect(d.cxrResults.find((o) => o.outcome === 'normal')?.pct).toBe(75);
    expect(d.cxrResults.find((o) => o.outcome === 'inconclusive')?.n).toBe(0);
    expect(d.cxrReviewed).toEqual({ reviewed: 2, available: 8, pct: 25 });
    expect(d.advice.find((a) => a.advice === 'repeat-cxr')?.pct).toBe(10);
    expect(d.advice.find((a) => a.advice === 'naat')?.n).toBe(0);
  });

  it('maps the outcomes, abnormalities, severity grades and "None" advice', () => {
    const row = (n: number) => ({ total: cell(n, 50), breakdown: bd(null) });
    const d = toDashboard({
      outcomes: [{ outcome: 'EPTB', cases: row(2) }],
      cxrAbnormalities: [{ category: 'CAVITARY_LESIONS', cases: row(3) }],
      severityGrades: [
        { grade: 'Moderate', cases: row(2) },
        { grade: 'Severe', cases: row(1) },
      ],
      advice: [{ advice: 'NONE', cases: row(4) }],
    });
    expect(d.outcomes.length).toBe(7);
    expect(d.outcomes.find((o) => o.outcome === 'eptb')?.n).toBe(2);
    expect(d.cxrAbnormalities.length).toBe(12);
    expect(d.cxrAbnormalities.find((a) => a.category === 'CAVITARY_LESIONS')?.n).toBe(3);
    expect(d.severityGrades.map((g) => [g.grade, g.n])).toEqual([
      ['Moderate', 2],
      ['Severe', 1],
    ]);
    expect(d.advice.find((a) => a.advice === 'none')?.n).toBe(4);
  });

  it('handles an empty response', () => {
    const d = toDashboard(null);
    expect(d.referred.n).toBe(0);
    expect(d.cxrReviewed.pct).toBeNull();
  });

  it('computes whole-day ranges, both days included', () => {
    const now = new Date(2026, 10, 30, 15, 0);
    expect(periodRange('today', now)).toEqual({ fromDate: '2026-11-30', toDate: '2026-11-30' });
    expect(periodRange('7d', now)).toEqual({ fromDate: '2026-11-24', toDate: '2026-11-30' });
    expect(periodRange('30d', now)).toEqual({ fromDate: '2026-11-01', toDate: '2026-11-30' });
    expect(periodRange('month', now)).toEqual({ fromDate: '2026-11-01', toDate: '2026-11-30' });
  });

  it('maps and sorts villages', () => {
    expect(
      toVillages([
        { villageID: 2, villageName: 'Zed' },
        { villageID: 1, villageName: 'Amar' },
      ]).map((v) => v.villageName),
    ).toEqual(['Amar', 'Zed']);
  });
});
