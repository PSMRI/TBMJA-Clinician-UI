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
import { isPresignedUrl } from './cornerstone-engine.service';

describe('isPresignedUrl', () => {
  it('recognises an S3 signed link, also behind the wadouri: prefix', () => {
    const url =
      'https://bucket.s3.ap-south-1.amazonaws.com/a/x.dcm?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Signature=abc';
    expect(isPresignedUrl(url)).toBeTrue();
    expect(isPresignedUrl('wadouri:' + url)).toBeTrue();
  });

  it('leaves our own / unsigned URLs alone (they still get the Authorization header)', () => {
    expect(isPresignedUrl('https://api.example/files/1.dcm')).toBeFalse();
    expect(isPresignedUrl('wadouri:https://api.example/files/1.dcm?x=1')).toBeFalse();
    expect(isPresignedUrl(undefined)).toBeFalse();
  });
});
