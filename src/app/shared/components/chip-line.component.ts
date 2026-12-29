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
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';

/** Room kept for the "+N" tag, and the gap between chips (px). */
const MORE_WIDTH = 44;
const GAP = 6;

/**
 * Selected values on a single line: as many chips as fit, then "+N". Laid over a multi-select's
 * trigger (whose own wrapping chips are hidden), so clicks must pass through it.
 */
@Component({
  selector: 'app-chip-line',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pointer-events-none flex min-w-0 items-center gap-1.5 overflow-hidden text-sm' },
  template: `
    @for (label of labels().slice(0, shown()); track label) {
      <span class="min-w-0 truncate rounded-md bg-secondary px-2 py-0.5 text-xs font-medium">{{
        label
      }}</span>
    } @empty {
      <span class="truncate text-muted-foreground">{{ placeholder() }}</span>
    }
    @if (labels().length > shown()) {
      <span class="shrink-0 rounded-md bg-secondary px-2 py-0.5 text-xs font-medium"
        >+{{ labels().length - shown() }}</span
      >
    }
    <!-- Never seen: every chip at its full width, to work out how many fit. -->
    <span #sizes class="invisible absolute top-0 left-0 flex" aria-hidden="true">
      @for (label of labels(); track label) {
        <span class="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium whitespace-nowrap">{{
          label
        }}</span>
      }
    </span>
  `,
})
export class ChipLineComponent {
  readonly labels = input.required<string[]>();
  readonly placeholder = input('Select');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly sizes = viewChild.required<ElementRef<HTMLElement>>('sizes');
  private readonly width = signal(0);
  protected readonly shown = signal(1);

  constructor() {
    const observer = new ResizeObserver(() => this.width.set(this.host.clientWidth));
    inject(DestroyRef).onDestroy(() => observer.disconnect());
    afterNextRender(() => observer.observe(this.host));
    afterRenderEffect(() => {
      const total = this.labels().length;
      const room = this.width();
      const widths = [...this.sizes().nativeElement.children].map(
        (c) => (c as HTMLElement).offsetWidth,
      );
      let used = 0;
      let fit = 0;
      while (fit < total) {
        used += widths[fit] + (fit ? GAP : 0);
        if (used + (fit < total - 1 ? MORE_WIDTH : 0) > room) break;
        fit++;
      }
      this.shown.set(Math.max(fit, 1)); // the first chip always shows, cut short if need be
    });
  }
}
