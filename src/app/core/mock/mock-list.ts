import {
  ApiAssessmentDraft,
  ApiAssessmentsResponse,
  ApiBeneficiaryDetail,
  ApiCase,
  ApiScreening,
  Case,
  CaseListPage,
  AssessmentPayload,
  CaseListRequest,
} from '../models/case.model';
import { OUTCOME_TO_API } from '../../features/clinical-assessment/assessment-api.mapper';
import { SYMPTOM_FLAGS } from '../../features/clinical-assessment/beneficiary-detail.mapper';

const DAY = 864e5;
const upper = (v: string) => v.toUpperCase().replace(/-/g, '_');

/** Turns a seed case into the shape the real clinicalAssessment/list endpoint returns. */
export interface MockLock {
  byDoctor: string;
  lockedUntil: string;
}

export function toApiCase(c: Case, now = Date.now(), lock?: MockLock): ApiCase {
  const reasons =
    c.listingReason === 'cxr-abnormal-naat-negative'
      ? ['ABNORMAL_CXR']
      : c.listingReason === 'cxr-not-possible'
        ? ['NO_CXR_HIGH_RISK']
        : ['CHILD'];
  return {
    caseID: Number(c.id.replace(/\D/g, '')),
    status:
      c.status === 'completed'
        ? 'COMPLETED'
        : c.pendingType === 're-review'
          ? 'PENDING_RE_REVIEW'
          : 'PENDING_INITIAL',
    dateListed: c.listedOn,
    daysWaiting: Math.max(0, Math.floor((now - new Date(c.listedOn).getTime()) / DAY)),
    camp: { vanID: 409, vanName: 'Stop TB Camp 409' },
    reasons,
    newEvidence: c.hasNewEvidence,
    openRetests: [],
    inReview: lock
      ? { inReview: true, byDoctor: lock.byDoctor, mine: true, lockedUntil: lock.lockedUntil }
      : { inReview: false, byDoctor: null, mine: false, lockedUntil: null },
    beneficiary: {
      benRegID: Number(c.id.replace(/\D/g, '')),
      beneficiaryID: Number(c.amritId.replace(/\D/g, '')),
      nikshayID: c.nikshayId ?? null,
      fullName: c.name.toUpperCase(),
      age: c.age,
      gender: c.gender.toUpperCase(),
      relativeName: c.guardianName,
      relation: c.guardianRelation,
      phone: c.phone,
      village: c.village,
      areaType: c.areaType,
    },
    indicators: {
      symptoms: upper(c.tbSymptomStatus),
      xray: upper(c.cxrStatus),
      naat: upper(c.naatStatus),
    },
  };
}

/** Server-side filter / sort / search / paging, like the real endpoint. */
export function queryCases(
  all: Case[],
  req: CaseListRequest,
  locks: Record<string, MockLock> = {},
): CaseListPage {
  const search = (req.search ?? '').trim().toLowerCase();
  let rows = all.filter((c) =>
    req.tab === 'COMPLETED'
      ? c.status === 'completed'
      : c.status === 'pending' && (req.type === 'RE_REVIEW') === (c.pendingType === 're-review'),
  );
  if (search) rows = rows.filter((c) => c.name.toLowerCase().includes(search));

  const sort = req.sort ?? (req.tab === 'COMPLETED' ? 'DATE_LISTED_NEWEST' : 'DATE_LISTED_OLDEST');
  rows = [...rows].sort((a, b) =>
    sort === 'NAME_AZ'
      ? a.name.localeCompare(b.name)
      : sort === 'DATE_LISTED_NEWEST'
        ? b.listedOn.localeCompare(a.listedOn)
        : a.listedOn.localeCompare(b.listedOn),
  );

  const size = req.size ?? 20;
  const page = req.page ?? 0;
  return {
    cases: rows
      .slice(page * size, page * size + size)
      .map((c) => toApiCase(c, Date.now(), locks[c.id])),
    page,
    size,
    total: rows.length,
  };
}

/**
 * Seed case -> the beneficiary-detail response shape. Things the real endpoint does not carry yet
 * (status, drafts, past assessments, X-ray image, vitals ...) go in `extras`, which the real API omits.
 */
export function toApiBeneficiary(c: Case): ApiBeneficiaryDetail {
  const [first, ...rest] = c.name.split(' ');
  const yearOfBirth = new Date().getFullYear() - (c.age ?? 0);
  const flags: Partial<Record<keyof ApiScreening, boolean>> = {};
  for (const [key, label] of SYMPTOM_FLAGS) flags[key] = c.summary.tbSymptoms.includes(label);
  const riskCodes = c.summary.riskFactors.map((r) => r.toUpperCase().replace(/[^A-Z0-9]+/g, '_'));
  const address = {
    addressLine1: c.village,
    addressLine2: null,
    addressLine3: null,
    village: c.village,
    subDistrict: 'Mulshi',
    district: 'Pune',
    state: 'Maharashtra',
    pinCode: '411001',
  };
  const { cxr, naat } = c.diagnostics;
  const sign = <K extends string>(key: K, label: string) =>
    ({ [key]: c.summary.clinicalSigns.includes(label) ? 'Present' : 'Absent' }) as Record<
      K,
      string
    >;
  const upper = (v?: string) => (v ? v.toUpperCase().replace(/\s+/g, '_') : null);
  const iso = (d?: string) => d ?? c.listedOn;

  return {
    caseID: Number(c.id.replace(/\D/g, '')),
    profile: {
      benRegID: Number(c.id.replace(/\D/g, '')),
      beneficiaryID: Number(c.amritId.replace(/\D/g, '')),
      nikshayID: c.nikshayId ?? null,
      title: null,
      firstName: first,
      middleName: null,
      lastName: rest.join(' ') || null,
      fullName: c.name.toUpperCase(),
      gender: c.gender.toUpperCase(),
      dateOfBirth: `${yearOfBirth}-01-01`,
      age: c.age,
      maritalStatus: 'Married',
      fatherName: c.guardianRelation === 'Father' ? c.guardianName : null,
      motherName: null,
      spouseName: c.guardianRelation === 'Husband' ? c.guardianName : null,
      headOfFamilyRelation: c.guardianRelation === 'HoF' ? 'Self' : null,
      education: null,
      occupation: 'Farmer',
      religion: null,
      community: null,
      residentialArea: c.areaType,
      preferredPhone: c.phone,
      otherPhones: [],
      email: null,
      currentAddress: address,
      permanentAddress: address,
      registeredOn: c.listedOn,
    },
    screenings: [
      {
        screeningID: 1,
        visitDate: c.summary.tbScreeningDate,
        vanID: 409,
        visitCode: 1,
        symptomatic: c.summary.tbSymptoms.length > 0,
        otherSymptoms: null,
        tobaccoUser: null,
        diabetic: null,
        keyPopulationRiskFactors: JSON.stringify(riskCodes),
        hivStatus: c.summary.hivStatus.toUpperCase(),
        ...flags,
      } as ApiScreening,
    ],
    // Same shapes as the real response: vitals / anthropometry / examinations / OPD notes.
    anthropometry: [
      {
        weightKg: c.summary.weightKg ?? null,
        heightCm: c.summary.heightCm ?? null,
        bmi: c.summary.bmi ?? null,
      },
    ],
    vitals: [
      {
        temperature: c.summary.temperatureF ?? null,
        pulseRate: null,
        systolicBp: null,
        diastolicBp: null,
        bloodGlucoseRandom: null,
      },
    ],
    generalExaminations: [
      {
        pulseRate: c.summary.pulse ?? null,
        systolicBp: c.summary.systolic ?? null,
        diastolicBp: c.summary.diastolic ?? null,
        randomBloodSugar: c.summary.randomBloodSugar ?? null,
        ...sign('pallor', 'Pallor'),
        ...sign('icterus', 'Icterus'),
        ...sign('cyanosis', 'Cyanosis'),
        ...sign('clubbing', 'Clubbing'),
        ...sign('lymphadenopathy', 'Lymphadenopathy'),
        ...sign('oedema', 'Oedema'),
        hivStatus: c.summary.hivStatus.toUpperCase(),
        keyPopulationRiskFactors: c.summary.riskFactors.join(', '),
      },
    ],
    opdVisits: [],
    opdNotes: c.summary.chiefComplaints.map((cc) => ({
      chiefComplaint: cc.complaint,
      medication: cc.medication ?? null,
      frequency: cc.frequency ?? null,
      duration: cc.duration ?? null,
      notes: cc.remarks ?? null,
    })),
    appTests: [
      {
        testID: 1,
        visitDate: iso(cxr.date),
        referredForChestXray: true,
        chestXrayDenialReason: null,
        chestXrayDenialReasonOther: null,
        chestXrayConducted: !!cxr.result,
        chestXrayNotConductedReason: cxr.notConductedReason ?? null,
        chestXrayNotConductedReasonOther: null,
        chestXrayResult: upper(cxr.result),
        xrayState: null,
        naatConducted: !!naat.result,
        naatNotConductedReason: naat.notConductedReason ?? null,
        naatNotConductedReasonOther: null,
        naatResult: upper(naat.result),
        naatState: upper(naat.result),
        liquidCultureResult: upper(c.diagnostics.liquidCulture),
        recordedOn: iso(naat.date),
      },
    ],
    deviceOrders: [],
    tbSuspected: [],
    tbConfirmed: [],
    extras: {
      status: c.status,
      pendingType: c.pendingType,
      hasNewEvidence: c.hasNewEvidence,
      diagnostics: c.diagnostics,
      annotations: c.annotations,
      // Seed wording for things the documented fields cannot carry as-is.
      summary: {
        tbSymptoms: c.summary.tbSymptoms,
        riskFactors: c.summary.riskFactors,
        hivStatus: c.summary.hivStatus,
        fieldNotes: c.summary.fieldNotes,
      },
    },
  };
}

/** A form payload / submitted record -> the API's saved-assessment shape (advice as four booleans). */
function toApiAssessment(
  p: AssessmentPayload,
  c: Case,
  extra: {
    id: number;
    draft: boolean;
    visitNo: number | null;
    submittedAt: string | null;
    doctor?: string;
  },
): ApiAssessmentDraft {
  return {
    assessmentID: extra.id,
    visitNo: extra.visitNo,
    draft: extra.draft,
    assessmentDate: p.assessmentDate,
    doctorUserID: 7,
    doctorName: extra.doctor ?? 'Dr. Priya Sharma',
    specialistType: 'CHEST_PHYSICIAN',
    cxrAvailable: c.cxrAvailable,
    cxrQualityAdequate: p.cxrQualityAdequate,
    cxrInterpretation:
      [...p.interpretationOptions, p.interpretationText].filter(Boolean).join('. ') || null,
    clinicalNotes: p.notes || null,
    outcome: p.outcome ? OUTCOME_TO_API[p.outcome] : null,
    adviceNaat: p.advice.includes('naat'),
    adviceRepeatCxr: p.advice.includes('repeat-cxr'),
    adviceReferHigherCentre: p.advice.includes('refer-specialist'),
    adviceOtherInvestigations: p.advice.includes('other'),
    otherInvestigationDetails: p.otherInvestigationDetails || null,
    remarks: p.remarks || null,
    resultingStatus: null,
    submittedAt: extra.submittedAt,
    lastSavedAt: new Date().toISOString(),
  };
}

/** GET clinicalAssessment/case/{id}/assessments: the draft, past visits and whether I may edit. */
export function toApiAssessments(c: Case, lock?: MockLock): ApiAssessmentsResponse {
  const n = Number(c.id.replace(/\D/g, ''));
  return {
    draft: c.draft
      ? toApiAssessment(c.draft, c, { id: n * 10, draft: true, visitNo: null, submittedAt: null })
      : null,
    // The backend rule: only the doctor holding the review lock may edit, and never a completed case.
    draftEditable: !!lock && c.status === 'pending',
    assessments: c.assessments.map((a, i) =>
      toApiAssessment(a, c, {
        id: n * 10 + i + 1,
        draft: false,
        visitNo: i + 1,
        submittedAt: a.submittedAt,
        doctor: a.specialistName,
      }),
    ),
  };
}
