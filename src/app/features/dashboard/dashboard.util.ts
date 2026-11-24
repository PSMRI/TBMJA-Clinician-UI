import { Advice, CaseListItem, Gender, Outcome } from '../../core/models/case.model';

export type Period = 'all' | 'today' | '7d' | '30d';

export interface DashboardFilters {
  period: Period;
  /** 'all' or an exact village name. */
  village: string;
}

/** PRD breakdowns. Age: Children (<15), Adult (15-59), Elder (60 and above). */
export interface Breakdown {
  sex: Record<Gender, number>;
  age: { children: number; adults: number; elderly: number };
  pregnant: { yes: number; no: number };
}

export interface Indicator {
  n: number;
  /** % of `of` (when the indicator is a share of something). */
  pct: number | null;
  breakdown: Breakdown;
}

export interface DashboardData {
  /** 1. Referred for clinical assessment */
  referred: Indicator;
  /** 2. Assessed by Clinical Specialist (n, %) */
  assessed: Indicator;
  /** 3. Pending: Initial */
  pendingInitial: Indicator;
  /** 4. Pending: Re-review */
  pendingReReview: Indicator;
  /** 6. Clinical outcome - % of each outcome among cases with an assigned outcome */
  outcomes: ({ outcome: Outcome } & Indicator)[];
  /** 7. CXR image reviewed (%), with a village breakdown */
  cxrReviewed: {
    reviewed: number;
    available: number;
    pct: number | null;
    byVillage: { village: string; reviewed: number; available: number; pct: number | null }[];
  };
  /** 8. Recommended advice (n, %) - at least one next step, plus per-advice split */
  anyAdvice: Indicator;
  advice: ({ advice: Advice } & Indicator)[];
}

const pct = (n: number, of: number): number | null =>
  of ? Math.round((n / of) * 1000) / 10 : null;

export function breakdown(rows: CaseListItem[]): Breakdown {
  const b: Breakdown = {
    sex: { Male: 0, Female: 0, Transgender: 0 },
    age: { children: 0, adults: 0, elderly: 0 },
    pregnant: { yes: 0, no: 0 },
  };
  for (const r of rows) {
    b.sex[r.gender]++;
    if (r.age < 15) b.age.children++;
    else if (r.age < 60) b.age.adults++;
    else b.age.elderly++;
    if (r.pregnant) b.pregnant.yes++;
    else b.pregnant.no++;
  }
  return b;
}

const indicator = (rows: CaseListItem[], of?: number): Indicator => ({
  n: rows.length,
  pct: of === undefined ? null : pct(rows.length, of),
  breakdown: breakdown(rows),
});

/** Time Period filter applies to the date the case was listed. */
export function filterRows(
  rows: CaseListItem[],
  f: DashboardFilters,
  now = new Date(),
): CaseListItem[] {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const since =
    f.period === 'today'
      ? startOfToday
      : f.period === '7d'
        ? startOfToday - 6 * 864e5
        : f.period === '30d'
          ? startOfToday - 29 * 864e5
          : -Infinity;
  return rows.filter(
    (r) =>
      new Date(r.listedOn).getTime() >= since && (f.village === 'all' || r.village === f.village),
  );
}

export function computeDashboard(
  all: CaseListItem[],
  f: DashboardFilters,
  now = new Date(),
): DashboardData {
  const rows = filterRows(all, f, now);
  const total = rows.length;

  const withOutcome = rows.filter((r) => r.outcome);
  const cxrRows = rows.filter((r) => r.cxrAvailable);
  const reviewedRows = cxrRows.filter((r) => r.assessmentCount > 0);

  const villages = [...new Set(cxrRows.map((r) => r.village))].sort();

  return {
    referred: indicator(rows),
    assessed: indicator(
      rows.filter((r) => r.status === 'completed'),
      total,
    ),
    pendingInitial: indicator(
      rows.filter((r) => r.status === 'pending' && r.pendingType !== 're-review'),
    ),
    pendingReReview: indicator(
      rows.filter((r) => r.status === 'pending' && r.pendingType === 're-review'),
    ),
    outcomes: (['normal', 'abnormal-tb', 'abnormal-not-tb', 'inconclusive'] as Outcome[]).map(
      (outcome) => ({
        outcome,
        ...indicator(
          withOutcome.filter((r) => r.outcome === outcome),
          withOutcome.length,
        ),
      }),
    ),
    cxrReviewed: {
      reviewed: reviewedRows.length,
      available: cxrRows.length,
      pct: pct(reviewedRows.length, cxrRows.length),
      byVillage: villages.map((village) => {
        const a = cxrRows.filter((r) => r.village === village);
        const v = a.filter((r) => r.assessmentCount > 0);
        return { village, reviewed: v.length, available: a.length, pct: pct(v.length, a.length) };
      }),
    },
    anyAdvice: indicator(
      rows.filter((r) => r.advice.length > 0),
      total,
    ),
    advice: (['naat', 'repeat-cxr', 'refer-specialist', 'other'] as Advice[]).map((advice) => ({
      advice,
      ...indicator(
        rows.filter((r) => r.advice.includes(advice)),
        total,
      ),
    })),
  };
}
