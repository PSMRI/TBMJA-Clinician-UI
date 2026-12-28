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
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Breakdown } from './dashboard.util';

export type SplitBy = 'none' | 'sex' | 'age' | 'pregnant';

/** Fixed hue order (never cycled): blue, teal, amber. Legend + tooltips carry identity too. */
export const SPLIT_COLORS = ['#0277bd', '#2a9d8f', '#e9a23b'];

export const SPLIT_LABELS: Record<SplitBy, string[]> = {
  none: [],
  sex: ['Male', 'Female', 'Transgender'],
  age: ['Children (<15)', 'Adult (15-59)', 'Elder (60 and above)'],
  pregnant: ['Pregnant', 'Not pregnant'],
};

/**
 * A single horizontal bar whose length is `widthPct` of the track, optionally split into
 * segments by Sex / Age / Pregnancy (the PRD breakdowns).
 */
@Component({
  selector: 'app-split-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="h-3 w-full rounded-full bg-muted" role="img" [attr.aria-label]="label()">
      <div class="flex h-full gap-0.5" [style.width.%]="widthPct()" [title]="label()">
        @for (s of segments(); track s.label) {
          @if (s.value > 0) {
            <div
              class="h-full first:rounded-l-full last:rounded-r-full"
              [style.flex]="s.value + ' 1 0'"
              [style.background]="s.color"
              [title]="s.label + ': ' + s.value"
            ></div>
          }
        }
      </div>
    </div>
  `,
})
export class SplitBarComponent {
  readonly b = input.required<Breakdown>();
  readonly by = input<SplitBy>('none');
  /** Length of the filled part, 0-100. */
  readonly widthPct = input(100);

  protected readonly segments = computed(() => {
    const b = this.b();
    const by = this.by();
    const values =
      by === 'sex'
        ? [b.sex.male, b.sex.female, b.sex.transgender]
        : by === 'age'
          ? [b.age.children, b.age.adults, b.age.elderly]
          : by === 'pregnant'
            ? [b.pregnant.yes, b.pregnant.no]
            : [b.sex.male + b.sex.female + b.sex.transgender + b.sex.unknown];
    const labels = by === 'none' ? ['All'] : SPLIT_LABELS[by];
    return values.map((value, i) => ({
      value,
      label: labels[i].replace(/\s*\(.*\)$/, ''),
      color: by === 'none' ? SPLIT_COLORS[0] : SPLIT_COLORS[i],
    }));
  });

  protected readonly label = computed(() =>
    this.segments()
      .map((s) => `${s.label} ${s.value}`)
      .join(', '),
  );
}
