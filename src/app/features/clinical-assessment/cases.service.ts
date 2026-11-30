import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../../core/models/api.model';
import {
  ApiAssessmentDraft,
  ApiAssessmentsResponse,
  ApiBeneficiaryDetail,
  AssessmentPayload,
  Case,
  CaseCounts,
  CaseListItem,
  CaseListPage,
  CaseListRequest,
  ImageAnnotation,
} from '../../core/models/case.model';
import { AssessmentResult, toAssessmentBody } from './assessment-api.mapper';
import { ListingContext, toCase } from './beneficiary-detail.mapper';
import { SKIP_ERROR_DIALOG } from '../../core/http/api-url';

/**
 * Unwraps the response envelope. Two shapes exist: the Common-API's `{ statusCode, data, errorMessage }`
 * and the Clinical Assessment API's `{ success, message, data }`. Throws when the call did not succeed.
 */
export function unwrap<T>(res: ApiResponse<T>): T {
  const ok = res.statusCode !== undefined ? res.statusCode === 200 : res.success === true;
  if (!ok) throw new Error(res.errorMessage ?? res.message ?? 'Request failed');
  return res.data;
}

/** Whether the logged-in doctor may edit the assessment (returned by the review and draft calls). */
export interface EditState {
  draftEditable: boolean;
}

/** All HTTP for the Clinical Assessment module. Paths are placeholders until the real API is known. */
@Injectable({ providedIn: 'root' })
export class CasesService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}cases`;

  /** Counts for the Home card. */
  counts(): Observable<CaseCounts> {
    return this.http
      .get<ApiResponse<CaseCounts>>(`${environment.apiBaseUrl}clinicalAssessment/counts`)
      .pipe(map(unwrap));
  }

  /** One page of the line list, filtered / sorted / searched on the server. */
  listCases(request: CaseListRequest): Observable<CaseListPage> {
    return this.http
      .post<ApiResponse<CaseListPage>>(`${environment.apiBaseUrl}clinicalAssessment/list`, request)
      .pipe(map(unwrap));
  }

  /**
   * Takes the review lock for the current doctor: POST clinicalAssessment/case/{caseID}/review.
   * The response says whether the doctor may now edit (`draftEditable`).
   */
  markInReview(caseID: string): Observable<EditState> {
    return this.http
      .post<ApiResponse<EditState | null>>(
        `${environment.apiBaseUrl}clinicalAssessment/case/${encodeURIComponent(caseID)}/review`,
        {},
      )
      .pipe(
        map(unwrap),
        map((d) => ({ draftEditable: d?.draftEditable ?? true })),
      );
  }

  /**
   * Whole line list from a PLACEHOLDER endpoint (`cases/list`) that the backend does not have.
   * Only the Dashboard still uses it; it fails until a real API exists.
   */
  list(): Observable<CaseListItem[]> {
    return this.http.post<ApiResponse<CaseListItem[]>>(`${this.base}/list`, {}).pipe(map(unwrap));
  }

  /**
   * The beneficiary page's data, as a {@link Case}:
   *  - GET clinicalAssessment/case/{caseID}/beneficiary   summary, tests, vitals ...
   *  - GET clinicalAssessment/case/{caseID}/assessments   the saved draft, past assessments, `draftEditable`
   * `listing` is what the list card handed over on click (status, date listed, who holds the review
   * lock): neither call repeats it. The assessments call is best effort and silent - without it the
   * page opens with an empty form and the lock state from the list.
   */
  get(caseID: string, listing: ListingContext = {}): Observable<Case> {
    const base = `${environment.apiBaseUrl}clinicalAssessment/case/${encodeURIComponent(caseID)}`;
    const beneficiary$ = this.http
      .get<ApiResponse<ApiBeneficiaryDetail>>(`${base}/beneficiary`)
      .pipe(map(unwrap));
    const assessments$ = this.http
      .get<ApiResponse<ApiAssessmentsResponse | ApiAssessmentDraft[]>>(`${base}/assessments`, {
        headers: { [SKIP_ERROR_DIALOG]: '1' },
      })
      .pipe(
        map(unwrap),
        map((r) => r ?? null),
        catchError(() => of(null)),
      );
    return forkJoin([beneficiary$, assessments$]).pipe(
      map(([d, saved]) => toCase(d, listing, saved)),
    );
  }

  /**
   * POST clinicalAssessment/case/{caseID}/assessment/draft with whatever is filled in so far (the Save draft button). Silent on failure - the form shows its own "draft not saved" note.
   * The response repeats `draftEditable`; a 409 means the doctor no longer holds the review lock.
   */
  saveDraft(caseID: string, payload: AssessmentPayload): Observable<EditState> {
    return this.http
      .post<ApiResponse<EditState | null>>(
        `${this.assessmentUrl(caseID)}/draft`,
        toAssessmentBody(payload),
        { headers: { [SKIP_ERROR_DIALOG]: '1' } },
      )
      .pipe(
        map(unwrap),
        map((d) => ({ draftEditable: d?.draftEditable ?? true })),
      );
  }

  /** Final submit: POST clinicalAssessment/case/{caseID}/assessment/submit. The server decides where the case goes. */
  submitAssessment(caseID: string, payload: AssessmentPayload): Observable<AssessmentResult> {
    return this.http
      .post<ApiResponse<Omit<AssessmentResult, 'message'>>>(
        `${this.assessmentUrl(caseID)}/submit`,
        toAssessmentBody(payload),
      )
      .pipe(map((res) => ({ ...unwrap(res), message: res.message ?? 'Assessment submitted' })));
  }

  private assessmentUrl(caseID: string): string {
    return `${environment.apiBaseUrl}clinicalAssessment/case/${encodeURIComponent(caseID)}/assessment`;
  }

  /** Replaces the marks + comments saved on this beneficiary's CXR. Independent of the assessment form. */
  saveAnnotations(id: string, annotations: ImageAnnotation[]): Observable<ImageAnnotation[]> {
    return this.http
      .post<ApiResponse<ImageAnnotation[]>>(`${this.base}/${id}/annotations`, { annotations })
      .pipe(map(unwrap));
  }
}
