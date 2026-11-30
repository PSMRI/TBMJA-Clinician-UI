import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, of, shareReplay } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../../core/models/api.model';
import { unwrap } from './cases.service';
import { SKIP_ERROR_DIALOG } from '../../core/http/api-url';

export type KbKind = 'cxr-interpretation' | 'assessment-terms';

/**
 * Clinical Decision Support (CDSS) knowledge base.
 * PRD: auto-complete is driven by the clinical domain team's knowledge base; terms entered by a
 * specialist that are missing from it must be added. Today this is a mock list behind the same API.
 */
@Injectable({ providedIn: 'root' })
export class KnowledgeBaseService {
  private readonly http = inject(HttpClient);
  private readonly cache = new Map<KbKind, Observable<string[]>>();

  terms(kind: KbKind): Observable<string[]> {
    let obs = this.cache.get(kind);
    if (!obs) {
      obs = this.http
        .get<ApiResponse<string[]>>(`${environment.apiBaseUrl}kb/${kind}`, {
          headers: { 'X-Skip-Loader': '1', [SKIP_ERROR_DIALOG]: '1' },
        })
        .pipe(map(unwrap), shareReplay(1));
      this.cache.set(kind, obs);
    }
    return obs;
  }

  /** Adds a term that wasn't in the knowledge base. Fire-and-forget: never blocks the assessment. */
  contribute(kind: KbKind, term: string): Observable<unknown> {
    const t = term.trim();
    if (!t) return of(null);
    this.cache.delete(kind);
    return this.http.post(
      `${environment.apiBaseUrl}kb/${kind}`,
      { term: t },
      { headers: { 'X-Skip-Loader': '1', [SKIP_ERROR_DIALOG]: '1' } },
    );
  }
}
