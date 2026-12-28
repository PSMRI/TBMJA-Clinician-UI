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
import { Injectable, signal } from '@angular/core';
import { toast } from 'ngx-sonner';

export interface FatalError {
  message: string;
  detail?: string;
}

/**
 * Single place errors land:
 *  - `notify()`  -> non-blocking toast for small recoverable problems (API failures use ErrorDialogService instead)
 *  - `fatal()`   -> flips the ErrorBoundary into its fallback UI for unrecoverable render/runtime errors
 */
@Injectable({ providedIn: 'root' })
export class ErrorStateService {
  private readonly _fatal = signal<FatalError | null>(null);
  readonly fatalError = this._fatal.asReadonly();

  notify(message: string): void {
    toast.error(message);
  }

  fatal(error: FatalError): void {
    this._fatal.set(error);
  }

  clear(): void {
    this._fatal.set(null);
  }
}
