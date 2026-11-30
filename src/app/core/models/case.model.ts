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

/** GET clinicalAssessment/counts - numbers behind the Home card. */
export interface CaseCounts {
  total: number;
  pending: number;
  pendingInitial: number;
  pendingReReview: number;
  /** Re-review cases that have new evidence waiting. */
  reReviewWithNewEvidence: number;
  inReview: number;
  completed: number;
}

// ---- Clinical Assessment API: POST clinicalAssessment/list --------------------------------

export type ApiCaseTab = 'PENDING' | 'COMPLETED';
export type ApiCaseType = 'INITIAL' | 'RE_REVIEW';
export type ApiCaseSort = 'DATE_LISTED_OLDEST' | 'DATE_LISTED_NEWEST' | 'NAME_AZ';

/** Request body of the list endpoint (page is 0-based, size 1-100, search max 100 chars). */
export interface CaseListRequest {
  tab: ApiCaseTab;
  /** Only meaningful for the PENDING tab. */
  type?: ApiCaseType | null;
  sort?: ApiCaseSort | null;
  vanID?: number | null;
  search?: string | null;
  page?: number;
  size?: number;
}

/** One entry of `data.cases`. */
export interface ApiCase {
  caseID: number;
  /** e.g. PENDING_INITIAL */
  status: string;
  /** ISO local date-time. */
  dateListed: string;
  daysWaiting: number;
  camp: { vanID: number; vanName: string } | null;
  /** e.g. ABNORMAL_CXR, NO_CXR_HIGH_RISK, CHILD */
  reasons: string[];
  newEvidence: boolean;
  openRetests: unknown[];
  inReview: {
    inReview: boolean;
    byDoctor: string | null;
    mine: boolean;
    lockedUntil: string | null;
  };
  beneficiary: {
    benRegID: number;
    beneficiaryID: number;
    nikshayID: string | null;
    fullName: string;
    age: number | null;
    gender: string | null;
    relativeName: string | null;
    relation: string | null;
    phone: string | null;
    village: string | null;
    areaType: string | null;
  };
  indicators: {
    /** SYMPTOMATIC | ASYMPTOMATIC */
    symptoms: string;
    /** ABNORMAL | NORMAL | NOT_DONE | PENDING */
    xray: string;
    /** POSITIVE | NEGATIVE | NOT_DONE | PENDING */
    naat: string;
  };
}

export interface CaseListPage {
  cases: ApiCase[];
  /** 0-based */
  page: number;
  size: number;
  /** Matches across ALL pages for the requested tab / type / search. */
  total: number;
}

/** What the beneficiary card needs, derived from an {@link ApiCase}. */
export interface CaseCardItem {
  /** caseID as a string (it is a route segment). */
  id: string;
  name: string;
  age: number | null;
  gender: string;
  amritId: string;
  nikshayId: string | null;
  guardianRelation: string | null;
  guardianName: string | null;
  phone: string | null;
  village: string | null;
  areaType: string | null;
  camp: string | null;
  listedOn: string;
  daysWaiting: number;
  /** Raw API status (PENDING_INITIAL | PENDING_RE_REVIEW | COMPLETED ...), handed to the detail page. */
  status: string;
  /** Human labels of why the beneficiary was listed. */
  reasons: string[];
  hasNewEvidence: boolean;
  inReview: { byDoctor: string | null; mine: boolean; lockedUntil: string | null } | null;
  /** Raw indicator values from the API, mapped to chips by the card. */
  symptoms: string;
  xray: string;
  naat: string;
  /** A CXR image exists (done or pending a read) - drives the CXR Assessment section. */
  cxrAvailable: boolean;
}

// ---- Clinical Assessment API: GET clinicalAssessment/case/{caseID}/beneficiary ------------

export interface ApiAddress {
  addressLine1: string | null;
  addressLine2: string | null;
  addressLine3: string | null;
  village: string | null;
  subDistrict: string | null;
  district: string | null;
  state: string | null;
  pinCode: string | null;
}

export interface ApiProfile {
  benRegID: number;
  beneficiaryID: number;
  nikshayID: string | null;
  title: string | null;
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
  fullName: string;
  gender: string | null;
  /** yyyy-mm-dd */
  dateOfBirth: string | null;
  age: number | null;
  maritalStatus: string | null;
  fatherName: string | null;
  motherName: string | null;
  spouseName: string | null;
  headOfFamilyRelation: string | null;
  education: string | null;
  occupation: string | null;
  religion: string | null;
  community: string | null;
  residentialArea: string | null;
  preferredPhone: string | null;
  otherPhones: string[];
  email: string | null;
  currentAddress: ApiAddress | null;
  permanentAddress: ApiAddress | null;
  registeredOn: string | null;
}

/** One TB screening visit. Flags are true / false / null (not asked). */
export interface ApiScreening {
  screeningID: number;
  visitDate: string;
  vanID: number | null;
  visitCode: number | null;
  symptomatic: boolean | null;
  coughMoreThan2Weeks: boolean | null;
  feverMoreThan2Weeks: boolean | null;
  bloodInSputum: boolean | null;
  weightLoss: boolean | null;
  nightSweats: boolean | null;
  riseOfFever: boolean | null;
  lossOfAppetite: boolean | null;
  chestPain: boolean | null;
  shortnessOfBreath: boolean | null;
  fatigue: boolean | null;
  failureToGainWeight: boolean | null;
  decreasedActivityOrPlayfulness: boolean | null;
  otherSymptoms: string | null;
  historyOfTb: boolean | null;
  tbInLastFiveYears: boolean | null;
  takingAntiTbDrugs: boolean | null;
  familyMemberWithTb: boolean | null;
  contactWithTbPatient: boolean | null;
  tobaccoUser: boolean | null;
  diabetic: boolean | null;
  /** A JSON-encoded string array, e.g. "[\"PREGNANCY\",\"COPD\"]". */
  keyPopulationRiskFactors: string | null;
  /** POSITIVE | NEGATIVE | REACTIVE ... */
  hivStatus: string | null;
}

/** One CXR / sputum / NAAT test record from the app. */
export interface ApiAppTest {
  testID: number;
  visitDate: string;
  referredForChestXray: boolean | null;
  chestXrayDenialReason: string | null;
  chestXrayDenialReasonOther: string | null;
  chestXrayConducted: boolean | null;
  chestXrayNotConductedReason: string | null;
  chestXrayNotConductedReasonOther: string | null;
  chestXrayResult: string | null;
  xrayState: string | null;
  naatConducted: boolean | null;
  naatNotConductedReason: string | null;
  naatNotConductedReasonOther: string | null;
  naatResult: string | null;
  /** e.g. PENDING | NEGATIVE | POSITIVE */
  naatState: string | null;
  liquidCultureResult: string | null;
  recordedOn: string | null;
}

export interface ApiDeviceOrder {
  orderID: number;
  /** e.g. MTB (Truenat) */
  orderType: string;
  status: string;
  orderedOn: string;
  results: {
    resultType: string;
    resultSummary: string | null;
    xrayState: string | null;
    naatState: string | null;
    receivedOn: string | null;
  }[];
  documents: {
    documentID: number;
    documentType: string;
    assetType: string;
    contentType: string;
    fileName: string;
    available: boolean;
  }[];
}

export interface ApiTbSuspected {
  suspectedID: number;
  visitDate: string;
  visitLabel: string | null;
  sputumTestResult: string | null;
  chestXrayResult: string | null;
  liquidCultureResult: string | null;
  tbConfirmed: boolean | null;
}

// ---- Clinical Assessment API: GET clinicalAssessment/case/{caseID}/assessments ------------

/**
 * A saved assessment, draft or submitted (field names from the backend's draft sample).
 * Advice is stored as four booleans here, while the draft / submit REQUEST sends an `advice[]` list.
 */
export interface ApiAssessmentDraft {
  assessmentID: number;
  /** null while it is a draft */
  visitNo: number | null;
  draft: boolean;
  /** yyyy-mm-dd */
  assessmentDate: string;
  doctorUserID: number;
  doctorName: string;
  /** e.g. MEDICAL_OFFICER */
  specialistType: string;
  cxrAvailable: boolean;
  cxrQualityAdequate: boolean | null;
  cxrInterpretation: string | null;
  clinicalNotes: string | null;
  /** NORMAL | SUGGESTIVE_OF_TB | NOT_SUGGESTIVE_OF_TB | INCONCLUSIVE */
  outcome: string | null;
  adviceNaat: boolean;
  adviceRepeatCxr: boolean;
  adviceReferHigherCentre: boolean;
  adviceOtherInvestigations: boolean;
  otherInvestigationDetails: string | null;
  remarks: string | null;
  resultingStatus: string | null;
  submittedAt: string | null;
  lastSavedAt: string | null;
}

/**
 * `data` of the assessments call. The exact shape of this endpoint was not documented, so it is
 * read tolerantly: `draft` (object | null), `draftEditable` (boolean) and, if present, a list of
 * past assessments under `assessments`.
 */
export interface ApiAssessmentsResponse {
  draft?: ApiAssessmentDraft | null;
  /** true only for the doctor who holds the review lock on this case (backend rule). */
  draftEditable?: boolean;
  assessments?: ApiAssessmentDraft[];
}

/** Who holds the review lock on a case (from the list card's `inReview`). */
export interface CaseLock {
  byDoctor: string | null;
  mine: boolean;
  lockedUntil: string | null;
}

/**
 * ASSUMPTION - not in the real response yet. The viewer needs an image address, and the detail
 * page needs status / drafts / past assessments / saved annotations; until the backend provides
 * them (separate endpoints or extra fields) the in-browser mock fills this block and the real
 * API simply omits it, so the page falls back to safe defaults.
 */
export interface ApiCaseExtras {
  status?: CaseStatus;
  pendingType?: PendingType;
  hasNewEvidence?: boolean;
  cxr?: { imageUrl?: string; aiReportUrl?: string };
  /** Replaces the diagnostics derived from the tests (the mock's own wording). */
  diagnostics?: Diagnostics;
  annotations?: ImageAnnotation[];
  summary?: Partial<ClinicalSummary>;
}

/** anthropometry[0]: body measurements. */
export interface ApiAnthropometry {
  weightKg: number | null;
  heightCm: number | null;
  bmi: number | null;
}

/** vitals[0]: recorded at the OPD. Temperature is a bare value (the Normal / Fever label is derived by the UI). */
export interface ApiVital {
  temperature: number | null;
  pulseRate: number | null;
  systolicBp: number | null;
  diastolicBp: number | null;
  bloodGlucoseRandom: number | null;
}

/** generalExaminations[0]: examination findings. Signs are text such as "Present" / "Absent". */
export interface ApiGeneralExamination {
  pulseRate: number | null;
  systolicBp: number | null;
  diastolicBp: number | null;
  randomBloodSugar: number | null;
  pallor: string | null;
  icterus: string | null;
  cyanosis: string | null;
  clubbing: string | null;
  lymphadenopathy: string | null;
  oedema: string | null;
  hivStatus: string | null;
  /** One comma-separated text (unlike the screening's JSON list). */
  keyPopulationRiskFactors: string | null;
}

/** One OPD visit: complaints, drugs and prescriptions are separate lists (not paired with each other). */
export interface ApiOpdVisit {
  chiefComplaints: { complaint: string | null; duration: string | null }[];
  drugs: { drug: string | null; frequency: string | null; duration: string | null }[];
  prescriptions: { remarks: string | null }[];
}

/** Older OPD records: one row per note. */
export interface ApiOpdNote {
  chiefComplaint: string | null;
  medication: string | null;
  frequency: string | null;
  duration: string | null;
  notes: string | null;
}

export interface ApiBeneficiaryDetail {
  caseID: number;
  profile: ApiProfile;
  screenings: ApiScreening[];
  generalExaminations: ApiGeneralExamination[];
  vitals: ApiVital[];
  anthropometry: ApiAnthropometry[];
  opdVisits: ApiOpdVisit[];
  opdNotes: ApiOpdNote[];
  appTests: ApiAppTest[];
  deviceOrders: ApiDeviceOrder[];
  tbSuspected: ApiTbSuspected[];
  tbConfirmed: unknown[];
  extras?: ApiCaseExtras;
}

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
  hivStatus: string;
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
  cyTb?: string;
  liquidCulture?: string;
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

/**
 * Everything the beneficiary page shows. Built from the detail API (see beneficiary-detail.mapper.ts),
 * so unlike {@link CaseListItem} the identity fields may be missing (e.g. no age recorded).
 */
export interface Case extends Omit<
  CaseListItem,
  | 'age'
  | 'gender'
  | 'guardianRelation'
  | 'guardianName'
  | 'areaType'
  | 'listingReason'
  | 'phone'
  | 'village'
  | 'nikshayId'
> {
  age: number | null;
  gender: string;
  guardianRelation: string | null;
  guardianName: string | null;
  areaType: string | null;
  listingReason?: ListingReason;
  phone: string | null;
  village: string | null;
  nikshayId?: string | null;
  /** Registration details (DOB, address, occupation ...). */
  profile?: ApiProfile;
  /** May the logged-in doctor edit the assessment now? (they hold the review lock, case not completed) */
  draftEditable: boolean;
  /** Who has the case in review, if anyone. */
  lock: CaseLock | null;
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
