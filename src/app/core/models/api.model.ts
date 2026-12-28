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
/** Backend envelope shared with the AMRIT APIs (same shape MMU-UI consumes). */
export interface ApiResponse<T = unknown> {
  /** Common-API envelope. The Clinical Assessment API omits it and sends `success` instead. */
  statusCode?: number;
  /** Clinical Assessment API envelope: `{ success, message, data, timestamp }`. */
  success?: boolean;
  data: T;
  errorMessage?: string;
  /** The Clinical Assessment API reports its text here ("Success" / the failure reason) instead of errorMessage. */
  message?: string;
  status?: string;
}

/** statusCode the AMRIT backend returns (with HTTP 200) when the session is gone. */
export const SESSION_EXPIRED_CODE = 5002;
