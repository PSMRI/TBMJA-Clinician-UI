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
import { encryptPassword } from './password-crypto';
import { decryptPassword } from './password-crypto.testing';

describe('password-crypto', () => {
  it('has the layout the AMRIT backend expects: 64 hex salt + 32 hex iv + base64 ciphertext', () => {
    const out = encryptPassword('Sample#Pass1');
    expect(out).toMatch(/^[0-9a-f]{64}[0-9a-f]{32}[A-Za-z0-9+/=]+$/);
  });

  it('round-trips', () => {
    expect(decryptPassword(encryptPassword('Sample#Pass1'))).toBe('Sample#Pass1');
  });

  it('never sends the same ciphertext twice (random salt + iv)', () => {
    expect(encryptPassword('same')).not.toBe(encryptPassword('same'));
  });

  it('does not contain the plain password', () => {
    expect(encryptPassword('Sample#Pass1')).not.toContain('Sample#Pass1');
  });
});
