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
import * as CryptoJS from 'crypto-js';
import { LOGIN_PASSPHRASE, deriveKey } from './password-crypto';

/** Inverse of `encryptPassword` - for tests only (in production the backend decrypts). */
export function decryptPassword(payload: string, passPhrase = LOGIN_PASSPHRASE): string {
  const saltHex = payload.slice(0, 64);
  const ivHex = payload.slice(64, 96);
  const cipherB64 = payload.slice(96);
  const params = CryptoJS.lib.CipherParams.create({
    ciphertext: CryptoJS.enc.Base64.parse(cipherB64),
  });
  return CryptoJS.AES.decrypt(params, deriveKey(passPhrase, saltHex), {
    iv: CryptoJS.enc.Hex.parse(ivHex),
  }).toString(CryptoJS.enc.Utf8);
}
