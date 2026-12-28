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
import { environment } from '../../../environments/environment';

/** True for requests to our own backends (doctors' API and Common-API), false for anything else. */
export const isApiUrl = (url: string): boolean =>
  [environment.apiBaseUrl, environment.authApiUrl].some((base) => url.startsWith(base));

/**
 * Add this header to a request that should NOT pop up an error dialog when it fails
 * (background / best-effort calls). The error interceptor strips it before sending.
 */
export const SKIP_ERROR_DIALOG = 'X-Skip-Error-Dialog';
