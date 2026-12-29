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
import { Advice, ClinicalOutcome, CxrOutcome } from '../../core/models/case.model';
import { OUTCOME_TO_API } from '../clinical-assessment/assessment-api.mapper';
import { CLINICAL_OUTCOMES, CXR_FINDINGS } from '../clinical-assessment/assessment-options';

/** Time Period options; each is turned into whole days (fromDate..toDate, both included). */
export type Period = 'today' | '7d' | '30d' | 'month';

export const PERIODS: { value: Period; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'month', label: 'This month' },
];

const iso = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** yyyy-mm-dd range for a period, both days included. */
export function periodRange(p: Period, now = new Date()): { fromDate: string; toDate: string } {
  const day = (offset: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  const from =
    p === 'today'
      ? day(0)
      : p === '7d'
        ? day(-6)
        : p === '30d'
          ? day(-29)
          : new Date(now.getFullYear(), now.getMonth(), 1);
  return { fromDate: iso(from), toDate: iso(now) };
}

/** Request body of POST clinicalAssessment/dashboard. */
export interface DashboardRequest {
  fromDate: string;
  toDate: string;
  vanID?: number;
  villageID?: number;
}

/** One village of GET clinicalAssessment/dashboard/villages. */
export interface VillageOption {
  villageID: number;
  villageName: string;
}

/** PRD breakdowns. Age: Children (<15), Adult (15-59), Elder (60 and above). */
export interface Breakdown {
  sex: { male: number; female: number; transgender: number; unknown: number };
  age: { children: number; adults: number; elderly: number; unknown: number };
  /** Filled by the API only for some indicators (null otherwise). */
  pregnant: { yes: number; no: number };
}

export interface Indicator {
  n: number;
  /** null when the number has no base (e.g. referred itself). */
  pct: number | null;
  breakdown: Breakdown;
}

/** A recommended advice row; "None" is an answer of its own, not one of the form's advice values. */
export type DashboardAdvice = Advice | 'none';

export interface DashboardData {
  referred: Indicator;
  assessed: Indicator;
  pendingInitial: Indicator;
  pendingReReview: Indicator;
  /** Assessment outcome / prognosis: the Clinical Assessment form's seven options. */
  outcomes: ({ outcome: ClinicalOutcome } & Indicator)[];
  /** The CXR Assessment card's four outcomes. */
  cxrResults: ({ outcome: CxrOutcome } & Indicator)[];
  cxrAbnormalities: ({ category: string; label: string } & Indicator)[];
  /** Free text, so the rows are whatever was entered. */
  severityGrades: ({ grade: string } & Indicator)[];
  cxrReviewed: { reviewed: number; available: number; pct: number | null };
  anyAdvice: Indicator;
  advice: ({ advice: DashboardAdvice } & Indicator)[];
}

// ---------------------------------------------------------------------------------------------
// API -> view model. The mapping is deliberately forgiving about the exact JSON shape: a count may
// be a plain number or an object ({n|count|total}), the maps may be keyed objects or arrays.
// ---------------------------------------------------------------------------------------------

type Json = Record<string, unknown> | null | undefined;
const obj = (v: unknown): Json =>
  v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
const num = (v: unknown): number => (typeof v === 'number' && isFinite(v) ? v : 0);
const pctOf = (v: unknown): number | null => (typeof v === 'number' && isFinite(v) ? v : null);

/** A count: 5 or {n: 5} / {count: 5} / {total: 5}. */
function count(v: unknown): number {
  const o = obj(v);
  return o ? num(o['n'] ?? o['count'] ?? o['total'] ?? o['value']) : num(v);
}

/** First present key, case-insensitive. */
function pick(o: Json, ...keys: string[]): unknown {
  if (!o) return undefined;
  for (const k of keys) {
    const hit = Object.keys(o).find((x) => x.toLowerCase() === k.toLowerCase());
    if (hit !== undefined) return o[hit];
  }
  return undefined;
}

/**
 * The API's breakdown is flat: male, female, transgender, sexUnknown, children, adults, elderly,
 * ageUnknown and pregnant, each `{n, percent}` (pregnant is null where it does not apply). `total` is
 * the indicator's own count, used to derive "not pregnant". Nested `{sex, age}` objects also work.
 */
export function toBreakdown(raw: unknown, total = 0): Breakdown {
  const b = obj(raw);
  const sex = obj(pick(b, 'bySex', 'sex')) ?? b;
  const age = obj(pick(b, 'byAge', 'age')) ?? b;
  const preg = pick(b, 'pregnant', 'pregnancy', 'byPregnancy');
  const pregObj = obj(preg);
  const hasYesNo = !!pregObj && pick(pregObj, 'yes', 'no') !== undefined;
  const yes = hasYesNo ? count(pick(pregObj, 'yes')) : count(preg);
  return {
    sex: {
      male: count(pick(sex, 'male')),
      female: count(pick(sex, 'female')),
      transgender: count(pick(sex, 'transgender')),
      unknown: count(pick(sex, 'sexUnknown', 'unknown')),
    },
    age: {
      children: count(pick(age, 'children')),
      adults: count(pick(age, 'adults', 'adult')),
      elderly: count(pick(age, 'elderly', 'elder')),
      unknown: count(pick(age, 'ageUnknown', 'unknown')),
    },
    pregnant: {
      yes,
      // null = the API does not split this indicator by pregnancy
      no: hasYesNo ? count(pick(pregObj, 'no')) : preg == null ? 0 : Math.max(total - yes, 0),
    },
  };
}

/** `{ total: {n, percent}, breakdown: {...} }` -> Indicator. */
export function toIndicator(raw: unknown): Indicator {
  // outcome / advice rows wrap the indicator: { outcome: 'NORMAL', cases: { total, breakdown } }
  const o = obj(pick(obj(raw), 'cases')) ?? obj(raw);
  const total = pick(o, 'total');
  const t = obj(total);
  const n = t ? count(t) : count(total ?? raw);
  return {
    n,
    pct: pctOf(
      t ? pick(t, 'percent', 'pct', 'percentage') : pick(o, 'percent', 'pct', 'percentage'),
    ),
    breakdown: toBreakdown(pick(o, 'breakdown'), n),
  };
}

const CXR_RESULTS: CxrOutcome[] = ['normal', 'abnormal-tb', 'abnormal-not-tb', 'inconclusive'];
const ADVICE_KEYS: Record<DashboardAdvice, string[]> = {
  naat: ['NAAT'],
  'repeat-cxr': ['REPEAT_CXR', 'REPEAT_XRAY', 'repeatCxr'],
  'refer-specialist': ['REFER_HIGHER_CENTRE', 'REFER_HIGHER_CENTER', 'referHigherCentre'],
  other: ['OTHER_INVESTIGATIONS', 'otherInvestigations'],
  none: ['NONE'],
};

/** Finds one entry of a keyed object or of a list of `{outcome|advice|category|...: ...}` rows. */
function entry(raw: unknown, names: string[]): unknown {
  const norm = (x: unknown) =>
    String(x)
      .replace(/[^a-z]/gi, '')
      .toLowerCase();
  const wanted = names.map(norm);
  if (Array.isArray(raw)) {
    return raw.find((r) => {
      const o = obj(r);
      const label = pick(o, 'outcome', 'advice', 'category', 'name', 'key', 'type', 'code');
      return label !== undefined && wanted.includes(norm(label));
    });
  }
  const o = obj(raw);
  const hit = o && Object.keys(o).find((k) => wanted.includes(norm(k)));
  return hit ? o[hit] : undefined;
}

function toSeverityGrades(raw: unknown): DashboardData['severityGrades'] {
  return (Array.isArray(raw) ? raw : []).flatMap((row) => {
    const grade = pick(obj(row), 'grade');
    return typeof grade === 'string' && grade ? [{ grade, ...toIndicator(row) }] : [];
  });
}

export function toDashboard(raw: unknown): DashboardData {
  const d = obj(raw);
  const cxr = obj(pick(d, 'cxrImagesReviewed', 'cxrReviewed'));
  const reviewedRaw = pick(cxr, 'reviewed');
  const reviewedObj = obj(reviewedRaw);
  const available = count(pick(cxr, 'imagesAvailable', 'available'));
  const reviewed = count(reviewedRaw);
  return {
    referred: toIndicator(pick(d, 'referred')),
    assessed: toIndicator(pick(d, 'assessed')),
    pendingInitial: toIndicator(pick(d, 'pendingInitial')),
    pendingReReview: toIndicator(pick(d, 'pendingReReview')),
    outcomes: CLINICAL_OUTCOMES.map((outcome) => ({
      outcome,
      ...toIndicator(entry(pick(d, 'outcomes'), [OUTCOME_TO_API[outcome]])),
    })),
    cxrResults: CXR_RESULTS.map((outcome) => ({
      outcome,
      ...toIndicator(entry(pick(d, 'cxrAssessmentResults'), [OUTCOME_TO_API[outcome]])),
    })),
    cxrAbnormalities: CXR_FINDINGS.map(({ value, label }) => ({
      category: value,
      label,
      ...toIndicator(entry(pick(d, 'cxrAbnormalities'), [value])),
    })),
    severityGrades: toSeverityGrades(pick(d, 'severityGrades')),
    cxrReviewed: {
      reviewed,
      available,
      pct:
        pctOf(
          reviewedObj
            ? pick(reviewedObj, 'percent', 'pct', 'percentage')
            : pick(cxr, 'percent', 'pct', 'percentage'),
        ) ?? (available ? Math.round((reviewed / available) * 1000) / 10 : null),
    },
    anyAdvice: toIndicator(pick(d, 'anyAdvice')),
    advice: (Object.keys(ADVICE_KEYS) as DashboardAdvice[]).map((advice) => ({
      advice,
      ...toIndicator(entry(pick(d, 'advice'), ADVICE_KEYS[advice])),
    })),
  };
}

/** Villages come as a list of {villageID, villageName}. */
export function toVillages(raw: unknown): VillageOption[] {
  return (Array.isArray(raw) ? raw : [])
    .map((r) => obj(r))
    .filter((r): r is Record<string, unknown> => !!r && typeof r['villageID'] === 'number')
    .map((r) => ({
      villageID: r['villageID'] as number,
      villageName: String(r['villageName'] ?? ''),
    }))
    .sort((a, b) => a.villageName.localeCompare(b.villageName));
}
