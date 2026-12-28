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
import { HttpErrorResponse } from '@angular/common/http';
import { SESSION_EXPIRED_CODE } from '../models/api.model';

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';
const text = (v: unknown): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim() : undefined;

/** Server text from either backend's error body: `{message}`, `{errorMessage}` or a plain string. */
function bodyMessage(body: unknown): string | undefined {
  if (isObject(body)) return text(body['message']) ?? text(body['errorMessage']);
  const s = text(body);
  // A short plain-text reason is fine; an HTML error page is not something to show a doctor.
  return s && s.length <= 300 && !s.startsWith('<') ? s : undefined;
}

/** What to tell the user about a failed HTTP call: the server's own message when it sent one. */
export function apiErrorMessage(err: HttpErrorResponse): string {
  if (err.status === 0) return 'Cannot reach the server. Check your connection and try again.';
  const fromServer = bodyMessage(err.error);
  if (fromServer) return fromServer;
  if (err.status === 403) return 'You do not have permission to do this.';
  if (err.status === 404) return 'The requested item was not found.';
  if (err.status >= 500) return 'Something went wrong on the server. Please try again.';
  return 'The request could not be completed. Please try again.';
}

export function apiErrorTitle(err: HttpErrorResponse): string {
  if (err.status === 0) return 'Connection problem';
  if (err.status >= 500) return 'Server error';
  if (err.status === 404) return 'Not found';
  if (err.status === 403) return 'Access denied';
  return 'Request failed';
}

/**
 * A failure the backend reports inside an HTTP 200 body: `{ success: false, message }`
 * (Clinical Assessment API) or `{ statusCode != 200, errorMessage }` (Common-API).
 * Returns the message, or null when the body is a success (or an expired session, handled elsewhere).
 */
export function envelopeFailure(body: unknown): string | null {
  if (!isObject(body)) return null;
  if (body['success'] === false) return bodyMessage(body) ?? 'The request could not be completed.';
  const code = body['statusCode'];
  if (typeof code === 'number' && code !== 200 && code !== SESSION_EXPIRED_CODE) {
    return bodyMessage(body) ?? 'The request could not be completed.';
  }
  return null;
}
