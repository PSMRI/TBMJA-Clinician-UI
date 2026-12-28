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
import { ErrorHandler, Injectable, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { ErrorStateService } from './error-state.service';

/**
 * Replaces Angular's default ErrorHandler (MMU-UI's version just logs and rethrows).
 * Here uncaught errors are logged, then surfaced to the ErrorBoundary.
 * HTTP errors are already handled by the error interceptor, so they are only logged.
 *
 * Hook point: send `error` to Sentry/ELK/etc. inside `report()`.
 */
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private readonly state = inject(ErrorStateService);

  handleError(error: unknown): void {
    this.report(error);
    if (error instanceof HttpErrorResponse) return;
    // Chunk-load failures after a deploy are the one error a reload actually fixes.
    const message = this.messageOf(error);
    this.state.fatal({
      message: 'Something went wrong while displaying this page.',
      detail: environment.production ? undefined : message,
    });
  }

  private report(error: unknown): void {
    console.error('[GlobalErrorHandler]', error);
  }

  /** Errors are not always `Error` instances (Cornerstone rejects with plain objects). */
  private messageOf(error: unknown): string {
    if (error instanceof Error) return error.message;
    if (typeof error === 'string') return error;
    try {
      return JSON.stringify(error);
    } catch {
      return String(error);
    }
  }
}
