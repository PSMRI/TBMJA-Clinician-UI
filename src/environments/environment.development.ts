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

const commonIP = 'https://helping-daffodil-sanction.ngrok-free.dev/';
const clinicianIP = 'https://helping-daffodil-sanction.ngrok-free.dev/';

const COMMON_API = `${commonIP}common-api/`;

const CLINICIAN_API = `${clinicianIP}tbmja-api/`;

export const environment: Environment = {
  production: false,
  apiBaseUrl: CLINICIAN_API,
  authApiUrl: COMMON_API,
  extendSessionUrl: `${CLINICIAN_API}common/extend/redisSession`,
  skipNgrokWarning: true, // dev tunnel host above is ngrok
  sessionWarnAfterMs: 27 * 60 * 1000,
  encKey: '',
  viewer: {
    annotations: true,
    measurements: false,
  },
};
