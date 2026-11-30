import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { delay, mergeMap, of, throwError, timer } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ALREADY_LOGGED_IN_MESSAGE } from '../services/auth.service';
import { decryptPassword } from '../auth/password-crypto';
import { ApiResponse } from '../models/api.model';
import { LoginData } from '../models/user.model';
import {
  Advice,
  AssessmentPayload,
  AssessmentRecord,
  ImageAnnotation,
  Case,
  CaseCounts,
  CaseListItem,
  CaseListRequest,
} from '../models/case.model';
import { SessionStorageService } from 'Common-UI/v2/registrar/services/session-storage.service';
import { routeAfterSubmit } from '../../features/clinical-assessment/assessment-routing.util';
import {
  AssessmentBody,
  adviceFromApi,
  outcomeFromApi,
} from '../../features/clinical-assessment/assessment-api.mapper';
import { MockLock, queryCases, toApiAssessments, toApiBeneficiary } from './mock-list';
import { SEED_KB, seedCases } from './mock-data';

const DEMO_USER = { userName: 'doctor', password: 'Doctor@123' };
/** Demo account that is "already signed in on another device" until that session is ended - exercises the concurrent-login flow. */
const BUSY_USER = { userName: 'busy', password: 'Doctor@123' };
const BUSY_KICKED_KEY = 'mockBusyKicked';
const DB_KEY = 'mockDbCases';
const KB_KEY = 'mockKb';
const LOCKS_KEY = 'mockInReview';
/** How long a "mark in review" claim lasts in the mock (the real duration is the backend's). */
const LOCK_MS = 30 * 60 * 1000;

/**
 * In-browser fake backend, active only when environment.useMockApi is true.
 * It sits LAST in the interceptor chain, so auth / loading / error handling
 * behave exactly as they will against the real API. Delete this file (and the
 * entry in app.config.ts) when the real endpoints land - nothing else changes.
 */
export const mockApiInterceptor: HttpInterceptorFn = (req, next) => {
  // Two services, like production: the Common-API (login/session) and the doctors' API (cases, KB).
  const isAuthApi = req.url.startsWith(environment.authApiUrl);
  const isDoctorApi = req.url.startsWith(environment.apiBaseUrl);
  if (!environment.useMockApi || !(isAuthApi || isDoctorApi)) {
    return next(req);
  }
  const storage = inject(SessionStorageService);
  const path = req.url.slice((isAuthApi ? environment.authApiUrl : environment.apiBaseUrl).length);

  const load = (): Case[] => {
    const raw = storage.getItem(DB_KEY);
    return raw ? (JSON.parse(raw) as Case[]) : seedCases();
  };
  const save = (db: Case[]) => storage.setItem(DB_KEY, JSON.stringify(db));
  const loadLocks = (): Record<string, MockLock> => {
    const raw = storage.getItem(LOCKS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, MockLock>) : {};
  };
  const loadKb = (): Record<string, string[]> => {
    const raw = storage.getItem(KB_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string[]>) : structuredClone(SEED_KB);
  };
  const ok = <T>(data: T, message?: string) =>
    of(
      new HttpResponse({
        status: 200,
        body: { statusCode: 200, message, data } as ApiResponse<T>,
      }),
    ).pipe(delay(350));
  const fail = (statusCode: number, errorMessage: string) =>
    of(new HttpResponse({ status: 200, body: { statusCode, data: null, errorMessage } })).pipe(
      delay(350),
    );

  /** HTTP 409 like the real backend: the doctor does not hold the review lock. */
  const conflict = (message: string) =>
    timer(350).pipe(
      mergeMap(() =>
        throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              statusText: 'Conflict',
              url: req.url,
              error: { success: false, status: 409, error: 'Conflict', message },
            }),
        ),
      ),
    );

  // --- public endpoints (Common-API) ---
  if (path === 'user/userAuthenticate') {
    const body = req.body as { userName: string; password: string; doLogout?: boolean };
    const name = body.userName.trim().toLowerCase();
    let plain = '';
    try {
      plain = decryptPassword(body.password); // the real API decrypts the same way
    } catch {
      /* malformed payload -> treated as wrong password */
    }
    const known = [DEMO_USER, BUSY_USER].find((u) => u.userName === name);
    if (!known || plain !== known.password) return fail(5000, 'Invalid username or password');
    if (name === BUSY_USER.userName && !body.doLogout && !storage.getItem(BUSY_KICKED_KEY)) {
      return fail(5002, ALREADY_LOGGED_IN_MESSAGE);
    }
    return ok<LoginData>({
      key: 'mock-token-' + Date.now(),
      userID: 7,
      userName: known.userName,
      fullName: 'Dr. Priya Sharma',
      isAuthenticated: true,
      Status: 'Active',
      // Same nesting as the real response: privilege -> role -> serviceRoleScreenMapping -> providerServiceMapping.
      previlegeObj: [
        {
          providerServiceMapID: 1,
          serviceID: 5,
          serviceName: 'TBMJA',
          roles: [
            {
              roleName: 'Chest Physician',
              serviceRoleScreenMappings: [
                {
                  providerServiceMapping: {
                    serviceID: 5,
                    serviceProviderID: 1,
                    stateName: 'Maharashtra',
                    districtName: 'Pune District',
                  },
                },
              ],
            },
          ],
        },
      ],
    });
  }
  if (path === 'user/logOutUserFromConcurrentSession') {
    storage.setItem(BUSY_KICKED_KEY, '1');
    return ok('logged out');
  }

  // --- everything below requires a session token ---
  if (!req.headers.get('Authorization')) {
    return fail(5002, 'Session has expired. Please login again.');
  }

  if (path === 'user/getLoginResponse') return ok(true);
  if (path === 'user/userLogout') return ok('logged out');
  if (path === 'common/extend/redisSession') return ok('extended');

  if (path === 'clinicalAssessment/counts') {
    const all = load();
    const pending = all.filter((c) => c.status === 'pending');
    const reReview = pending.filter((c) => c.pendingType === 're-review');
    return ok<CaseCounts>({
      total: all.length,
      pending: pending.length,
      pendingInitial: pending.length - reReview.length,
      pendingReReview: reReview.length,
      reReviewWithNewEvidence: reReview.filter((c) => c.hasNewEvidence).length,
      inReview: Object.keys(loadLocks()).length,
      completed: all.length - pending.length,
    });
  }

  if (path === 'clinicalAssessment/list' && req.method === 'POST') {
    return ok(queryCases(load(), req.body as CaseListRequest, loadLocks()));
  }

  // The list hands out numeric caseIDs (2001); seed ids are "C-2001".
  const findCase = (db: Case[], key: string) => db.find((x) => x.id === key || x.id === `C-${key}`);

  const review = path.match(/^clinicalAssessment\/case\/([^/]+)\/review$/);
  if (review && req.method === 'POST') {
    const c = findCase(load(), review[1]);
    if (!c) return fail(4004, 'Case not found');
    if (c.status === 'completed') return fail(4000, 'A completed case cannot be put in review.');
    const locks = loadLocks();
    if (locks[c.id]) return fail(4009, 'This beneficiary is already in review.');
    locks[c.id] = {
      byDoctor: 'Dr. Priya Sharma',
      lockedUntil: new Date(Date.now() + LOCK_MS).toISOString(),
    };
    storage.setItem(LOCKS_KEY, JSON.stringify(locks));
    return ok({ caseID: Number(c.id.replace(/\D/g, '')), draftEditable: true });
  }

  const assessments = path.match(/^clinicalAssessment\/case\/([^/]+)\/assessments$/);
  if (assessments && req.method === 'GET') {
    const c = findCase(load(), assessments[1]);
    return c ? ok(toApiAssessments(c, loadLocks()[c.id])) : fail(4004, 'Case not found');
  }

  const beneficiary = path.match(/^clinicalAssessment\/case\/([^/]+)\/beneficiary$/);
  if (beneficiary && req.method === 'GET') {
    const c = findCase(load(), beneficiary[1]);
    return c ? ok(toApiBeneficiary(c)) : fail(4004, 'Case not found');
  }

  if (path === 'cases/list') {
    // Heavy parts (summary, diagnostics, visits) come from the detail endpoint.
    return ok(
      load().map((c): CaseListItem => {
        const {
          summary: _s,
          diagnostics: _d,
          assessments: _a,
          draft: _dr,
          annotations: _an,
          ...item
        } = c;
        return item as CaseListItem;
      }),
    );
  }

  const detail = path.match(/^cases\/([^/]+)$/);
  if (detail && req.method === 'GET') {
    const c = findCase(load(), detail[1]);
    return c ? ok(c) : fail(4004, 'Case not found');
  }

  const marks = path.match(/^cases\/([^/]+)\/annotations$/);
  if (marks && req.method === 'POST') {
    const db = load();
    const c = findCase(db, marks[1]);
    if (!c) return fail(4004, 'Case not found');
    if (c.status === 'completed')
      return fail(4000, 'This assessment is already submitted; annotations cannot be changed.');
    c.annotations = (req.body as { annotations: ImageAnnotation[] }).annotations ?? [];
    save(db);
    return ok(c.annotations);
  }

  // Assessment: saved drafts and the final submit (same bodies / response as the real API).
  const assessment = path.match(/^clinicalAssessment\/case\/([^/]+)\/assessment\/(draft|submit)$/);
  if (assessment && req.method === 'POST') {
    const db = load();
    const c = findCase(db, assessment[1]);
    if (!c) return fail(4004, 'Case not found');
    if (c.status === 'completed')
      return fail(4000, 'This assessment is already submitted and cannot be edited.');
    // Only the doctor holding the review lock may save or submit (the UI hides this; the server enforces it).
    if (!loadLocks()[c.id])
      return conflict('Mark this beneficiary as in review before editing the assessment.');
    const body = req.body as AssessmentBody;
    const payload: AssessmentPayload = {
      assessmentDate: body.assessmentDate,
      cxrQualityAdequate: body.cxrQualityAdequate ?? null,
      interpretationOptions: [],
      interpretationText: body.cxrInterpretation ?? '',
      notes: body.clinicalNotes ?? '',
      outcome: outcomeFromApi(body.outcome),
      advice: (body.advice ?? []).map(adviceFromApi).filter((a): a is Advice => !!a),
      otherInvestigationDetails: body.otherInvestigationDetails ?? '',
      remarks: body.remarks ?? '',
    };
    const caseID = Number(c.id.replace(/\D/g, ''));

    if (assessment[2] === 'draft') {
      c.draft = payload;
      c.hasDraft = true;
      save(db);
      return ok({ caseID, draftEditable: true }, 'Draft saved');
    }

    const routing = routeAfterSubmit(payload);
    const record: AssessmentRecord = {
      ...payload,
      id: `A-${c.id}-${c.assessments.length + 1}`,
      specialistName: 'Dr. Priya Sharma',
      specialistType: 'Chest Physician',
      submittedAt: new Date().toISOString(),
    };
    c.assessments.push(record);
    c.assessmentCount = c.assessments.length;
    c.draft = undefined;
    c.hasDraft = false;
    c.hasNewEvidence = false;
    const locks = loadLocks(); // submitting releases the review lock
    delete locks[c.id];
    storage.setItem(LOCKS_KEY, JSON.stringify(locks));
    c.status = routing.status;
    c.pendingType = routing.pendingType;
    c.outcome = payload.outcome ?? undefined;
    c.advice = payload.advice;
    save(db);
    const retestRequests = [
      ...(payload.cxrQualityAdequate === false ? ['REPEAT_CXR'] : []),
      ...routing.relistedIn.map((r) => (r === 'naat' ? 'NAAT' : 'REPEAT_CXR')),
      ...(payload.outcome === 'inconclusive' && payload.advice.includes('other')
        ? ['OTHER_INVESTIGATIONS']
        : []),
    ];
    return ok(
      {
        caseID,
        assessmentID: 100 + db.indexOf(c) * 10 + c.assessments.length,
        visitNo: c.assessments.length,
        status: routing.status === 'completed' ? 'COMPLETED' : 'PENDING_RE_REVIEW',
        retestRequests: [...new Set(retestRequests)],
      },
      'Assessment submitted',
    );
  }

  const kb = path.match(/^kb\/([^/]+)$/);
  if (kb) {
    const all = loadKb();
    const terms = (all[kb[1]] ??= []);
    if (req.method === 'POST') {
      const term = String((req.body as { term: string }).term ?? '').trim();
      if (term && !terms.some((t) => t.toLowerCase() === term.toLowerCase())) {
        terms.push(term);
        storage.setItem(KB_KEY, JSON.stringify(all));
      }
      return ok(terms);
    }
    return ok(terms);
  }

  return next(req);
};
