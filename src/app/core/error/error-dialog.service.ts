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
import { ConfirmationService } from '../services/confirmation.service';

/**
 * Error popups for failed API calls. One dialog at a time: further, different messages wait in line
 * (a page that fires several requests which all fail shows each reason once, in turn), and a message
 * that is already showing or waiting is not repeated.
 */
@Injectable({ providedIn: 'root' })
export class ErrorDialogService {
  private readonly confirmation = inject(ConfirmationService);
  private readonly queue: { title: string; message: string }[] = [];
  private showing: string | null = null;

  show(message: string, title = 'Something went wrong'): void {
    if (message === this.showing || this.queue.some((q) => q.message === message)) return;
    this.queue.push({ title, message });
    this.next();
  }

  private next(): void {
    if (this.showing !== null) return;
    const item = this.queue.shift();
    if (!item) return;
    this.showing = item.message;
    this.confirmation.alert(item.message, 'error', item.title).subscribe({
      complete: () => {
        this.showing = null;
        this.next();
      },
    });
  }
}
