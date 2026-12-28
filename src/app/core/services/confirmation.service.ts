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
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ZardDialogService } from 'Common-UI/v2/ui/dialog';

export type DialogVariant = 'info' | 'success' | 'warning' | 'error';

/**
 * confirm / alert modals - a thin, promise-free wrapper over Common-UI's ZardDialogService, so
 * dialogs look and behave like every other AMRIT app (MMU-UI's ConfirmationService does the same).
 */
@Injectable({ providedIn: 'root' })
export class ConfirmationService {
  private readonly dialog = inject(ZardDialogService);

  /** Yes/No question. Emits true when the user confirms, false on cancel. */
  confirm(
    title: string,
    message: string,
    options: { okText?: string; cancelText?: string; variant?: DialogVariant } = {},
  ): Observable<boolean> {
    return this.open(title, message, {
      okText: options.okText ?? 'Confirm',
      cancelText: options.cancelText ?? 'Cancel',
      variant: options.variant ?? 'info',
    });
  }

  /** Single-button notice. Variant controls the header accent (info / success / error). */
  alert(
    message: string,
    variant: DialogVariant = 'info',
    title?: string,
    okText = 'OK',
  ): Observable<boolean> {
    return this.open(title ?? variant.charAt(0).toUpperCase() + variant.slice(1), message, {
      okText,
      cancelText: null,
      variant,
    });
  }

  closeAll(): void {
    this.dialog.closeAll();
  }

  private open(
    title: string,
    message: string,
    o: { okText: string; cancelText: string | null; variant: DialogVariant },
  ): Observable<boolean> {
    const ref = this.dialog.create<unknown, unknown>({
      zTitle: title,
      zDescription: message,
      zContent: '',
      zOkText: o.okText,
      zCancelText: o.cancelText,
      zOkDestructive: o.variant === 'error',
      zStatus: o.variant === 'warning' ? undefined : o.variant,
      zWidth: '420px',
      // Not dismissible by backdrop / X: a confirmation must be answered explicitly.
      zClosable: false,
      zMaskClosable: false,
      // The dialog only accepts object results from the OK callback.
      zOnOk: () => ({ confirmed: true }),
      zOnCancel: () => undefined,
    });
    ref.disableClose = true;
    return new Observable<boolean>((sub) => {
      const s = ref.afterClosed().subscribe((r) => {
        sub.next((r as { confirmed?: boolean } | undefined)?.confirmed === true);
        sub.complete();
      });
      return () => s.unsubscribe();
    });
  }
}
