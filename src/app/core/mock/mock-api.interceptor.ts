import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { delay, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api.model';
import {
  AssessmentPayload,
  AssessmentRecord,
  ImageAnnotation,
  Case,
  CaseListItem,
  SubmitRequest,
} from '../models/case.model';
import { SessionStorageService } from 'Common-UI/v2/registrar/services/session-storage.service';
import { routeAfterSubmit } from '../../features/clinical-assessment/assessment-routing.util';
import { SEED_KB, seedCases } from './mock-data';

const DEMO_USER = { userName: 'doctor', password: 'Doctor@123' };
const DB_KEY = 'mockDbCases';
const KB_KEY = 'mockKb';

/**
 * In-browser fake backend, active only when environment.useMockApi is true.
 * It sits LAST in the interceptor chain, so auth / loading / error handling
 * behave exactly as they will against the real API. Delete this file (and the
 * entry in app.config.ts) when the real endpoints land - nothing else changes.
 */
export const mockApiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!environment.useMockApi || !req.url.startsWith(environment.apiBaseUrl)) {
    return next(req);
  }
  const storage = inject(SessionStorageService);
  const path = req.url.slice(environment.apiBaseUrl.length);

  const load = (): Case[] => {
    const raw = storage.getItem(DB_KEY);
    return raw ? (JSON.parse(raw) as Case[]) : seedCases();
  };
  const save = (db: Case[]) => storage.setItem(DB_KEY, JSON.stringify(db));
  const loadKb = (): Record<string, string[]> => {
    const raw = storage.getItem(KB_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string[]>) : structuredClone(SEED_KB);
  };
  const ok = <T>(data: T) =>
    of(new HttpResponse({ status: 200, body: { statusCode: 200, data } as ApiResponse<T> })).pipe(
      delay(350),
    );
  const fail = (statusCode: number, errorMessage: string) =>
    of(new HttpResponse({ status: 200, body: { statusCode, data: null, errorMessage } })).pipe(
      delay(350),
    );

  // --- public endpoint ---
  if (path === 'user/userAuthenticate') {
    const { userName, password } = req.body as { userName: string; password: string };
    if (userName.trim().toLowerCase() === DEMO_USER.userName && password === DEMO_USER.password) {
      return ok({
        key: 'mock-token-' + Date.now(),
        user: {
          userId: 7,
          userName: 'doctor',
          fullName: 'Dr. Priya Sharma',
          specialistType: 'Chest Physician',
          mappedLocation: 'Pune District',
        },
      });
    }
    return fail(5000, 'Invalid username or password');
  }

  // --- everything below requires a session token ---
  if (!req.headers.get('Authorization')) {
    return fail(5002, 'Session has expired. Please login again.');
  }

  if (path === 'user/getLoginResponse') return ok(true);
  if (path === 'user/userLogout') return ok('logged out');
  if (path === 'user/extendSession') return ok('extended');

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
        return item;
      }),
    );
  }

  const detail = path.match(/^cases\/([^/]+)$/);
  if (detail && req.method === 'GET') {
    const c = load().find((x) => x.id === detail[1]);
    return c ? ok(c) : fail(4004, 'Case not found');
  }

  const marks = path.match(/^cases\/([^/]+)\/annotations$/);
  if (marks && req.method === 'POST') {
    const db = load();
    const c = db.find((x) => x.id === marks[1]);
    if (!c) return fail(4004, 'Case not found');
    if (c.status === 'completed')
      return fail(4000, 'This assessment is already submitted; annotations cannot be changed.');
    c.annotations = (req.body as { annotations: ImageAnnotation[] }).annotations ?? [];
    save(db);
    return ok(c.annotations);
  }

  const submit = path.match(/^cases\/([^/]+)\/assessment$/);
  if (submit && req.method === 'POST') {
    const db = load();
    const c = db.find((x) => x.id === submit[1]);
    if (!c) return fail(4004, 'Case not found');
    const { payload, draft } = req.body as SubmitRequest;
    if (c.status === 'completed')
      return fail(4000, 'This assessment is already submitted and cannot be edited.');
    if (draft) {
      c.draft = payload;
      c.hasDraft = true;
      save(db);
      return ok({ case: c, routing: null });
    }
    const record: AssessmentRecord = {
      ...(payload as AssessmentPayload),
      id: `A-${c.id}-${c.assessments.length + 1}`,
      specialistName: 'Dr. Priya Sharma',
      specialistType: 'Chest Physician',
      submittedAt: new Date().toISOString(),
    };
    const routing = routeAfterSubmit(payload);
    c.assessments.push(record);
    c.assessmentCount = c.assessments.length;
    c.draft = undefined;
    c.hasDraft = false;
    c.hasNewEvidence = false;
    c.status = routing.status;
    c.pendingType = routing.pendingType;
    c.outcome = payload.outcome ?? undefined;
    c.advice = payload.advice;
    save(db);
    return ok({ case: c, routing });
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
