import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../../core/models/api.model';
import {
  Case,
  CaseListItem,
  ImageAnnotation,
  SubmitRequest,
  SubmitResult,
} from '../../core/models/case.model';

/** Unwraps the AMRIT envelope; throws on non-200 business codes. */
export function unwrap<T>(res: ApiResponse<T>): T {
  if (res.statusCode !== 200) throw new Error(res.errorMessage ?? 'Request failed');
  return res.data;
}

/** All HTTP for the Clinical Assessment module. Paths are placeholders until the real API is known. */
@Injectable({ providedIn: 'root' })
export class CasesService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}cases`;

  /** Line list for the specialist's mapped location (server-scoped). */
  list(): Observable<CaseListItem[]> {
    return this.http.post<ApiResponse<CaseListItem[]>>(`${this.base}/list`, {}).pipe(map(unwrap));
  }

  get(id: string): Observable<Case> {
    return this.http.get<ApiResponse<Case>>(`${this.base}/${id}`).pipe(map(unwrap));
  }

  /** `draft: true` saves without validation or routing; otherwise submits and routes the case. */
  submit(id: string, body: SubmitRequest): Observable<SubmitResult> {
    return this.http
      .post<ApiResponse<SubmitResult>>(`${this.base}/${id}/assessment`, body)
      .pipe(map(unwrap));
  }

  /** Replaces the marks + comments saved on this beneficiary's CXR. Independent of the assessment form. */
  saveAnnotations(id: string, annotations: ImageAnnotation[]): Observable<ImageAnnotation[]> {
    return this.http
      .post<ApiResponse<ImageAnnotation[]>>(`${this.base}/${id}/annotations`, { annotations })
      .pipe(map(unwrap));
  }
}
