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
import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { SessionStorageService } from 'Common-UI/v2/registrar/services/session-storage.service';
import { environment } from '../../../environments/environment';
import { isApiUrl } from '../http/api-url';
import { AuthService } from '../services/auth.service';

/**
 * Same request headers as MMU-UI's HttpInterceptorService, applied to our own APIs only:
 * `Authorization` (session token), JSON content type (unless FormData), `ServerAuthorization`
 * when a server key is stored, and cookies (`withCredentials`). In dev, also
 * `ngrok-skip-browser-warning` (see `environment.skipNgrokWarning`).
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiUrl(req.url)) return next(req);

  const token = inject(AuthService).token;
  const serverKey = inject(SessionStorageService).getItem('serverKey');
  let headers = req.headers;
  if (token) headers = headers.set('Authorization', token);
  if (serverKey) headers = headers.set('ServerAuthorization', serverKey);
  // Lets calls through an ngrok tunnel reach the API instead of its browser-warning page.
  if (environment.skipNgrokWarning) headers = headers.set('ngrok-skip-browser-warning', 'true');
  if (!(req.body instanceof FormData) && !headers.has('Content-Type')) {
    headers = headers.set('Content-Type', 'application/json');
  }
  return next(req.clone({ headers, withCredentials: true }));
};
