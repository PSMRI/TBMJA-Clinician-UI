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
import { annotationsFingerprint, documentFormat } from './document-format';
import { ImageAnnotation } from '../../core/models/case.model';

describe('documentFormat', () => {
  it('recognises DICOM, PNG and JPEG by content type', () => {
    expect(documentFormat({ contentType: 'application/dicom', fileName: 'x' })).toBe('DICOM');
    expect(documentFormat({ contentType: 'image/png', fileName: 'x' })).toBe('PNG');
    expect(documentFormat({ contentType: 'image/jpeg', fileName: 'x' })).toBe('JPEG');
  });

  it('falls back to the file extension', () => {
    expect(documentFormat({ contentType: 'application/octet-stream', fileName: 'a.DCM' })).toBe(
      'DICOM',
    );
    expect(documentFormat({ contentType: '', fileName: 'a.jpg' })).toBe('JPEG');
    expect(documentFormat({ contentType: '', fileName: 'a.jpeg' })).toBe('JPEG');
  });

  it('has no format for anything that cannot be marked up', () => {
    expect(documentFormat({ contentType: 'application/pdf', fileName: 'r.pdf' })).toBeNull();
  });
});

describe('annotationsFingerprint', () => {
  const mark = (id: string, comment: string, points: number[][]): ImageAnnotation => ({
    id,
    tool: 'RectangleROI',
    comment,
    author: 'a',
    updatedAt: '',
    shape: { data: { handles: { points } } },
  });

  it('ignores list order and key order', () => {
    const a = mark('a', 'x', [[1, 2, 0]]);
    const b = mark('b', 'y', [[3, 4, 0]]);
    expect(annotationsFingerprint([a, b])).toBe(annotationsFingerprint([b, a]));
    const reordered = { ...a, shape: { data: { handles: { points: [[1, 2, 0]] } } } };
    expect(annotationsFingerprint([a])).toBe(annotationsFingerprint([reordered]));
  });

  it('notices comment, tool and any coordinate change, however small', () => {
    const a = mark('a', 'x', [[10, 2, 0]]);
    const differs = (other: ImageAnnotation) =>
      expect(annotationsFingerprint([a])).not.toBe(annotationsFingerprint([other]));
    differs(mark('a', 'z', [[10, 2, 0]]));
    differs(mark('a', 'x', [[10.004, 2, 0]]));
    differs(mark('a', 'x', [[9, 2, 0]]));
    differs({ ...a, tool: 'EllipticalROI' });
  });

  it('notices an edit to shape data outside the handles', () => {
    const a = mark('a', 'x', [[1, 2, 0]]);
    const text = (t: string): ImageAnnotation => ({
      ...a,
      shape: { data: { handles: { points: [[1, 2, 0]] }, text: t } },
    });
    expect(annotationsFingerprint([text('one')])).not.toBe(annotationsFingerprint([text('two')]));
  });

  it('ignores fields the viewer rewrites on load (ids, flags, cached stats)', () => {
    const a = mark('a', 'x', [[1, 2, 0]]);
    const reloaded: ImageAnnotation = {
      ...a,
      shape: {
        ...a.shape,
        highlighted: true,
        invalidated: true,
        data: { ...(a.shape['data'] as object), cachedStats: { 'volume:1': { area: 3 } } },
        metadata: { referencedImageId: 'wadouri:new', FrameOfReferenceUID: 'new-frame' },
      },
    };
    const stored: ImageAnnotation = {
      ...a,
      shape: {
        ...a.shape,
        metadata: { referencedImageId: 'wadouri:old', FrameOfReferenceUID: 'old' },
      },
    };
    expect(annotationsFingerprint([reloaded])).toBe(annotationsFingerprint([stored]));
  });
});
