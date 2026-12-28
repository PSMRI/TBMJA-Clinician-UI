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
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { authGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';
import { ConfirmationService } from '../services/confirmation.service';

describe('authGuard', () => {
  const alert = jasmine.createSpy('alert');
  const run = (auth: Partial<AuthService>) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: ConfirmationService, useValue: { alert } },
      ],
    });
    return TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
  };
  const path = (t: unknown) => TestBed.inject(Router).serializeUrl(t as UrlTree);

  it('redirects to /login without a token (no server call)', () => {
    const validateSession = jasmine.createSpy();
    expect(path(run({ token: null, validateSession }))).toBe('/login');
    expect(validateSession).not.toHaveBeenCalled();
  });

  it('remembers the page asked for, to open it after login', () => {
    run({ token: null });
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as never, { url: '/clinical-assessment/54?tab=completed' } as never),
    );
    expect(path(result)).toBe('/login?returnUrl=%2Fclinical-assessment%2F54%3Ftab%3Dcompleted');
  });

  it('allows navigation when the server confirms the session', (done) => {
    (
      run({ token: 't', validateSession: () => of('valid' as const) }) as Observable<unknown>
    ).subscribe((r) => {
      expect(r).toBeTrue();
      done();
    });
  });

  it('redirects to /login and clears the session when the check errors (e.g. CORS / server down)', (done) => {
    const clearSession = jasmine.createSpy('clearSession');
    (
      run({
        token: 't',
        validateSession: () => throwError(() => new Error('x')),
        clearSession,
      }) as Observable<unknown>
    ).subscribe((r) => {
      expect(path(r)).toBe('/login');
      expect(clearSession).toHaveBeenCalled(); // otherwise /login bounces back to /home: a loop
      done();
    });
  });

  it('clears the session when the server says it is no longer valid', (done) => {
    const clearSession = jasmine.createSpy('clearSession');
    (
      run({
        token: 't',
        validateSession: () => of('invalid' as const),
        clearSession,
      }) as Observable<unknown>
    ).subscribe((r) => {
      expect(path(r)).toBe('/login');
      expect(clearSession).toHaveBeenCalled();
      done();
    });
  });

  it('ends the session, shows a popup and goes to /login without the Clinical Specialist role', (done) => {
    const endSessionOf = jasmine.createSpy('endSessionOf').and.returnValue(of(null));
    (
      run({
        token: 't',
        validateSession: () => of('forbidden' as const),
        endSessionOf,
      }) as Observable<unknown>
    ).subscribe((r) => {
      expect(path(r)).toBe('/login');
      expect(endSessionOf).toHaveBeenCalled();
      expect(alert).toHaveBeenCalledWith(
        jasmine.stringMatching(/not authorized/),
        'error',
        'Access denied',
      );
      done();
    });
  });
});
