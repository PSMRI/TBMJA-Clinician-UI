import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { authGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';

describe('authGuard', () => {
  const run = (auth: Partial<AuthService>) => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
    return TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
  };
  const path = (t: unknown) => TestBed.inject(Router).serializeUrl(t as UrlTree);

  it('redirects to /login without a token (no server call)', () => {
    const validateSession = jasmine.createSpy();
    expect(path(run({ token: null, validateSession }))).toBe('/login');
    expect(validateSession).not.toHaveBeenCalled();
  });

  it('allows navigation when the server confirms the session', (done) => {
    (run({ token: 't', validateSession: () => of(true) }) as Observable<unknown>).subscribe((r) => {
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
      run({ token: 't', validateSession: () => of(false), clearSession }) as Observable<unknown>
    ).subscribe((r) => {
      expect(path(r)).toBe('/login');
      expect(clearSession).toHaveBeenCalled();
      done();
    });
  });
});
