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
import {
  Advice,
  ApiDeviceOrder,
  ApiAssessmentDraft,
  ImageAnnotation,
  AssessmentPayload,
  CxrAnnotationRequest,
  AssessmentRecord,
  ImageMarks,
  Outcome,
  StructuredFindings,
} from '../../core/models/case.model';

// ---- Clinical Assessment API: POST clinicalAssessment/case/{caseID}/assessment/{draft|submit} ----

export type ApiOutcome =
  | 'NORMAL'
  | 'SUGGESTIVE_OF_TB'
  | 'NOT_SUGGESTIVE_OF_TB'
  | 'INCONCLUSIVE'
  | 'NO_SIGNIFICANT_ABNORMALITY'
  | 'PULMONARY_TB'
  | 'EPTB'
  | 'PULMONARY_AND_EPTB'
  | 'OTHER_RESPIRATORY'
  | 'OTHER_NON_RESPIRATORY'
  | 'FURTHER_EVALUATION_REQUIRED';

export const OUTCOME_TO_API: Record<Outcome, ApiOutcome> = {
  normal: 'NORMAL',
  'abnormal-tb': 'SUGGESTIVE_OF_TB',
  'abnormal-not-tb': 'NOT_SUGGESTIVE_OF_TB',
  inconclusive: 'INCONCLUSIVE',
  'no-abnormality': 'NO_SIGNIFICANT_ABNORMALITY',
  'pulmonary-tb': 'PULMONARY_TB',
  eptb: 'EPTB',
  'pulmonary-and-eptb': 'PULMONARY_AND_EPTB',
  'other-respiratory': 'OTHER_RESPIRATORY',
  'other-non-respiratory': 'OTHER_NON_RESPIRATORY',
  'further-evaluation': 'FURTHER_EVALUATION_REQUIRED',
};

/**
 * NAAT and OTHER_INVESTIGATIONS are confirmed by the API samples. The other two are inferred from
 * the saved assessment's flags (adviceRepeatCxr, adviceReferHigherCentre) - confirm with the backend.
 */
export const ADVICE_TO_API: Record<Advice, string> = {
  naat: 'NAAT',
  other: 'OTHER_INVESTIGATIONS',
  'repeat-cxr': 'REPEAT_CXR',
  'refer-specialist': 'REFER_HIGHER_CENTRE',
};

export const outcomeFromApi = (v: string | undefined): Outcome | null =>
  (Object.keys(OUTCOME_TO_API) as Outcome[]).find((k) => OUTCOME_TO_API[k] === v) ?? null;

/** Request body of both the draft and the submit call; which keys are present depends on the case below. */
export interface AssessmentBody {
  /** The visit the assessment belongs to; the API requires it on submit. */
  visitCode: number;
  /** yyyy-mm-dd */
  assessmentDate: string;
  cxrQualityAdequate?: boolean;
  cxrInterpretation?: string;
  cxrInterpretationCategories?: string;
  cxrInterpretationSubOptions?: string;
  cxrOtherFindings?: string;
  severityGrade?: string;
  abnormalityLocationOtherSites?: string;
  outcome?: ApiOutcome;
  outcomeSubConditions?: string[];
  otherNonRespiratoryCondition?: string;
  advice?: string[];
  otherInvestigationDetails?: string;
  remarks?: string;
  /** Submit only: external id of the latest X-ray device order. */
  xrayExternalOrderID?: string;
  /**
   * The marks of every image the doctor changed, each replacing that image's stored marks (an image
   * with every mark removed is sent with an empty list). Absent when no marks changed.
   */
  cxrAnnotations?: CxrAnnotationRequest[];
}

/** `externalOrderID` of the latest X-ray device order (by `orderedOn`) that has one. */
export function latestXrayExternalOrderId(
  orders: Pick<ApiDeviceOrder, 'orderType' | 'externalOrderID' | 'orderedOn'>[] | null | undefined,
): string | undefined {
  return (
    [...(orders ?? [])]
      .filter((o) => o.orderType?.toUpperCase().startsWith('XRAY') && !!o.externalOrderID)
      .sort((a, b) => (b.orderedOn ?? '').localeCompare(a.orderedOn ?? ''))[0]?.externalOrderID ??
    undefined
  );
}

/** Chips and free text become the API's single interpretation string. */
export function interpretationText(
  p: Pick<AssessmentPayload, 'interpretationOptions' | 'interpretationText'>,
): string {
  const chips = p.interpretationOptions.join(', ');
  const text = p.interpretationText.trim();
  return chips && text ? `${chips}. ${text}` : chips || text;
}

/**
 * The API's three body shapes, built from the form's values (empty values are left out):
 *  - CXR quality NOT adequate -> only assessmentDate, cxrQualityAdequate: false and remarks
 *  - outcome INCONCLUSIVE     -> interpretation, outcome, advice (+ details), remarks
 *  - any other outcome        -> interpretation, outcome, remarks
 * The same builder serves drafts (whatever is filled in so far) and the final submit.
 */
export function toAssessmentBody(
  p: AssessmentPayload,
  visitCode: number,
  marks: ImageMarks[] = [],
): AssessmentBody {
  const body = assessmentFields(p, visitCode);
  if (marks.length) {
    body.cxrAnnotations = marks.map((m) => ({
      imageID: m.documentID,
      dicom: null,
      note: null,
      annotations: m.annotations.map(({ id, tool, comment, shape }) => ({
        id,
        tool,
        comment,
        shape,
      })),
    }));
  }
  return body;
}

function assessmentFields(p: AssessmentPayload, visitCode: number): AssessmentBody {
  const body: AssessmentBody = { visitCode, assessmentDate: p.assessmentDate };
  const remarks = p.remarks.trim();

  if (p.cxrQualityAdequate === false) {
    body.cxrQualityAdequate = false;
    if (remarks) body.remarks = remarks;
    return body;
  }

  if (typeof p.cxrQualityAdequate === 'boolean') body.cxrQualityAdequate = p.cxrQualityAdequate;
  if (p.findings) return structuredFields(body, p, p.findings);
  const interpretation = interpretationText(p);
  if (interpretation) body.cxrInterpretation = interpretation;
  if (p.outcome) body.outcome = OUTCOME_TO_API[p.outcome];

  if (p.outcome === 'inconclusive') {
    if (p.advice.length) body.advice = p.advice.map((a) => ADVICE_TO_API[a]);
    if (p.advice.includes('other') && p.otherInvestigationDetails.trim()) {
      body.otherInvestigationDetails = p.otherInvestigationDetails.trim();
    }
  }
  if (remarks) body.remarks = remarks;
  return body;
}

/** The coded form: no free-text interpretation; advice and remarks go with any outcome. */
function structuredFields(
  body: AssessmentBody,
  p: AssessmentPayload,
  f: StructuredFindings,
): AssessmentBody {
  if (f.categories.length) {
    body.cxrInterpretationCategories = JSON.stringify(f.categories);
    const details: Record<string, unknown> = {};
    const locations: Record<string, string[]> = {};
    const otherSites: Record<string, string> = {};
    for (const code of f.categories) {
      if (f.subOptions[code]?.length) details[code] = f.subOptions[code];
      if (!f.locations[code]?.length) continue;
      locations[code] = f.locations[code];
      if (locations[code].includes('OTHER_SITES') && f.otherSites[code]) {
        otherSites[code] = f.otherSites[code];
      }
    }
    if (Object.keys(locations).length) details[LOCATION_KEY] = locations;
    if (Object.keys(otherSites).length) {
      body.abnormalityLocationOtherSites = JSON.stringify(otherSites);
    }
    if (Object.keys(details).length) body.cxrInterpretationSubOptions = JSON.stringify(details);
    if (f.categories.includes('OTHER_FINDINGS') && f.otherFindings) {
      body.cxrOtherFindings = f.otherFindings;
    }
  }
  if (f.severityGrade) body.severityGrade = f.severityGrade;
  if (p.outcome) body.outcome = OUTCOME_TO_API[p.outcome];
  if (f.subConditions.length) body.outcomeSubConditions = f.subConditions;
  if (f.otherNonRespiratory) body.otherNonRespiratoryCondition = f.otherNonRespiratory;
  if (f.adviceNone) body.advice = ['NONE'];
  else if (p.advice.length) body.advice = p.advice.map((a) => ADVICE_TO_API[a]);
  if (p.otherInvestigationDetails.trim()) {
    body.otherInvestigationDetails = p.otherInvestigationDetails.trim();
  }
  if (p.remarks.trim()) body.remarks = p.remarks.trim();
  return body;
}

/** Key of the per-finding locations inside `cxrInterpretationSubOptions`. */
const LOCATION_KEY = 'abnormalityLocation';

const parseJson = (raw: string | null | undefined): unknown => {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];

const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const stringLists = (v: unknown): Record<string, string[]> =>
  Object.fromEntries(
    Object.entries(record(v))
      .filter(([, x]) => Array.isArray(x))
      .map(([k, x]) => [k, strings(x)]),
  );

/** The coded fields of a saved assessment; undefined when it has none (CXR form, older records). */
function findingsFromApi(a: ApiAssessmentDraft): StructuredFindings | undefined {
  const { [LOCATION_KEY]: locationsRaw, ...details } = record(
    parseJson(a.cxrInterpretationSubOptions),
  );
  const locations = stringLists(locationsRaw);
  const rawSites = a.abnormalityLocationOtherSites ?? '';
  const parsedSites = record(parseJson(rawSites));
  const otherSites = Object.fromEntries(
    Object.entries(parsedSites).filter((x): x is [string, string] => typeof x[1] === 'string'),
  );
  // Older records: one flat list and plain text, not tied to any finding.
  const earlier = {
    locations: Object.keys(locations).length ? [] : [...(a.abnormalityLocations ?? [])],
    otherSites: Object.keys(parsedSites).length ? '' : rawSites,
  };
  const f: StructuredFindings = {
    categories: strings(parseJson(a.cxrInterpretationCategories)),
    subOptions: stringLists(details),
    otherFindings: a.cxrOtherFindings ?? '',
    severityGrade: a.severityGrade ?? '',
    locations,
    otherSites,
    ...(earlier.locations.length || earlier.otherSites ? { earlierLocations: earlier } : {}),
    subConditions: [...(a.outcomeSubConditions ?? [])],
    otherNonRespiratory: a.otherNonRespiratoryCondition ?? '',
    ...(a.adviceNone ? { adviceNone: true } : {}),
  };
  const filled = Object.values(f).some((v) => (typeof v === 'object' ? Object.keys(v).length : v));
  return filled ? f : undefined;
}

/** `data` of a successful submit, plus the server's message. */
export interface AssessmentResult {
  caseID: number;
  assessmentID: number;
  visitNo: number;
  /** COMPLETED | PENDING_RE_REVIEW */
  status: string;
  /** Retests the backend raised, e.g. ["NAAT"]. */
  retestRequests: string[];
  message: string;
}

const RETEST_LABELS: Record<string, string> = {
  NAAT: 'NAAT',
  REPEAT_CXR: 'repeat chest X-ray',
  OTHER_INVESTIGATIONS: 'other investigations',
};

/** Toast text after a submit: the server's message plus any retest it requested. */
export function describeResult(r: AssessmentResult): string {
  const retests = (r.retestRequests ?? []).map((x) => RETEST_LABELS[x] ?? x.toLowerCase());
  return retests.length ? `${r.message}. Requested: ${retests.join(', ')}.` : r.message;
}

/** Completed cases go to the Completed tab, everything else to Pending > Re-review. */
export const isCompleted = (r: Pick<AssessmentResult, 'status'>): boolean =>
  r.status.toUpperCase().startsWith('COMPLETED');

/** A saved draft (or submitted assessment) -> the form's values, to prefill / show read-only. */
export function assessmentToPayload(a: ApiAssessmentDraft): AssessmentPayload {
  const advice: Advice[] = [];
  if (a.adviceNaat) advice.push('naat');
  if (a.adviceRepeatCxr) advice.push('repeat-cxr');
  if (a.adviceReferHigherCentre) advice.push('refer-specialist');
  if (a.adviceOtherInvestigations) advice.push('other');
  const findings = findingsFromApi(a);
  return {
    ...(findings ? { findings } : {}),
    assessmentDate: a.assessmentDate,
    // Keep the persisted value: null (no CXR, field omitted on save) stays distinct from an
    // explicit false (image rated inadequate).
    cxrQualityAdequate: a.cxrQualityAdequate,
    // The API stores one string; the form's chips cannot be recovered from it, so it is shown as text.
    interpretationOptions: [],
    interpretationText: a.cxrInterpretation ?? '',
    outcome: outcomeFromApi(a.outcome ?? undefined),
    advice,
    otherInvestigationDetails: a.otherInvestigationDetails ?? '',
    remarks: a.remarks ?? '',
  };
}

/** A submitted assessment -> a row of "previous visits". */
/** The stored marks of an assessment, per image (documentID). */
export function assessmentMarks(
  a: ApiAssessmentDraft | undefined,
): Record<number, ImageAnnotation[]> {
  return Object.fromEntries(
    (a?.cxrAnnotations ?? []).map((c) => [
      c.imageID,
      (c.annotations ?? []).map((m) => ({
        id: m.id,
        tool: m.tool,
        comment: m.comment ?? '',
        author: m.author ?? '',
        updatedAt: m.updatedAt ?? '',
        shape: m.shape,
      })),
    ]),
  );
}

export function assessmentToRecord(a: ApiAssessmentDraft): AssessmentRecord {
  return {
    ...assessmentToPayload(a),
    id: String(a.assessmentID),
    visitNo: a.visitNo ?? undefined,
    specialistName: a.doctorName,
    specialisation: a.specialisation?.trim() || null,
    submittedAt: a.submittedAt ?? a.lastSavedAt ?? a.assessmentDate,
  };
}
