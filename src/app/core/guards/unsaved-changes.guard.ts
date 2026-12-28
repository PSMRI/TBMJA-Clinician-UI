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
import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { Observable, of } from 'rxjs';
import { ConfirmationService } from '../services/confirmation.service';

/** Implemented by pages that can hold unsaved input. */
export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

/** Equivalent of MMU-UI's CanDeactivateGuardService, with a confirmation modal. */
export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (
  component,
): Observable<boolean> => {
  if (!component.hasUnsavedChanges()) return of(true);
  return inject(ConfirmationService).confirm(
    'Discard changes?',
    'You have unsaved changes in the assessment form. If you leave now they will be lost.',
    { okText: 'Discard', cancelText: 'Keep editing', variant: 'warning' },
  );
};
