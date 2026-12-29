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
import { assessmentMarks, assessmentToPayload, assessmentToRecord } from './assessment-api.mapper';
import {
  ApiAppTest,
  ApiAssessmentDraft,
  ApiAssessmentsResponse,
  ApiBeneficiaryDetail,
  ApiCase,
  ApiGeneralExamination,
  ApiScreening,
  Case,
  CaseLock,
  ChiefComplaint,
  ClinicalSummary,
  CxrStatus,
  Diagnostics,
  NaatStatus,
  PendingType,
  VisitOption,
} from '../../core/models/case.model';

/** The case's own state (GET case/{caseID}); the beneficiary response doesn't carry it. */
export interface CaseContext {
  /** Raw API status, e.g. PENDING_INITIAL | PENDING_RE_REVIEW | COMPLETED. */
  status?: string;
  listedOn?: string;
  hasNewEvidence?: boolean;
  /** Who has the case in review. */
  inReview?: CaseLock | null;
}

export function toCaseContext(c: ApiCase): CaseContext {
  return {
    status: c.status,
    listedOn: c.dateListed,
    hasNewEvidence: c.newEvidence,
    inReview: c.inReview?.inReview
      ? {
          byDoctor: c.inReview.byDoctor,
          mine: c.inReview.mine,
          lockedUntil: c.inReview.lockedUntil,
        }
      : null,
  };
}

/** Screening flag -> label shown under "TB symptoms" (PRD: only answers of "Yes" are listed). */
export const SYMPTOM_FLAGS: readonly [keyof ApiScreening, string][] = [
  ['coughMoreThan2Weeks', 'Cough > 2 weeks'],
  ['feverMoreThan2Weeks', 'Fever > 2 weeks'],
  ['bloodInSputum', 'Blood in sputum'],
  ['weightLoss', 'Weight loss'],
  ['nightSweats', 'Night sweats'],
  ['riseOfFever', 'Rise of fever'],
  ['lossOfAppetite', 'Loss of appetite'],
  ['chestPain', 'Chest pain'],
  ['shortnessOfBreath', 'Shortness of breath'],
  ['fatigue', 'Fatigue'],
  ['failureToGainWeight', 'Failure to gain weight'],
  ['decreasedActivityOrPlayfulness', 'Decreased activity / playfulness'],
  ['historyOfTb', 'History of TB'],
  ['tbInLastFiveYears', 'TB in the last 5 years'],
  ['takingAntiTbDrugs', 'Currently taking anti-TB drugs'],
  ['familyMemberWithTb', 'Family member with TB'],
  ['contactWithTbPatient', 'Contact with a TB patient'],
];

const RISK_LABELS: Record<string, string> = {
  PREGNANCY: 'Pregnancy',
  CONTACT_OF_KNOWN_TB_PATIENTS: 'Contact of known TB patients',
  COPD: 'COPD',
  COVID_RECOVERED_PATIENTS: 'COVID recovered patients',
};

const ACRONYMS: Record<string, string> = {
  Tb: 'TB',
  Hiv: 'HIV',
  Copd: 'COPD',
  Covid: 'COVID',
  Naat: 'NAAT',
  Cxr: 'CXR',
  Mtb: 'MTB',
  Mdr: 'MDR',
  Rif: 'RIF',
  Cad: 'CAD',
};

/** "NOT_DONE" -> "Not done"; leaves null / empty alone. */
export function humanize(v: string | null | undefined): string | undefined {
  if (!v) return undefined;
  const t = v.toLowerCase().replace(/[_-]+/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Order types whose plain title-casing reads badly. */
const ORDER_LABELS: Record<string, string> = {
  XRAY_CHEST: 'Chest X-ray',
  MTB: 'MTB',
  MTB_PLUS: 'MTB Plus',
  XRAY_CHEST_ANNOTATED: 'Chest X-ray (annotated)',
  MDR_RIF: 'MDR-RIF',
};

const titleWords = (v: string) =>
  v
    .toLowerCase()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => {
      const cap = w[0].toUpperCase() + w.slice(1);
      return ACRONYMS[cap] ?? cap;
    })
    .join(' ');

/** "XRAY_CHEST" -> "Chest X-ray"; unknown types are title-cased ("LIQUID_CULTURE" -> "Liquid Culture"). */
export const orderTypeLabel = (type: string): string => ORDER_LABELS[type] ?? titleWords(type);

export const riskLabel = (code: string) => RISK_LABELS[code] ?? titleWords(code);

/** The strings of a JSON-encoded array ("[\\"Fever\\",\\"Gas\\"]"); null when `raw` is not one. */
function jsonList(raw: string): string[] | null {
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : null;
  } catch {
    return null;
  }
}

/** "None of the above" / NOT_APPLICABLE mean no risk factor was recorded. */
const NO_RISK = /^(none of the above|not[ _]applicable)$/i;

/**
 * keyPopulationRiskFactors (screening and examination) is a JSON-encoded string array
 * ("[\"PREGNANCY\"]") or comma-separated text. Returns the recorded values, without the
 * "no risk factor" ones.
 */
export function parseRiskFactors(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return (jsonList(raw) ?? raw.split(','))
    .map((x) => x.trim())
    .filter((x) => x && !NO_RISK.test(x));
}

/** The parsed risk factors as shown: codes get a readable label, free text is kept. */
const riskFactorLabels = (raw: string | null | undefined): string[] =>
  parseRiskFactors(raw).map((x) => (/^[A-Z0-9_]+$/.test(x) ? riskLabel(x) : x));

const byDateDesc = <T>(rows: T[], when: (r: T) => string | null | undefined) =>
  [...rows].sort((a, b) => (when(b) ?? '').localeCompare(when(a) ?? ''));

const joinReasons = (...parts: (string | null)[]) => parts.filter(Boolean).join(' - ') || undefined;

function buildDiagnostics(d: ApiBeneficiaryDetail): Diagnostics {
  const test: ApiAppTest | undefined = byDateDesc(
    d.appTests,
    (t) => t.recordedOn ?? t.visitDate,
  )[0];
  const suspected = byDateDesc(d.tbSuspected, (t) => t.visitDate)[0];

  // ---- CXR ----
  const xrayFromDevice = byDateDesc(
    d.deviceOrders.flatMap((o) =>
      o.results.filter(
        (r) => !!r.xrayState && r.xrayState !== 'PENDING' && r.xrayState !== 'NOT_DONE',
      ),
    ),
    (r) => r.receivedOn,
  )[0];
  // The result and its date always come from the same source; the app visit date is kept when the app result wins.
  const cxrPicked: { result?: string; date?: string } =
    (humanize(test?.chestXrayResult) && {
      result: humanize(test?.chestXrayResult),
      date: test?.visitDate,
    }) ||
    (humanize(xrayFromDevice?.xrayState) && {
      result: humanize(xrayFromDevice?.xrayState),
      date: xrayFromDevice?.receivedOn ?? undefined,
    }) ||
    (humanize(suspected?.chestXrayResult) && {
      result: humanize(suspected?.chestXrayResult),
      date: suspected?.visitDate,
    }) ||
    (test?.xrayState && test.xrayState !== 'NOT_DONE'
      ? { result: humanize(test.xrayState), date: test.visitDate }
      : {});
  const cxrResult = cxrPicked.result;
  const cxrNotConducted =
    test?.chestXrayConducted === false || (!cxrResult && test?.referredForChestXray === false)
      ? joinReasons(
          test?.chestXrayNotConductedReason ?? test?.chestXrayDenialReason ?? null,
          test?.chestXrayNotConductedReasonOther ?? test?.chestXrayDenialReasonOther ?? null,
        )
      : undefined;

  // ---- NAAT: a completed device result beats the (possibly stale) app record ----
  const deviceNaat = byDateDesc(
    d.deviceOrders.flatMap((o) =>
      o.results.filter(
        (r) => r.naatState && r.naatState !== 'PENDING' && r.naatState !== 'NOT_DONE',
      ),
    ),
    (r) => r.receivedOn,
  )[0];
  const naatResult =
    humanize(deviceNaat?.naatState) ??
    humanize(test?.naatResult) ??
    (test?.naatConducted ? humanize(test.naatState) : undefined);

  return {
    cxr: {
      result: cxrResult,
      date: cxrPicked.date,
      notConductedReason: cxrNotConducted,
    },
    naat: {
      result: naatResult,
      date: deviceNaat?.receivedOn ?? test?.visitDate,
      notConductedReason:
        test?.naatConducted === false
          ? joinReasons(test.naatNotConductedReason, test.naatNotConductedReasonOther)
          : undefined,
    },
    liquidCulture: humanize(test?.liquidCultureResult) ?? humanize(suspected?.liquidCultureResult),
  };
}

/** generalExaminations sign -> label. Shown only when the finding is "Present". */
type SignKey = 'pallor' | 'icterus' | 'cyanosis' | 'clubbing' | 'lymphadenopathy' | 'oedema';
const SIGNS: readonly [SignKey & keyof ApiGeneralExamination, string][] = [
  ['pallor', 'Pallor'],
  ['icterus', 'Icterus'],
  ['cyanosis', 'Cyanosis'],
  ['clubbing', 'Clubbing'],
  ['lymphadenopathy', 'Lymphadenopathy'],
  ['oedema', 'Oedema'],
];

const num = (v: number | null | undefined): number | undefined =>
  typeof v === 'number' ? v : undefined;
/** A number the API may also send as text ("98"); undefined when it is null, blank or not a number. */
const numeric = (v: string | number | null | undefined): number | undefined => {
  const n = Number(clean(v) ?? NaN);
  return Number.isFinite(n) ? n : undefined;
};
const clean = (v: string | number | null | undefined): string | undefined =>
  v === null || v === undefined ? undefined : String(v).trim() || undefined;

/** 3 + "Weeks" -> "3 Weeks"; a text duration ("5 days") is kept as it is. */
const withUnit = (
  value: string | number | null | undefined,
  unit: string | null | undefined,
): string | undefined => {
  const v = clean(value);
  return v && clean(unit) ? `${v} ${clean(unit)}` : v;
};

const unique = (xs: string[]) => [...new Set(xs)];

/** An older note's complaint is a JSON list or plain text; a list is shown comma-separated. */
const complaintText = (raw: string | null | undefined): string | undefined =>
  clean(raw ? (jsonList(raw)?.join(', ') ?? raw) : raw);

/** OPD visits (complaints / drugs / remarks are separate lists) and the older notes -> table rows. */
function buildComplaints(d: ApiBeneficiaryDetail): ChiefComplaint[] {
  const rows: ChiefComplaint[] = [];
  for (const v of d.opdVisits ?? []) {
    for (const c of v.chiefComplaints ?? []) {
      if (clean(c.complaint))
        rows.push({
          complaint: c.complaint!.trim(),
          duration: withUnit(c.duration, c.unitOfDuration),
        });
    }
    for (const dr of v.drugs ?? []) {
      if (clean(dr.drugName)) {
        rows.push({
          complaint: '',
          medication: [dr.drugName!.trim(), clean(dr.strength)].filter(Boolean).join(' '),
          frequency: clean(dr.frequency),
          duration: withUnit(dr.duration, dr.durationUnit),
        });
      }
    }
    for (const p of v.prescriptions ?? []) {
      if (clean(p.remarks)) rows.push({ complaint: '', remarks: p.remarks!.trim() });
    }
  }
  for (const n of d.opdNotes ?? []) {
    const complaint = complaintText(n.chiefComplaint);
    if (complaint || clean(n.medication) || clean(n.notes)) {
      rows.push({
        complaint: complaint ?? '',
        medication: clean(n.medication),
        frequency: clean(n.frequency),
        duration: clean(n.duration),
        remarks: clean(n.notes),
      });
    }
  }
  return rows;
}

/**
 * Clinical Summary, field by field (the first element of each list is the current record):
 *  - weight / height / BMI      anthropometry[0]
 *  - temperature, SpO2, Hb      vitals[0]
 *  - pulse, BP, random sugar    generalExaminations[0], else vitals[0]
 *  - chief complaint / drugs    opdVisits[] and opdNotes[]
 *  - TB symptoms                screenings[0] flags that are true
 *  - clinical signs             generalExaminations[0] signs that say "Present"
 *  - risk factors, HIV status   screenings[0], else generalExaminations[0]
 */
function buildSummary(d: ApiBeneficiaryDetail): ClinicalSummary {
  const screening = d.screenings[0];
  const exam = d.generalExaminations?.[0];
  const vital = d.vitals?.[0];
  const body = d.anthropometry?.[0];

  const symptoms = screening
    ? SYMPTOM_FLAGS.filter(([k]) => screening[k] === true).map(([, l]) => l)
    : [];
  const other = clean(screening?.otherSymptomsDetails);
  if (other) symptoms.push(other);

  const risks = riskFactorLabels(screening?.keyPopulationRiskFactors);
  if (screening?.tobaccoUser) risks.push('Tobacco user');
  if (screening?.diabetic) risks.push('Diabetic');
  if (!risks.length) risks.push(...riskFactorLabels(exam?.keyPopulationRiskFactors));

  const signs = exam
    ? SIGNS.filter(
        ([k]) =>
          String(exam[k] ?? '')
            .trim()
            .toLowerCase() === 'present',
      ).map(([, l]) => l)
    : [];

  return {
    weightKg: num(body?.weightKg),
    heightCm: num(body?.heightCm),
    bmi: num(body?.bmi),
    temperatureF: num(vital?.temperature),
    pulse: num(exam?.pulseRate) ?? num(vital?.pulseRate),
    spo2: numeric(vital?.spo2),
    systolic: num(exam?.systolicBp) ?? num(vital?.systolicBp),
    diastolic: num(exam?.diastolicBp) ?? num(vital?.diastolicBp),
    randomBloodSugar: num(exam?.randomBloodSugar) ?? num(vital?.bloodGlucoseRandom),
    haemoglobin: numeric(vital?.hemoglobin),
    chiefComplaints: buildComplaints(d),
    tbSymptoms: symptoms,
    clinicalSigns: signs,
    riskFactors: unique(risks).sort((a, b) => a.localeCompare(b)),
    hivStatus: humanize(screening?.hivStatus) ?? humanize(exam?.hivStatus) ?? 'Unknown',
    // Field notes have no source in the documented response yet.
    fieldNotes: [],
    tbScreeningDate: screening?.visitDate ?? '',
  };
}

/** The API sends "Yes" / "No" (older data may use booleans); undefined when unanswered. */
const isYes = (v: string | boolean | null | undefined): boolean | undefined =>
  v === null || v === undefined ? undefined : v === true || String(v).toLowerCase() === 'yes';

const genderLabel = (g: string | null | undefined) => (g ? titleWords(g) : '');

function guardian(d: ApiBeneficiaryDetail): { relation: string | null; name: string | null } {
  const p = d.profile;
  if (p.fatherName) return { relation: 'Father', name: p.fatherName };
  if (p.spouseName) {
    const g = (p.gender ?? '').toUpperCase();
    return {
      relation: g === 'FEMALE' ? 'Husband' : g === 'MALE' ? 'Wife' : 'Spouse',
      name: p.spouseName,
    };
  }
  if (p.motherName) return { relation: 'Mother', name: p.motherName };
  return { relation: null, name: null };
}

const cxrStatusOf = (r: string | undefined): CxrStatus =>
  r?.toLowerCase() === 'abnormal'
    ? 'abnormal'
    : r?.toLowerCase() === 'normal'
      ? 'normal'
      : 'not-done';
const naatStatusOf = (r: string | undefined): NaatStatus =>
  r?.toLowerCase() === 'positive'
    ? 'positive'
    : r?.toLowerCase() === 'negative'
      ? 'negative'
      : 'not-done';

/** When an assessment was last saved: one fallback chain for the draft pick and the version list. */
const savedAt = (a: ApiAssessmentDraft) => a.lastSavedAt ?? a.submittedAt ?? a.assessmentDate;

/**
 * The assessments API returns `data` as a flat list (a draft has `draft: true`, a submitted visit
 * `draft: false` + `visitNo`); an object form `{draft, assessments}` is tolerated too.
 * Submitted visits come back oldest first, drafts by save time (latest last).
 */
export function splitAssessments(saved: ApiAssessmentsResponse | ApiAssessmentDraft[] | null): {
  drafts: ApiAssessmentDraft[];
  submitted: ApiAssessmentDraft[];
} {
  const list = Array.isArray(saved)
    ? saved
    : [...(saved?.assessments ?? []), ...(saved?.draft ? [saved.draft] : [])];
  const byVisit = (a: ApiAssessmentDraft, b: ApiAssessmentDraft) =>
    (a.visitNo ?? 0) - (b.visitNo ?? 0) || a.assessmentID - b.assessmentID;
  const bySaved = (a: ApiAssessmentDraft, b: ApiAssessmentDraft) =>
    savedAt(a).localeCompare(savedAt(b)) || a.assessmentID - b.assessmentID;
  return {
    drafts: list.filter((a) => a.draft).sort(bySaved),
    submitted: list.filter((a) => !a.draft).sort(byVisit),
  };
}

/**
 * The API leaves a list out (null / missing) when a beneficiary has no such records, so every list
 * is defaulted to [] up front; the rest of the mapping can then rely on them.
 */
export function withDefaults(d: ApiBeneficiaryDetail): ApiBeneficiaryDetail {
  return {
    ...d,
    screenings: d.screenings ?? [],
    generalExaminations: d.generalExaminations ?? [],
    vitals: d.vitals ?? [],
    anthropometry: d.anthropometry ?? [],
    opdVisits: d.opdVisits ?? [],
    opdNotes: d.opdNotes ?? [],
    appTests: d.appTests ?? [],
    deviceOrders: (d.deviceOrders ?? []).map((o) => ({ ...o, results: o.results ?? [] })),
    tbSuspected: d.tbSuspected ?? [],
    tbConfirmed: d.tbConfirmed ?? [],
  };
}

/**
 * The visit dropdown's entries, newest first: the response's own `visits` list. Only an older
 * response without that list falls back to {@link visitsFromRecords}.
 */
export function buildVisits(d: ApiBeneficiaryDetail): VisitOption[] {
  if (!Array.isArray(d.visits)) return visitsFromRecords(d);
  return d.visits
    .filter((v) => typeof v?.visitCode === 'number' && !!v.visitDate)
    .map((v) => ({ visitCode: v.visitCode, visitDate: v.visitDate }))
    .sort((a, b) => b.visitDate.localeCompare(a.visitDate) || b.visitCode - a.visitCode);
}

/**
 * Fallback: every visit the response has records for, newest first. A visit shows up in any list that carries
 * its `visitCode`; its date is the screening's, else the OPD visit's, else the first record's.
 */
function visitsFromRecords(d: ApiBeneficiaryDetail): VisitOption[] {
  const dates = new Map<number, string>();
  const add = (code: number | null | undefined, date: string | null | undefined) => {
    if (typeof code === 'number' && date && !dates.has(code)) dates.set(code, date);
  };
  d.screenings.forEach((r) => add(r.visitCode, r.visitDate));
  d.opdVisits.forEach((r) => add(r.visitCode, r.visitDate));
  d.generalExaminations.forEach((r) => add(r.visitCode, r.examinedOn));
  d.vitals.forEach((r) => add(r.visitCode, r.recordedOn));
  d.anthropometry.forEach((r) => add(r.visitCode, r.recordedOn));
  d.appTests.forEach((r) => add(r.visitCode, r.visitDate));
  d.deviceOrders.forEach((r) => add(r.visitCode, r.orderedOn));
  d.tbSuspected.forEach((r) => add(r.visitCode, r.visitDate));
  add(d.visitCode, d.screenings[0]?.visitDate ?? d.opdVisits[0]?.visitDate);
  const visits: VisitOption[] = [...dates].map(([visitCode, visitDate]) => ({
    visitCode,
    visitDate,
  }));

  // Tests recorded without a visitCode are still visits: list them (by day) so they are not hidden.
  const day = (iso: string) => iso.slice(0, 10);
  const days = new Set(visits.map((v) => day(v.visitDate)));
  for (const t of d.appTests) {
    if (t.visitCode != null || !t.visitDate || days.has(day(t.visitDate))) continue;
    days.add(day(t.visitDate));
    visits.push({ visitCode: null, visitDate: t.visitDate });
  }
  return visits.sort((a, b) => b.visitDate.localeCompare(a.visitDate));
}

/** Builds the beneficiary page's model from the detail API response. */
export function toCase(
  response: ApiBeneficiaryDetail,
  context: CaseContext = {},
  saved: ApiAssessmentsResponse | ApiAssessmentDraft[] | null = null,
): Case {
  const d = withDefaults(response);
  const p = d.profile;
  const summary = buildSummary(d);
  const diagnostics = buildDiagnostics(d);
  const g = guardian(d);
  const addr = p.currentAddress ?? p.permanentAddress;
  const raw = context.status ?? '';
  const latest = d.screenings[0];
  const { drafts, submitted } = splitAssessments(saved);
  // The beneficiary call carries no case status. Without the case call's, only a
  // submitted assessment can tell that the case is completed.
  const completed =
    raw.startsWith('COMPLETED') ||
    (!raw && submitted.some((a) => a.resultingStatus?.startsWith('COMPLETED')));
  const pendingType: PendingType | undefined = completed
    ? undefined
    : raw.includes('RE_REVIEW')
      ? 're-review'
      : 'initial';
  // Oldest first, so the last entry is the latest visit.
  const assessments = submitted.map(assessmentToRecord);
  const latestDraft = drafts[drafts.length - 1];
  const draft = latestDraft ? assessmentToPayload(latestDraft) : undefined;
  // Every saved assessment, newest first by the API's own `lastSavedAt` (ties by id).
  const versions = [...drafts, ...submitted]
    .sort((a, b) => savedAt(b).localeCompare(savedAt(a)) || b.assessmentID - a.assessmentID)
    .map((a) => ({
      id: String(a.assessmentID),
      draft: a.draft,
      lastSavedAt: savedAt(a),
      specialistName: a.doctorName,
      specialisation: a.specialisation?.trim() || null,
      payload: assessmentToPayload(a),
      record: a.draft ? null : assessmentToRecord(a),
    }));
  const lock = context.inReview ?? null;
  const visits = buildVisits(d);

  return {
    id: String(d.caseID),
    amritId: String(p.beneficiaryID),
    nikshayId: p.nikshayID,
    name: p.fullName,
    age: p.age,
    gender: genderLabel(p.gender),
    pregnant: summary.riskFactors.includes(riskLabel('PREGNANCY')),
    guardianRelation: g.relation,
    guardianName: g.name,
    phone: p.preferredPhone,
    areaType: p.residentialArea,
    village: addr?.village ?? null,
    // Only the case call knows this; better blank than a different date (screening / registration).
    listedOn: context.listedOn ?? '',
    status: completed ? 'completed' : 'pending',
    pendingType,
    hasDraft: !!draft,
    hasNewEvidence: context.hasNewEvidence ?? false,
    tbSymptomStatus:
      (isYes(latest?.symptomatic) ?? summary.tbSymptoms.length > 0)
        ? 'symptomatic'
        : 'asymptomatic',
    cxrStatus: cxrStatusOf(diagnostics.cxr.result),
    naatStatus: naatStatusOf(diagnostics.naat.result),
    cxrAvailable: !!diagnostics.cxr.imageUrl || !!diagnostics.cxr.result,
    advice: [],
    assessmentCount: assessments.length,
    assessmentVersions: versions,
    // Marks on the images: a completed case shows its latest submitted assessment's. An open case
    // starts from the latest submitted assessment's marks (a re-review sees what was marked before),
    // with the open draft's marks replacing them image by image.
    savedMarks: completed
      ? assessmentMarks(submitted.at(-1))
      : { ...assessmentMarks(submitted.at(-1)), ...assessmentMarks(latestDraft) },
    profile: p,
    summary,
    diagnostics,
    assessments,
    visitCode: d.visitCode ?? visits.find((v) => v.visitCode !== null)?.visitCode ?? null,
    visits,
    deviceOrders: d.deviceOrders,
    draft,
    lock,
  };
}
