import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api.model';
import { ClinicalSpecialist, LoginResult } from '../models/user.model';
import { SessionStorageService } from 'Common-UI/v2/registrar/services/session-storage.service';

const KEY_TOKEN = 'authenticationToken';
const KEY_USER = 'loggedInDoctor';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly storage = inject(SessionStorageService);

  private readonly _user = signal<ClinicalSpecialist | null>(this.restoreUser());
  readonly user = this._user.asReadonly();
  readonly isLoggedIn = computed(() => !!this._user() && !!this.token);

  get token(): string | null {
    return this.storage.getItem(KEY_TOKEN);
  }

  login(userName: string, password: string): Observable<ApiResponse<LoginResult>> {
    return this.http
      .post<ApiResponse<LoginResult>>(`${environment.apiBaseUrl}user/userAuthenticate`, {
        userName,
        password,
      })
      .pipe(
        tap((res) => {
          if (res.statusCode === 200 && res.data) {
            this.storage.setItem(KEY_TOKEN, res.data.key);
            this.storage.setItem(KEY_USER, JSON.stringify(res.data.user));
            this._user.set(res.data.user);
          }
        }),
      );
  }

  /** Server-side check used by the route guard (mirrors MMU-UI's validateSessionKey). */
  validateSession(): Observable<boolean> {
    return this.http
      .post<ApiResponse<boolean>>(`${environment.apiBaseUrl}user/getLoginResponse`, {})
      .pipe(map((res) => res.statusCode === 200 && !!res.data));
  }

  logout(): Observable<unknown> {
    return this.http
      .post(`${environment.apiBaseUrl}user/userLogout`, {})
      .pipe(tap(() => this.clearSession()));
  }

  /** Wipes local session state without calling the server (expiry / forced logout). */
  clearSession(): void {
    this.storage.clear();
    this._user.set(null);
  }

  private restoreUser(): ClinicalSpecialist | null {
    try {
      const raw = this.storage.getItem(KEY_USER);
      return raw ? (JSON.parse(raw) as ClinicalSpecialist) : null;
    } catch {
      return null;
    }
  }
}
