import {
  HttpErrorResponse,
  HttpEvent,
  HttpInterceptorFn,
  HttpResponse,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { EMPTY, catchError, tap, throwError } from 'rxjs';
import { SESSION_EXPIRED_CODE } from '../models/api.model';
import { SessionTimeoutService } from '../services/session-timeout.service';
import { ErrorStateService } from '../error/error-state.service';

const isEnvelope = (b: unknown): b is { statusCode: number; errorMessage?: string } =>
  !!b && typeof b === 'object' && 'statusCode' in b;

/**
 * Central HTTP outcome handling:
 *  - 401, or HTTP 200 with envelope statusCode 5002  -> session expiry (once), request swallowed
 *  - 5xx / network failure                          -> reported to ErrorStateService (toast), error re-thrown
 *  - 4xx                                            -> re-thrown for the caller to show field-level messages
 *  - any successful authenticated call              -> restarts the idle-session timer
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionTimeoutService);
  const errors = inject(ErrorStateService);
  const isLogin = req.url.includes('userAuthenticate');

  return next(req).pipe(
    tap((event: HttpEvent<unknown>) => {
      if (!(event instanceof HttpResponse)) return;
      if (isEnvelope(event.body) && event.body.statusCode === SESSION_EXPIRED_CODE && !isLogin) {
        session.expire(event.body.errorMessage);
        throw new HttpErrorResponse({ status: 401, url: req.url, error: event.body });
      }
      if (isLogin && isEnvelope(event.body) && event.body.statusCode === 200) {
        session.reset();
      } else if (!isLogin) {
        session.touch();
      }
    }),
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse) {
        if (err.status === 401 && !isLogin) {
          session.expire('Unauthorized: your session has expired.');
          return EMPTY; // components never see session-expiry errors
        }
        if (err.status === 0 || err.status >= 500) {
          errors.notify(
            err.status === 0
              ? 'Cannot reach the server. Check your connection and try again.'
              : 'Something went wrong on the server. Please try again.',
          );
        }
      }
      return throwError(() => err);
    }),
  );
};
