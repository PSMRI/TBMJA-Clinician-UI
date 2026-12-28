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
import { apiErrorMessage, apiErrorTitle, envelopeFailure } from './api-error';

const err = (status: number, error?: unknown) => new HttpErrorResponse({ status, error });

describe('apiErrorMessage', () => {
  it('prefers the server message (Clinical Assessment body)', () => {
    expect(
      apiErrorMessage(err(404, { success: false, error: 'Not Found', message: 'Case not found.' })),
    ).toBe('Case not found.');
  });
  it('reads Common-API style errorMessage', () => {
    expect(apiErrorMessage(err(400, { errorMessage: 'Bad input' }))).toBe('Bad input');
  });
  it('accepts a short plain-text reason but never an HTML error page', () => {
    expect(apiErrorMessage(err(400, 'Name is required'))).toBe('Name is required');
    expect(apiErrorMessage(err(500, '<html><body>Whitelabel Error Page</body></html>'))).toContain(
      'server',
    );
  });
  it('falls back by status', () => {
    expect(apiErrorMessage(err(0))).toContain('Cannot reach the server');
    expect(apiErrorMessage(err(403))).toContain('permission');
    expect(apiErrorMessage(err(404))).toContain('not found');
    expect(apiErrorMessage(err(502))).toContain('server');
    expect(apiErrorMessage(err(422))).toContain('could not be completed');
  });
});

describe('apiErrorTitle', () => {
  it('names the kind of problem', () => {
    expect(apiErrorTitle(err(0))).toBe('Connection problem');
    expect(apiErrorTitle(err(500))).toBe('Server error');
    expect(apiErrorTitle(err(404))).toBe('Not found');
    expect(apiErrorTitle(err(403))).toBe('Access denied');
    expect(apiErrorTitle(err(400))).toBe('Request failed');
  });
});

describe('envelopeFailure', () => {
  it('detects success:false and failing statusCodes', () => {
    expect(envelopeFailure({ success: false, message: 'nope' })).toBe('nope');
    expect(envelopeFailure({ success: false })).toContain('could not be completed');
    expect(envelopeFailure({ statusCode: 5000, errorMessage: 'bad' })).toBe('bad');
  });
  it('ignores successes, expired sessions and non-envelopes', () => {
    expect(envelopeFailure({ success: true, data: 1 })).toBeNull();
    expect(envelopeFailure({ statusCode: 200, data: 1 })).toBeNull();
    expect(envelopeFailure({ statusCode: 5002 })).toBeNull();
    expect(envelopeFailure('text')).toBeNull();
    expect(envelopeFailure(null)).toBeNull();
  });
});
