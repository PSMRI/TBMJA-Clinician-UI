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
import { Case } from '../core/models/case.model';

/**
 * A complete beneficiary-page `Case` for unit tests. It is built fresh per test and only ever used
 * by specs - the app has no mock backend and serves no sample data.
 */
export function buildCase(over: Partial<Case> = {}): Case {
  return {
    id: '1',
    amritId: '100000001',
    nikshayId: null,
    name: 'TEST BENEFICIARY',
    age: 40,
    gender: 'Female',
    pregnant: false,
    guardianRelation: 'Husband',
    guardianName: 'TEST GUARDIAN',
    phone: '9000000000',
    areaType: null,
    village: 'Test Village',
    listedOn: '2026-11-17T10:00:00',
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
    summary: {
      chiefComplaints: [],
      tbSymptoms: ['Cough > 2 weeks'],
      clinicalSigns: [],
      riskFactors: [],
      hivStatus: 'Negative',
      fieldNotes: [],
      tbScreeningDate: '2026-11-10T00:00:00',
    },
    diagnostics: {
      cxr: { result: 'Abnormal', date: '2026-11-12T10:00:00' },
      naat: { result: 'Negative', date: '2026-11-13T10:00:00' },
    },
    assessments: [],
    assessmentVersions: [],
    savedMarks: {},
    visitCode: null,
    visits: [],
    deviceOrders: [],
    lock: null,
    ...over,
  };
}

/** Has a chest X-ray on file. */
export const caseWithCxr = (): Case => buildCase();

/** No chest X-ray (e.g. pregnant): the CXR-specific fields do not apply. */
export const caseWithoutCxr = (): Case =>
  buildCase({
    id: '3',
    pregnant: true,
    cxrAvailable: false,
    cxrStatus: 'not-done',
    diagnostics: { cxr: { notConductedReason: 'Pregnancy' }, naat: {} },
  });
