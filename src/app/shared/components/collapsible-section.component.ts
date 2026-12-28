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
import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

/** PRD: Clinical Summary, Diagnostics and Assessment Form are collapsible sections. */
@Component({
  selector: 'app-collapsible-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="rounded-lg border bg-card">
      <h2>
        <button
          type="button"
          class="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
          [attr.aria-expanded]="open()"
          (click)="open.set(!open())"
        >
          <span class="text-base font-semibold">{{ title() }}</span>
          <span class="flex items-center gap-3 text-xs text-muted-foreground">
            <ng-content select="[slot=meta]" />
            <svg
              class="size-4 transition-transform"
              [class.rotate-180]="open()"
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fill-rule="evenodd"
                d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                clip-rule="evenodd"
              />
            </svg>
          </span>
        </button>
      </h2>
      @if (open() || keepAlive()) {
        <div class="border-t px-5 py-4" [hidden]="!open()"><ng-content /></div>
      }
    </section>
  `,
})
export class CollapsibleSectionComponent {
  readonly title = input.required<string>();
  readonly open = model(false);
  /** Keep content mounted (hidden) while collapsed - for forms, so typed input isn't lost. */
  readonly keepAlive = input(false);
}
