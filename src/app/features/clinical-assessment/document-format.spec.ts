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

  it('ignores order and tiny float noise, notices comment and position changes', () => {
    const a = mark('a', 'x', [[1, 2, 0]]);
    const b = mark('b', 'y', [[3, 4, 0]]);
    expect(annotationsFingerprint([a, b])).toBe(annotationsFingerprint([b, a]));
    expect(annotationsFingerprint([a])).toBe(
      annotationsFingerprint([mark('a', 'x', [[1.0000001, 2, 0]])]),
    );
    expect(annotationsFingerprint([a])).not.toBe(
      annotationsFingerprint([mark('a', 'z', [[1, 2, 0]])]),
    );
    expect(annotationsFingerprint([a])).not.toBe(
      annotationsFingerprint([mark('a', 'x', [[9, 2, 0]])]),
    );
  });
});
