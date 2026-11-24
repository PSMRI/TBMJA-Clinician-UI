import { CaseListItem } from '../../core/models/case.model';
import { computeDashboard, filterRows } from './dashboard.util';

const NOW = new Date(2026, 10, 20, 12);
const day = (n: number) => new Date(2026, 10, 20 - n, 9).toISOString();

const row = (o: Partial<CaseListItem>): CaseListItem => ({
  id: 'x',
  amritId: 'a',
  name: 'n',
  age: 30,
  gender: 'Male',
  pregnant: false,
  guardianRelation: 'HoF',
  guardianName: 'g',
  phone: '9811111111',
  areaType: 'Rural',
  village: 'A',
  listedOn: day(0),
  listingReason: 'cxr-abnormal-naat-negative',
  status: 'pending',
  pendingType: 'initial',
  hasDraft: false,
  hasNewEvidence: false,
  tbSymptomStatus: 'symptomatic',
  cxrStatus: 'abnormal',
  naatStatus: 'negative',
  cxrAvailable: true,
  advice: [],
  assessmentCount: 0,
  ...o,
});

describe('dashboard', () => {
  const rows = [
    row({ id: '1', age: 8, gender: 'Female' }),
    row({
      id: '2',
      age: 65,
      village: 'B',
      status: 'completed',
      pendingType: undefined,
      outcome: 'abnormal-tb',
      assessmentCount: 1,
    }),
    row({
      id: '3',
      gender: 'Female',
      pregnant: true,
      cxrAvailable: false,
      village: 'B',
      pendingType: 're-review',
      outcome: 'inconclusive',
      advice: ['naat', 'other'],
      assessmentCount: 1,
      listedOn: day(10),
    }),
    row({
      id: '4',
      status: 'completed',
      pendingType: undefined,
      outcome: 'normal',
      assessmentCount: 1,
      listedOn: day(40),
    }),
  ];

  it('counts referred / pending / assessed with sex, age and pregnancy breakdowns', () => {
    const d = computeDashboard(rows, { period: 'all', village: 'all' }, NOW);
    expect(d.referred.n).toBe(4);
    expect(d.referred.breakdown.sex).toEqual({ Male: 2, Female: 2, Transgender: 0 });
    expect(d.referred.breakdown.age).toEqual({ children: 1, adults: 2, elderly: 1 });
    expect(d.referred.breakdown.pregnant).toEqual({ yes: 1, no: 3 });
    expect(d.assessed.n).toBe(2);
    expect(d.assessed.pct).toBe(50);
    expect(d.pendingInitial.n).toBe(1);
    expect(d.pendingReReview.n).toBe(1);
  });

  it('outcome % is of cases with an assigned outcome', () => {
    const d = computeDashboard(rows, { period: 'all', village: 'all' }, NOW);
    expect(d.outcomes.find((o) => o.outcome === 'abnormal-tb')?.pct).toBe(33.3);
    expect(d.outcomes.map((o) => o.n)).toEqual([1, 1, 0, 1]);
  });

  it('CXR reviewed % is out of cases with a CXR available, per village too', () => {
    const d = computeDashboard(rows, { period: 'all', village: 'all' }, NOW);
    expect(d.cxrReviewed).toEqual(jasmine.objectContaining({ reviewed: 2, available: 3 }));
    expect(d.cxrReviewed.byVillage.find((v) => v.village === 'B')).toEqual({
      village: 'B',
      reviewed: 1,
      available: 1,
      pct: 100,
    });
  });

  it('advice: at least one next step out of all referred, and per type', () => {
    const d = computeDashboard(rows, { period: 'all', village: 'all' }, NOW);
    expect(d.anyAdvice.n).toBe(1);
    expect(d.anyAdvice.pct).toBe(25);
    expect(d.advice.find((a) => a.advice === 'naat')?.n).toBe(1);
  });

  it('time period and village filters apply to every indicator', () => {
    expect(filterRows(rows, { period: 'today', village: 'all' }, NOW).map((r) => r.id)).toEqual([
      '1',
      '2',
    ]);
    expect(filterRows(rows, { period: '30d', village: 'all' }, NOW).map((r) => r.id)).toEqual([
      '1',
      '2',
      '3',
    ]);
    expect(computeDashboard(rows, { period: 'all', village: 'B' }, NOW).referred.n).toBe(2);
  });

  it('avoids divide-by-zero', () => {
    const d = computeDashboard([], { period: 'all', village: 'all' }, NOW);
    expect(d.assessed.pct).toBeNull();
    expect(d.cxrReviewed.pct).toBeNull();
  });
});
