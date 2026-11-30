import {
  AreaType,
  AssessmentRecord,
  Case,
  Diagnostics,
  Gender,
  ListingReason,
  Outcome,
  Advice,
  ClinicalSummary,
} from '../models/case.model';

/**
 * Sample cases covering every listing rule / queue in the PRD:
 *  - abnormal CXR + negative or not-conducted NAAT        (listingReason cxr-abnormal-naat-negative)
 *  - could not undergo CXR (pregnant / paediatric / other) (cxr-not-possible)
 *  - all children aged 3-14                                (child-3-14)
 * in Pending > Initial, Pending > Re-review (incl. new evidence, draft) and Completed.
 *
 * `real-*.dcm` files come from the open GDCM test-data repo (github.com/malaterre/gdcmdata).
 */
const IMAGES = [
  'dicom/real-chest-cr.dcm',
  'dicom/real-hand-dx.dcm',
  'dicom/real-dx-jpeg2000.dcm',
  'dicom/sample-chest-xray.dcm',
];
const AI_REPORT = 'reports/cxr-ai-report.pdf';

const daysAgo = (n: number, hour = 10) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

interface Seed {
  n: number;
  name: string;
  age: number;
  gender: Gender;
  pregnant?: boolean;
  village: string;
  area: AreaType;
  guardian: string;
  relation?: 'HoF' | 'Father' | 'Husband';
  phone?: string;
  nikshay?: string;
  listedDaysAgo: number;
  reason: ListingReason;
  symptoms: string[];
  /** CXR conducted? */
  cxr: 'abnormal' | 'normal' | 'none';
  cxrReason?: string;
  naat: 'negative' | 'positive' | 'none';
  naatReason?: string;
  risk?: string[];
  hiv?: ClinicalSummary['hivStatus'];
  signs?: string[];
  complaints?: ClinicalSummary['chiefComplaints'];
  notes?: ClinicalSummary['fieldNotes'];
  cyTb?: Diagnostics['cyTb'];
  culture?: Diagnostics['liquidCulture'];
  /** Past submitted assessment(s), oldest first. */
  history?: Partial<AssessmentRecord>[];
  /** Waiting for re-review because new evidence has arrived. */
  newEvidence?: boolean;
  draft?: boolean;
}

const base = (s: Seed): Case => {
  const bmi = s.age >= 15 ? Math.round((52 + (s.n % 5) * 4) / Math.pow(1.62, 2)) : undefined;
  const cxrConducted = s.cxr !== 'none';
  const assessments: AssessmentRecord[] = (s.history ?? []).map((h, i) => ({
    id: `A-${s.n}-${i + 1}`,
    assessmentDate: daysAgo(s.listedDaysAgo - 1 - i).slice(0, 10),
    cxrQualityAdequate: true,
    interpretationOptions: [],
    interpretationText: '',
    notes: '',
    outcome: null,
    advice: [],
    otherInvestigationDetails: '',
    remarks: '',
    specialistName: 'Dr. Priya Sharma',
    specialistType: 'Chest Physician',
    submittedAt: daysAgo(s.listedDaysAgo - 1 - i),
    ...h,
  }));
  const last = assessments[assessments.length - 1];
  const completed =
    !!last &&
    (last.outcome === 'normal' ||
      last.outcome === 'abnormal-tb' ||
      last.outcome === 'abnormal-not-tb' ||
      (last.outcome === 'inconclusive' &&
        last.advice.length === 1 &&
        last.advice[0] === 'refer-specialist'));

  return {
    id: `C-${2000 + s.n}`,
    amritId: `AMR${(4_100_000_000 + s.n * 7919).toString()}`,
    nikshayId: s.nikshay,
    name: s.name,
    age: s.age,
    gender: s.gender,
    pregnant: !!s.pregnant,
    guardianRelation: s.relation ?? 'HoF',
    guardianName: s.guardian,
    phone: s.phone ?? `98${(10_000_000 + s.n * 98_765).toString().padStart(8, '0')}`.slice(0, 10),
    areaType: s.area,
    village: s.village,
    listedOn: daysAgo(s.listedDaysAgo),
    listingReason: s.reason,
    status: completed ? 'completed' : 'pending',
    pendingType: completed ? undefined : assessments.length ? 're-review' : 'initial',
    hasDraft: !!s.draft,
    hasNewEvidence: !!s.newEvidence,
    tbSymptomStatus: s.symptoms.length ? 'symptomatic' : 'asymptomatic',
    cxrStatus: s.cxr === 'none' ? 'not-done' : s.cxr,
    naatStatus: s.naat === 'none' ? 'not-done' : s.naat,
    cxrAvailable: cxrConducted,
    outcome: last?.outcome ?? undefined,
    advice: (last?.advice ?? []) as Advice[],
    assessmentCount: assessments.length,
    draftEditable: false,
    lock: null,
    summary: {
      weightKg: s.age >= 15 ? 52 + (s.n % 5) * 4 : 14 + s.age,
      heightCm: s.age >= 15 ? 162 : 90 + s.age * 6,
      bmi,
      temperatureF: s.symptoms.includes('Fever') ? 100.4 : 98.2,
      pulse: 78 + (s.n % 6) * 3,
      systolic: 118 + (s.n % 4) * 4,
      diastolic: 76 + (s.n % 3) * 2,
      randomBloodSugar: 104 + (s.n % 7) * 9,
      chiefComplaints: s.complaints ?? [],
      tbSymptoms: s.symptoms,
      clinicalSigns: s.signs ?? [],
      riskFactors: s.risk ?? [],
      hivStatus: s.hiv ?? 'Negative',
      fieldNotes: s.notes ?? [],
      tbScreeningDate: daysAgo(s.listedDaysAgo + 3).slice(0, 10),
    },
    diagnostics: {
      cxr: cxrConducted
        ? {
            result: s.cxr === 'abnormal' ? 'Abnormal' : 'Normal',
            date: daysAgo(s.listedDaysAgo + 1).slice(0, 10),
            imageUrl: IMAGES[s.n % IMAGES.length],
            aiReportUrl: AI_REPORT,
          }
        : { notConductedReason: s.cxrReason ?? 'Machine not available' },
      naat:
        s.naat === 'none'
          ? { notConductedReason: s.naatReason ?? 'Sputum sample not produced' }
          : {
              result: s.naat === 'negative' ? 'MTB not detected' : 'MTB detected',
              date: daysAgo(s.listedDaysAgo + 1).slice(0, 10),
            },
      cyTb: s.cyTb,
      liquidCulture: s.culture,
    },
    assessments,
    draft: s.draft
      ? {
          assessmentDate: new Date().toISOString().slice(0, 10),
          cxrQualityAdequate: true,
          interpretationOptions: ['Consolidation'],
          interpretationText: '',
          notes: 'Draft: awaiting NAAT result before concluding.',
          outcome: null,
          advice: [],
          otherInvestigationDetails: '',
          remarks: '',
        }
      : undefined,
  };
};

const hist = (
  outcome: Outcome,
  extra: Partial<AssessmentRecord> = {},
): Partial<AssessmentRecord> => ({
  outcome,
  interpretationOptions: ['Normal study'],
  notes: 'Reviewed CXR and symptom history with the field team.',
  ...extra,
});

const FIELD_NOTE = (text: string) => ({
  text,
  author: 'Sunita Kamble',
  role: 'Staff Nurse',
  date: daysAgo(4).slice(0, 10),
});

export const seedCases = (): Case[] =>
  [
    // ---- Pending > Initial ----
    {
      n: 1,
      name: 'Anita Deshmukh',
      age: 54,
      gender: 'Female',
      village: 'Mulshi',
      area: 'Rural',
      guardian: 'Ramesh Deshmukh',
      relation: 'Husband',
      nikshay: 'NIK-88120',
      listedDaysAgo: 9,
      reason: 'cxr-abnormal-naat-negative',
      symptoms: ['Cough > 2 weeks', 'Weight loss', 'Night sweats'],
      cxr: 'abnormal',
      naat: 'negative',
      risk: ['Smoker (household)', 'Diabetes'],
      signs: ['Pallor'],
      complaints: [
        {
          complaint: 'Persistent cough',
          medication: 'Syp. Benadryl',
          frequency: 'TDS',
          duration: '5 days',
          remarks: 'No relief',
        },
      ],
      notes: [FIELD_NOTE('Patient reluctant for sputum; cough productive in the morning.')],
    },
    {
      n: 2,
      name: 'Ravi Kumar',
      age: 41,
      gender: 'Male',
      village: 'Velhe',
      area: 'Tribal-PVTG',
      guardian: 'Suresh Kumar',
      relation: 'Father',
      listedDaysAgo: 8,
      reason: 'cxr-abnormal-naat-negative',
      symptoms: [],
      cxr: 'abnormal',
      naat: 'none',
      naatReason: 'Sputum sample not produced',
      risk: ['COPD'],
      phone: '9999999999',
    },
    {
      n: 3,
      name: 'Sunita Patil',
      age: 29,
      gender: 'Female',
      pregnant: true,
      village: 'Bhor',
      area: 'Rural',
      guardian: 'Anil Patil',
      relation: 'Husband',
      listedDaysAgo: 7,
      reason: 'cxr-not-possible',
      symptoms: ['Cough > 2 weeks', 'Fever'],
      cxr: 'none',
      cxrReason: 'Not referred: Pregnant',
      naat: 'negative',
      risk: ['TB contact in household'],
    },
    {
      n: 4,
      name: 'Aarav Jadhav',
      age: 6,
      gender: 'Male',
      village: 'Mulshi',
      area: 'Rural',
      guardian: 'Sandeep Jadhav',
      listedDaysAgo: 6,
      reason: 'child-3-14',
      symptoms: ['Fever', 'Weight loss', 'Anyone in family currently suffering from TB'],
      cxr: 'none',
      cxrReason: 'Paediatric age',
      naat: 'none',
      naatReason: 'Unable to expectorate (child)',
      risk: ['TB contact in household'],
    },
    {
      n: 5,
      name: 'Meera Shinde',
      age: 11,
      gender: 'Female',
      village: 'Velhe',
      area: 'Tribal-NPVTG',
      guardian: 'Dattatray Shinde',
      relation: 'Father',
      listedDaysAgo: 5,
      reason: 'child-3-14',
      symptoms: [],
      cxr: 'normal',
      naat: 'negative',
    },
    {
      n: 6,
      name: 'Gopal Rao',
      age: 67,
      gender: 'Male',
      village: 'Bhor',
      area: 'Urban Slum',
      guardian: 'Krishna Rao',
      listedDaysAgo: 4,
      reason: 'cxr-not-possible',
      symptoms: ['Cough > 2 weeks', 'History of TB', 'Haemoptysis'],
      cxr: 'none',
      cxrReason: 'Machine not available',
      naat: 'none',
      naatReason: 'Cartridge stock-out',
      risk: ['Smoker', 'HIV'],
      hiv: 'Positive',
      signs: ['Clubbing', 'Lymphadenopathy'],
    },
    // ---- Pending > Initial with a saved draft ----
    {
      n: 7,
      name: 'Lakshmi Narayan',
      age: 72,
      gender: 'Female',
      village: 'Mulshi',
      area: 'Rural',
      guardian: 'Gopinath Narayan',
      listedDaysAgo: 10,
      reason: 'cxr-abnormal-naat-negative',
      symptoms: ['Cough > 2 weeks'],
      cxr: 'abnormal',
      naat: 'negative',
      draft: true,
    },
    // ---- Pending > Re-review (inconclusive earlier; new evidence arrived) ----
    {
      n: 8,
      name: 'Suresh Yadav',
      age: 58,
      gender: 'Male',
      village: 'Bhor',
      area: 'Urban',
      guardian: 'Mohan Yadav',
      listedDaysAgo: 14,
      reason: 'cxr-abnormal-naat-negative',
      symptoms: ['Cough > 2 weeks', 'Weight loss'],
      cxr: 'abnormal',
      naat: 'negative',
      culture: 'Growth detected',
      cyTb: 'Positive',
      newEvidence: true,
      history: [
        hist('inconclusive', {
          interpretationOptions: ['Nodular opacity'],
          advice: ['naat', 'other'],
          otherInvestigationDetails: 'Liquid culture and Cy-TB',
        }),
      ],
    },
    // ---- Pending > Re-review (CXR quality inadequate) ----
    {
      n: 9,
      name: 'Farida Shaikh',
      age: 33,
      gender: 'Female',
      village: 'Velhe',
      area: 'Rural',
      guardian: 'Imran Shaikh',
      relation: 'Husband',
      listedDaysAgo: 12,
      reason: 'cxr-abnormal-naat-negative',
      symptoms: ['Fever'],
      cxr: 'abnormal',
      naat: 'negative',
      history: [
        {
          cxrQualityAdequate: false,
          outcome: null,
          remarks: 'Quality of CXR is inadequate and needs to get CXR done again',
          notes: '',
        },
      ],
    },
    // ---- Completed ----
    {
      n: 10,
      name: 'Mohammed Iqbal',
      age: 37,
      gender: 'Male',
      village: 'Mulshi',
      area: 'Urban',
      guardian: 'Yusuf Iqbal',
      relation: 'Father',
      listedDaysAgo: 20,
      reason: 'cxr-abnormal-naat-negative',
      symptoms: ['Cough > 2 weeks'],
      cxr: 'abnormal',
      naat: 'negative',
      history: [
        hist('abnormal-not-tb', {
          interpretationOptions: ['Fibrotic / scar changes'],
          notes: 'Old scarring, no activity; clinically not TB.',
        }),
      ],
    },
    {
      n: 11,
      name: 'Arjun Mehta',
      age: 13,
      gender: 'Male',
      village: 'Bhor',
      area: 'Rural',
      guardian: 'Vikas Mehta',
      relation: 'Father',
      listedDaysAgo: 18,
      reason: 'child-3-14',
      symptoms: [],
      cxr: 'normal',
      naat: 'negative',
      history: [hist('normal')],
    },
    {
      n: 12,
      name: 'Kavita Joshi',
      age: 48,
      gender: 'Female',
      village: 'Velhe',
      area: 'Tribal-PVTG',
      guardian: 'Prakash Joshi',
      relation: 'Husband',
      nikshay: 'NIK-77410',
      listedDaysAgo: 16,
      reason: 'cxr-abnormal-naat-negative',
      symptoms: ['Cough > 2 weeks', 'Night sweats', 'Weight loss'],
      cxr: 'abnormal',
      naat: 'negative',
      risk: ['Diabetes'],
      history: [
        hist('abnormal-tb', {
          interpretationOptions: ['Cavitation', 'Consolidation'],
          notes: 'Upper-zone cavitation with constitutional symptoms; start treatment pathway.',
        }),
      ],
    },
    {
      n: 13,
      name: 'Deepak Chavan',
      age: 52,
      gender: 'Male',
      village: 'Mulshi',
      area: 'Rural',
      guardian: 'Baban Chavan',
      listedDaysAgo: 22,
      reason: 'cxr-abnormal-naat-negative',
      symptoms: ['Cough > 2 weeks'],
      cxr: 'abnormal',
      naat: 'none',
      history: [
        hist('inconclusive', {
          interpretationOptions: ['Hilar lymphadenopathy'],
          advice: ['refer-specialist'],
          notes: 'Needs higher-centre evaluation (bronchoscopy).',
        }),
      ],
    },
    {
      n: 14,
      name: 'Meena Kulkarni',
      age: 8,
      gender: 'Female',
      village: 'Bhor',
      area: 'Urban Slum',
      guardian: 'Sachin Kulkarni',
      relation: 'Father',
      listedDaysAgo: 25,
      reason: 'child-3-14',
      symptoms: ['Fever'],
      cxr: 'none',
      cxrReason: 'Paediatric age',
      naat: 'none',
      history: [
        hist('abnormal-not-tb', {
          notes: 'Clinical picture consistent with viral illness; review if fever persists.',
          interpretationOptions: [],
        }),
      ],
    },
    {
      n: 15,
      name: 'Rahul Pawar',
      age: 63,
      gender: 'Male',
      village: 'Velhe',
      area: 'Rural',
      guardian: 'Dinkar Pawar',
      listedDaysAgo: 3,
      reason: 'cxr-abnormal-naat-negative',
      symptoms: ['Cough > 2 weeks', 'Haemoptysis'],
      cxr: 'abnormal',
      naat: 'negative',
      risk: ['Smoker', 'COPD'],
    },
    {
      n: 16,
      name: 'Priyanka More',
      age: 5,
      gender: 'Female',
      village: 'Mulshi',
      area: 'Rural',
      guardian: 'Nilesh More',
      relation: 'Father',
      listedDaysAgo: 2,
      reason: 'child-3-14',
      symptoms: ['Cough > 2 weeks'],
      cxr: 'none',
      cxrReason: 'Paediatric age',
      naat: 'none',
    },
    {
      n: 17,
      name: 'Tara Gaikwad',
      age: 24,
      gender: 'Female',
      pregnant: true,
      village: 'Bhor',
      area: 'Urban',
      guardian: 'Rohit Gaikwad',
      relation: 'Husband',
      listedDaysAgo: 1,
      reason: 'cxr-not-possible',
      symptoms: ['Fever', 'Night sweats'],
      cxr: 'none',
      cxrReason: 'Not referred: Pregnant',
      naat: 'none',
    },
    {
      n: 18,
      name: 'Vijay Salunke',
      age: 45,
      gender: 'Transgender',
      village: 'Velhe',
      area: 'Unknown',
      guardian: 'Self',
      listedDaysAgo: 1,
      reason: 'cxr-abnormal-naat-negative',
      symptoms: [],
      cxr: 'abnormal',
      naat: 'negative',
    },
  ].map((s) => base(s as Seed));

/** Placeholder CDSS knowledge base (the PRD says the real one must come from the clinical domain team). */
export const SEED_KB: Record<string, string[]> = {
  'cxr-interpretation': [
    'Normal study',
    'Consolidation',
    'Cavitation',
    'Nodular opacity',
    'Miliary pattern',
    'Pleural effusion',
    'Hilar lymphadenopathy',
    'Fibrotic / scar changes',
    'Pneumothorax',
    'Cardiomegaly',
  ],
  'assessment-terms': [
    'Findings are consistent with active pulmonary tuberculosis',
    'Findings are not suggestive of tuberculosis',
    'Old healed tuberculosis',
    'Likely bacterial pneumonia, review after antibiotics',
    'Likely viral lower respiratory tract infection',
    'Advised sputum NAAT repeat',
    'Advised repeat chest X-ray after treatment',
    'Needs evaluation at a higher centre',
    'Symptoms and CXR are discordant, further tests required',
  ],
};
