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
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ZardLoaderComponent } from 'Common-UI/v2/ui/loader';
import { SpinnerService } from '../../core/services/spinner.service';

@Component({
  selector: 'app-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ZardLoaderComponent],
  template: `
    @if (spinner.loading()) {
      <div
        class="fixed inset-0 z-[1000] grid place-items-center bg-white/50"
        role="status"
        aria-label="Loading"
      >
        <z-loader zSize="lg" />
      </div>
    }
  `,
})
export class SpinnerComponent {
  readonly spinner = inject(SpinnerService);
}
