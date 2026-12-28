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
import { Environment } from './environment.model';

/**
 * Production values. angular.json swaps this in for `ng build` (production); the untracked
 * environment.ts is only a local scratch copy (see scripts/ensure-environment.mjs).
 *
 * Hosts and API paths follow MMU-UI's environment.prod.ts.
 */
const commonIP = 'https://amritdemo.piramalswasthya.org/';
const clinicianIP = 'https://amritdemo.piramalswasthya.org/';

const COMMON_API = `${commonIP}common-api/`; // login / logout / session (same service MMU-UI uses)
// ASSUMPTION: context path of the Clinical Specialist backend - confirm with the backend team.
const CLINICIAN_API = `${clinicianIP}tbmja-api/`;

export const environment: Environment = {
  production: true,
  apiBaseUrl: CLINICIAN_API,
  authApiUrl: COMMON_API,
  extendSessionUrl: `${CLINICIAN_API}common/extend/redisSession`,
  skipNgrokWarning: false,
  sessionWarnAfterMs: 27 * 60 * 1000,
  encKey: '',
  viewer: { annotations: true, measurements: false },
};
