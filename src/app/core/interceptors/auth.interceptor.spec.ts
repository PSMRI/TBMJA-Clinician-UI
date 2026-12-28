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
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    ctrl.verify();
    sessionStorage.clear();
  });

  it('adds Authorization, JSON content type and credentials to our APIs', () => {
    sessionStorage.setItem('key', 'tok-1');
    http.post(`${environment.apiBaseUrl}cases/list`, {}).subscribe();
    const req = ctrl.expectOne(`${environment.apiBaseUrl}cases/list`);
    expect(req.request.headers.get('Authorization')).toBe('tok-1');
    expect(req.request.headers.get('Content-Type')).toBe('application/json');
    expect(req.request.withCredentials).toBeTrue();
    req.flush({});
  });

  it('does the same for the Common-API (login / session endpoints)', () => {
    sessionStorage.setItem('key', 'tok-1');
    http.post(`${environment.authApiUrl}user/getLoginResponse`, {}).subscribe();
    const req = ctrl.expectOne(`${environment.authApiUrl}user/getLoginResponse`);
    expect(req.request.headers.get('Authorization')).toBe('tok-1');
    expect(req.request.withCredentials).toBeTrue();
    req.flush({});
  });

  it('sends no Authorization header before login', () => {
    http.post(`${environment.authApiUrl}user/userAuthenticate`, {}).subscribe();
    const req = ctrl.expectOne(`${environment.authApiUrl}user/userAuthenticate`);
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('adds ngrok-skip-browser-warning only when the environment asks for it', () => {
    http.post(`${environment.apiBaseUrl}cases/list`, {}).subscribe();
    const req = ctrl.expectOne(`${environment.apiBaseUrl}cases/list`);
    expect(req.request.headers.get('ngrok-skip-browser-warning')).toBe(
      environment.skipNgrokWarning ? 'true' : null,
    );
    req.flush({});
  });

  it('never leaks the token to other origins', () => {
    sessionStorage.setItem('key', 'tok-1');
    http.get('https://example.org/data.json').subscribe();
    const req = ctrl.expectOne('https://example.org/data.json');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    expect(req.request.withCredentials).toBeFalse();
    req.flush({});
  });
});
