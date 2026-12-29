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
/**
 * The Home cards that open a beneficiary list. Every section shows the same list, detail and
 * assessment screens; they differ only in which beneficiaries the server lists (`aiInvalidCxr`, `listTab`) and where they
 * live in the URL.
 */
export type Section = 'all' | 'cxr' | 'referral';

export interface SectionDef {
  /** Base URL; the detail page is `${path}/:id`. */
  path: string;
  title: string;
  description: string;
  /** Sent as `aiInvalidCxr` to the list API: it splits the cards (false = Clinical Assessment, true = CXR). */
  aiInvalidCxr: boolean;
  /**
   * Set for a list with a single fixed `tab`: it has no Pending / Completed tabs or sub-tabs, and
   * its Home card shows only a total.
   */
  listTab?: 'REFER_HC';
}

export const SECTIONS: Record<Section, SectionDef> = {
  all: {
    path: '/clinical-assessment',
    title: 'Clinical Assessment',
    description:
      'Beneficiaries referred for clinical assessment & diagnosis in your mapped location.',
    aiInvalidCxr: false,
  },
  cxr: {
    path: '/cxr-assessment',
    title: 'CXR Assessment',
    description: 'Beneficiaries whose chest X-ray (CXR) image is available for review.',
    aiInvalidCxr: true,
  },
  referral: {
    path: '/referrals',
    title: 'Referred to a Specialist / Higher Centre',
    description: 'Referred beneficiaries in your mapped location.',
    aiInvalidCxr: false,
    listTab: 'REFER_HC',
  },
};

export const sectionOf = (value: string | undefined): Section =>
  value === 'cxr' || value === 'referral' ? value : 'all';
