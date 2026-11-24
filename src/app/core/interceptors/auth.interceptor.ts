import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';

/**
 * Attaches the session token to every API request (MMU-UI: `Authorization`
 * header from sessionStorage, JSON content type unless the body is FormData).
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).token;
  let headers = req.headers;
  if (token) headers = headers.set('Authorization', token);
  if (!(req.body instanceof FormData) && !headers.has('Content-Type')) {
    headers = headers.set('Content-Type', 'application/json');
  }
  return next(req.clone({ headers }));
};
