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
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { loginUrlTree } from '../auth/return-url';
import { AuthService } from './auth.service';
import { ConfirmationService } from './confirmation.service';
import { SKIP_ERROR_DIALOG } from '../http/api-url';

/**
 * Idle-session handling (MMU-UI keeps this inside its interceptor).
 *
 * The timer restarts after every successful authenticated API call. When it
 * fires the doctor is asked whether they need more time; "Stay signed in"
 * extends the server session, anything else logs out.
 */
@Injectable({ providedIn: 'root' })
export class SessionTimeoutService {
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly confirmation = inject(ConfirmationService);

  private timer: ReturnType<typeof setTimeout> | null = null;
  private expiring = false;

  /** Restart the idle countdown. No-op while logged out. */
  touch(): void {
    this.stop();
    if (!this.auth.token || this.expiring) return;
    this.timer = setTimeout(() => this.warn(), environment.sessionWarnAfterMs);
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /**
   * Single entry point for "session is gone" (401, envelope 5002, user timed out).
   * Guarded so a burst of failing requests shows one dialog, not ten.
   */
  expire(message = 'Your session has expired. Please sign in again.'): void {
    if (this.expiring) return;
    this.expiring = true;
    this.stop();
    this.confirmation.closeAll();
    this.auth.clearSession();
    // The page being left, or the one still being opened (the session check can fail mid-navigation).
    const page = this.router.getCurrentNavigation()?.extractedUrl.toString() ?? this.router.url;
    this.router.navigateByUrl(loginUrlTree(this.router, page)).then(() => {
      this.confirmation.alert(message, 'error', 'Session expired').subscribe(() => {
        this.expiring = false;
      });
    });
  }

  /** Called after a successful login so a previous expiry doesn't block the next one. */
  reset(): void {
    this.expiring = false;
    this.touch();
  }

  private warn(): void {
    if (!this.auth.token || this.expiring) return;
    this.confirmation
      .confirm(
        'Session about to expire',
        'You have been inactive for a while. Do you need more time?',
        { okText: 'Stay signed in', cancelText: 'Sign out', variant: 'warning' },
      )
      .subscribe((stay) => {
        if (!stay) return this.expire('You were signed out due to inactivity.');
        this.http
          .post(environment.extendSessionUrl, {}, { headers: { [SKIP_ERROR_DIALOG]: '1' } })
          .pipe(catchError(() => of(null)))
          .subscribe(() => this.touch());
      });
  }
}
