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
import { ApiCase } from '../../core/models/case.model';
import { reasonLabel, toCardItem } from './case-api.mapper';

// Synthetic clinicalAssessment/list entry: real shape, made-up values.
const real: ApiCase = {
  caseID: 1,
  status: 'PENDING_INITIAL',
  dateListed: '2026-11-26T17:19:41',
  daysWaiting: 1,
  camp: { vanID: 409, vanName: 'Stop TB Camp 409' },
  reasons: ['ABNORMAL_CXR'],
  newEvidence: false,
  openRetests: [],
  inReview: { inReview: false, byDoctor: null, mine: false, lockedUntil: null },
  beneficiary: {
    benRegID: 35130,
    beneficiaryID: 100000000002,
    nikshayID: null,
    fullName: 'TEST PATIENT TWO',
    age: null,
    gender: 'FEMALE',
    relativeName: null,
    relation: null,
    phone: '9000000002',
    village: 'Test Village',
    areaType: null,
  },
  indicators: { symptoms: 'SYMPTOMATIC', xray: 'ABNORMAL', naat: 'NEGATIVE' },
};

describe('toCardItem', () => {
  it('maps the real API shape to the card', () => {
    const c = toCardItem(real);
    expect(c.id).toBe('1');
    expect(c.name).toBe('TEST PATIENT TWO');
    expect(c.amritId).toBe('100000000002');
    expect(c.gender).toBe('Female');
    expect(c.age).toBeNull();
    expect(c.camp).toBe('Stop TB Camp 409');
    expect(c.reasons).toEqual(['Abnormal CXR']);
    expect(c.symptoms).toBe('SYMPTOMATIC');
    expect(c.xray).toBe('ABNORMAL');
    expect(c.naat).toBe('NEGATIVE');
    expect(c.areaType).toBeNull();
    expect(c.inReview).toBeNull();
  });

  it('treats a CXR as available unless it is NOT_DONE', () => {
    const withXray = (xray: string) =>
      toCardItem({ ...real, indicators: { ...real.indicators, xray } }).cxrAvailable;
    expect(withXray('ABNORMAL')).toBeTrue();
    expect(withXray('NORMAL')).toBeTrue();
    expect(withXray('PENDING')).toBeTrue();
    expect(withXray('NOT_DONE')).toBeFalse();
  });

  it('carries the in-review lock', () => {
    const c = toCardItem({
      ...real,
      inReview: {
        inReview: true,
        byDoctor: 'Dr. A',
        mine: false,
        lockedUntil: '2026-11-27T12:00:00',
      },
    });
    expect(c.inReview).toEqual({
      byDoctor: 'Dr. A',
      mine: false,
      lockedUntil: '2026-11-27T12:00:00',
    });
  });

  it('labels known listing reasons and falls back to a readable form', () => {
    expect(reasonLabel('NO_CXR_HIGH_RISK')).toBe('No CXR · high risk');
    expect(reasonLabel('CHILD')).toBe('Child');
    expect(reasonLabel('SOME_NEW_REASON')).toBe('Some New Reason');
  });
});
