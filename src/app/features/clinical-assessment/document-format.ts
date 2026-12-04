import { ApiDocumentLink, DocumentFormat, ImageAnnotation } from '../../core/models/case.model';

/**
 * The file format of a document, from its content type (file extension as a fallback).
 * Anything else (a PDF report ...) has no image to mark up and returns null.
 */
export function documentFormat(
  link: Pick<ApiDocumentLink, 'contentType' | 'fileName'>,
): DocumentFormat | null {
  const type = (link.contentType ?? '').toLowerCase();
  const name = (link.fileName ?? '').toLowerCase();
  if (type.includes('dicom') || /\.(dcm|dicom)$/.test(name)) return 'DICOM';
  if (type === 'image/png' || name.endsWith('.png')) return 'PNG';
  if (type === 'image/jpeg' || type === 'image/jpg' || /\.jpe?g$/.test(name)) return 'JPEG';
  return null;
}

const rounded = (shape: Record<string, unknown>): number[] =>
  (
    ((shape?.['data'] as { handles?: { points?: number[][] } } | undefined)?.handles?.points ??
      []) as number[][]
  )
    .flat()
    .map((n) => Math.round(n * 100) / 100);

/** Order-independent summary of a document's marks: equal strings mean nothing changed. */
export function annotationsFingerprint(list: ImageAnnotation[]): string {
  return JSON.stringify(
    [...(list ?? [])]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((a) => [a.id, a.comment, rounded(a.shape)]),
  );
}
