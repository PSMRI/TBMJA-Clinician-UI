/**
 * Domain model for the Clinical Assessment & Diagnosis module (TBMJA PRD - Clinical Specialist).
 *
 * Principle from the PRD: diagnostic data (CXR, NAAT, culture) and the beneficiary summary are
 * READ-ONLY here. The specialist's input is stored as a separate AssessmentRecord and never
 * overwrites a test result.
 */
export type CaseStatus = 'pending' | 'completed';
export type PendingType = 'initial' | 're-review';
export type Gender = 'Male' | 'Female' | 'Transgender';
export type AreaType =
  'Tribal-NPVTG' | 'Tribal-PVTG' | 'Rural' | 'Urban' | 'Urban Slum' | 'Unknown';

/** Why the beneficiary was auto-listed (PRD "Listing Rules"). */
export type ListingReason = 'cxr-abnormal-naat-negative' | 'cxr-not-possible' | 'child-3-14';

export type Outcome = 'normal' | 'abnormal-tb' | 'abnormal-not-tb' | 'inconclusive';
export type Advice = 'naat' | 'repeat-cxr' | 'refer-specialist' | 'other';

export const OUTCOME_LABELS: Record<Outcome, string> = {
  normal: 'Normal',
  'abnormal-tb': 'Abnormal - Suggestive of TB',
  'abnormal-not-tb': 'Abnormal - Not Suggestive of TB',
  inconclusive: 'Assessment inconclusive / additional information required',
};

export const ADVICE_LABELS: Record<Advice, string> = {
  naat: 'Advice NAAT',
  'repeat-cxr': 'Repeat Chest X-ray',
  'refer-specialist': 'Referred to a specialist or a higher centre for further clinical evaluation',
  other: 'Advice other Investigations',
};

/** Result chips shown on the beneficiary card. */
export type TbSymptomStatus = 'symptomatic' | 'asymptomatic';
export type CxrStatus = 'abnormal' | 'normal' | 'not-done';
export type NaatStatus = 'positive' | 'negative' | 'not-done';

export interface CaseListItem {
  /** Case id (one per beneficiary in this module). */
  id: string;
  amritId: string;
  nikshayId?: string;
  name: string;
  age: number;
  gender: Gender;
  pregnant: boolean;
  guardianRelation: 'HoF' | 'Father' | 'Husband';
  guardianName: string;
  /** 10 digits; the backend default 9999999999 means "not provided". */
  phone: string;
  areaType: AreaType;
  village: string;
  /** When the case entered the module (drives sorting + dashboard time filter). */
  listedOn: string;
  listingReason: ListingReason;
  status: CaseStatus;
  pendingType?: PendingType;
  hasDraft: boolean;
  /** Re-review case where new NAAT/CXR evidence arrived since the last assessment. */
  hasNewEvidence: boolean;
  tbSymptomStatus: TbSymptomStatus;
  cxrStatus: CxrStatus;
  naatStatus: NaatStatus;
  cxrAvailable: boolean;
  /** Latest assigned outcome, if any. */
  outcome?: Outcome;
  advice: Advice[];
  /** Count of submitted (non-draft) assessments. */
  assessmentCount: number;
}

export interface ChiefComplaint {
  complaint: string;
  medication?: string;
  frequency?: string;
  duration?: string;
  remarks?: string;
}

export interface FieldNote {
  text: string;
  author: string;
  role: string;
  date: string;
}

export interface ClinicalSummary {
  weightKg?: number;
  heightCm?: number;
  bmi?: number;
  temperatureF?: number;
  pulse?: number;
  systolic?: number;
  diastolic?: number;
  randomBloodSugar?: number;
  chiefComplaints: ChiefComplaint[];
  /** Only symptoms/history answered "Yes" at screening (PRD). Empty => "Asymptomatic". */
  tbSymptoms: string[];
  /** Only signs recorded as "Present" (PRD). */
  clinicalSigns: string[];
  riskFactors: string[];
  hivStatus: 'Positive' | 'Reactive' | 'Negative' | 'Unknown';
  fieldNotes: FieldNote[];
  tbScreeningDate: string;
}

export interface Diagnostics {
  cxr: {
    /** Absent when CXR was not conducted. */
    result?: string;
    date?: string;
    notConductedReason?: string;
    imageUrl?: string;
    aiReportUrl?: string;
  };
  naat: { result?: string; date?: string; notConductedReason?: string };
  cyTb?: 'Positive' | 'Negative';
  liquidCulture?: 'Growth detected' | 'No Growth detected';
}

/**
 * A region the specialist marked on the CXR (box / oval / arrow) with a comment.
 * `shape` is the viewer library's own annotation object, stored verbatim so it restores exactly.
 */
export interface ImageAnnotation {
  id: string;
  /** Drawing tool that made the shape, e.g. RectangleROI. */
  tool: string;
  comment: string;
  author: string;
  /** ISO timestamp of the last edit. */
  updatedAt: string;
  shape: Record<string, unknown>;
}

export const MAX_ANNOTATION_COMMENT_LENGTH = 300;

export interface AssessmentPayload {
  /** yyyy-mm-dd */
  assessmentDate: string;
  cxrQualityAdequate: boolean | null;
  interpretationOptions: string[];
  interpretationText: string;
  notes: string;
  outcome: Outcome | null;
  advice: Advice[];
  otherInvestigationDetails: string;
  remarks: string;
}

export interface AssessmentRecord extends AssessmentPayload {
  id: string;
  specialistName: string;
  specialistType: string;
  submittedAt: string;
}

export interface Case extends CaseListItem {
  summary: ClinicalSummary;
  diagnostics: Diagnostics;
  /** Submitted visits, oldest first. */
  assessments: AssessmentRecord[];
  draft?: AssessmentPayload;
  /** Marks + comments the specialist saved on the CXR image. */
  annotations?: ImageAnnotation[];
}

export interface RoutingResult {
  status: CaseStatus;
  pendingType?: PendingType;
  movedToConfirmedTb: boolean;
  /** Referral cards the beneficiary is re-listed in. */
  relistedIn: ('naat' | 'digital-cxr')[];
}

export interface SubmitRequest {
  payload: AssessmentPayload;
  draft: boolean;
}

export interface SubmitResult {
  case: Case;
  routing: RoutingResult | null;
}

export const NO_PHONE = '9999999999';
export const QUALITY_INADEQUATE_REMARK =
  'Quality of CXR is inadequate and needs to get CXR done again';
