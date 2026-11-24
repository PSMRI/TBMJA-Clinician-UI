import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ADVICE_LABELS, CaseListItem, OUTCOME_LABELS } from '../../core/models/case.model';
import { FormsModule } from '@angular/forms';
import { ZardToggleGroupImports } from 'Common-UI/v2/ui/toggle-group';
import { CasesService } from '../clinical-assessment/cases.service';
import { DashboardData, DashboardFilters, Period, computeDashboard } from './dashboard.util';
import { SPLIT_COLORS, SPLIT_LABELS, SplitBarComponent, SplitBy } from './split-bar.component';
import { ZardButtonComponent } from 'Common-UI/v2/ui/button';
import { ZardFormImports } from 'Common-UI/v2/ui/form';
import { ZardSelectImports } from 'Common-UI/v2/ui/select';

/**
 * Clinical Assessment indicators (PRD "Dashboard"). Counts follow the Time Period and Village
 * filters and are limited to the specialist's mapped location (server-side scope).
 * Aggregation is done client-side from the line list for now; move to a server endpoint when
 * the dataset grows.
 */
@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    ZardToggleGroupImports,
    SplitBarComponent,
    ZardButtonComponent,
    ZardFormImports,
    ZardSelectImports,
  ],
  template: `
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p class="text-sm text-muted-foreground">
          Clinical Assessment indicators for your mapped location.
        </p>
      </div>
      <div class="flex gap-3">
        <z-form-field class="w-44">
          <z-form-label>Time period</z-form-label>
          <z-select
            class="w-full"
            aria-label="Time period"
            [zValue]="period()"
            (zSelectionChange)="period.set($any($event))"
          >
            @for (p of periods; track p.value) {
              <z-select-item [zValue]="p.value">{{ p.label }}</z-select-item>
            }
          </z-select>
        </z-form-field>
        <z-form-field class="w-44">
          <z-form-label>Village</z-form-label>
          <z-select
            class="w-full"
            aria-label="Village"
            [zValue]="village()"
            (zSelectionChange)="village.set($any($event))"
          >
            <z-select-item zValue="all">All villages</z-select-item>
            @for (v of villages(); track v) {
              <z-select-item [zValue]="v">{{ v }}</z-select-item>
            }
          </z-select>
        </z-form-field>
      </div>
    </div>

    @if (loadFailed()) {
      <div class="mt-6 rounded-lg border bg-card p-8 text-center" role="alert">
        <p class="text-sm text-muted-foreground">Couldn't load the dashboard.</p>
        <button type="button" z-button class="mt-3" (click)="load()">Retry</button>
      </div>
    } @else if (data(); as d) {
      <!-- Split control + legend -->
      <div class="mt-5 flex flex-wrap items-center justify-between gap-3">
        <z-toggle-group
          zType="single"
          aria-label="Split by"
          [ngModel]="split()"
          (ngModelChange)="split.set($any($event) || 'none')"
        >
          @for (o of splits; track o.value) {
            <z-toggle-group-item [zValue]="o.value">{{ o.label }}</z-toggle-group-item>
          }
        </z-toggle-group>
        <ul class="flex flex-wrap gap-4 text-xs text-muted-foreground" aria-label="Legend">
          @for (l of legend(); track l.label) {
            <li class="flex items-center gap-1.5">
              <span class="size-2.5 rounded-sm" [style.background]="l.color"></span>{{ l.label }}
            </li>
          }
        </ul>
      </div>

      <!-- Headline numbers -->
      <div class="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        @for (k of kpis(d); track k.title) {
          <article class="rounded-lg border bg-card p-5">
            <h2 class="text-sm font-medium text-muted-foreground">{{ k.title }}</h2>
            <p class="mt-1 text-3xl font-semibold tabular-nums">{{ k.n }}</p>
            <p class="mb-3 h-4 text-xs text-muted-foreground">{{ k.sub }}</p>
            <app-split-bar [b]="k.b" [by]="split()" [widthPct]="k.width" />
          </article>
        }
      </div>

      <div class="mt-4 grid gap-4 lg:grid-cols-2">
        <section class="rounded-lg border bg-card p-5">
          <h2 class="text-sm font-medium text-muted-foreground">Clinical outcome</h2>
          <p class="text-xs text-muted-foreground">
            Share of assessed cases by outcome ({{ outcomeTotal(d) }} total)
          </p>
          <ul class="mt-4 grid gap-4">
            @for (o of d.outcomes; track o.outcome) {
              <li>
                <div class="mb-1 flex items-baseline justify-between text-sm">
                  <span>{{ outcomeLabels[o.outcome] }}</span>
                  <span class="tabular-nums"
                    ><span class="font-semibold">{{ pct(o.pct) }}</span>
                    <span class="text-muted-foreground"> · {{ o.n }}</span></span
                  >
                </div>
                <app-split-bar [b]="o.breakdown" [by]="split()" [widthPct]="o.pct ?? 0" />
              </li>
            }
          </ul>
        </section>

        <section class="rounded-lg border bg-card p-5">
          <h2 class="text-sm font-medium text-muted-foreground">Recommended advice</h2>
          <p class="text-xs text-muted-foreground">
            {{ d.anyAdvice.n }} cases ({{ pct(d.anyAdvice.pct) }}) have at least one next step
          </p>
          <ul class="mt-4 grid gap-4">
            @for (a of d.advice; track a.advice) {
              <li>
                <div class="mb-1 flex items-baseline justify-between text-sm">
                  <span>{{ adviceLabels[a.advice] }}</span>
                  <span class="tabular-nums"
                    ><span class="font-semibold">{{ a.n }}</span>
                    <span class="text-muted-foreground"> · {{ pct(a.pct) }}</span></span
                  >
                </div>
                <app-split-bar [b]="a.breakdown" [by]="split()" [widthPct]="a.pct ?? 0" />
              </li>
            }
          </ul>
        </section>
      </div>

      <section class="mt-4 rounded-lg border bg-card p-5">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 class="text-sm font-medium text-muted-foreground">CXR image reviewed</h2>
            <p class="text-xs text-muted-foreground">
              {{ d.cxrReviewed.reviewed }} of {{ d.cxrReviewed.available }} available images
            </p>
          </div>
          <p class="text-3xl font-semibold tabular-nums">{{ pct(d.cxrReviewed.pct) }}</p>
        </div>
        <ul class="mt-4 grid gap-3 md:grid-cols-2">
          @for (v of d.cxrReviewed.byVillage; track v.village) {
            <li>
              <div class="mb-1 flex justify-between text-sm">
                <span>{{ v.village }}</span>
                <span class="tabular-nums text-muted-foreground"
                  >{{ v.reviewed }}/{{ v.available }} ·
                  <span class="font-semibold text-foreground">{{ pct(v.pct) }}</span></span
                >
              </div>
              <div class="h-3 w-full rounded-full bg-muted">
                <div
                  class="h-full rounded-full bg-primary"
                  [style.width.%]="v.pct ?? 0"
                  [title]="v.village + ': ' + pct(v.pct)"
                ></div>
              </div>
            </li>
          } @empty {
            <li class="text-sm text-muted-foreground">No CXR images in this selection</li>
          }
        </ul>
      </section>
    } @else {
      <div class="mt-6 rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground">
        Loading dashboard…
      </div>
    }
  `,
})
export class DashboardComponent {
  private readonly service = inject(CasesService);

  protected readonly rows = signal<CaseListItem[] | null>(null);
  protected readonly loadFailed = signal(false);
  protected readonly period = signal<Period>('all');
  protected readonly village = signal('all');

  protected readonly split = signal<SplitBy>('none');
  protected readonly splits: { value: SplitBy; label: string }[] = [
    { value: 'none', label: 'Total' },
    { value: 'sex', label: 'By sex' },
    { value: 'age', label: 'By age' },
    { value: 'pregnant', label: 'By pregnancy' },
  ];
  protected readonly legend = computed(() =>
    SPLIT_LABELS[this.split()].map((label, i) => ({ label, color: SPLIT_COLORS[i] })),
  );

  protected readonly outcomeLabels = OUTCOME_LABELS;
  protected readonly adviceLabels = ADVICE_LABELS;
  protected readonly periods: { value: Period; label: string }[] = [
    { value: 'all', label: 'All time' },
    { value: 'today', label: 'Today' },
    { value: '7d', label: 'Last 7 days' },
    { value: '30d', label: 'Last 30 days' },
  ];

  protected readonly villages = computed(() =>
    [...new Set((this.rows() ?? []).map((r) => r.village))].sort(),
  );
  private readonly filters = computed<DashboardFilters>(() => ({
    period: this.period(),
    village: this.village(),
  }));
  protected readonly data = computed(() => {
    const rows = this.rows();
    return rows ? computeDashboard(rows, this.filters()) : null;
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loadFailed.set(false);
    this.rows.set(null);
    this.service
      .list()
      .subscribe({ next: (r) => this.rows.set(r), error: () => this.loadFailed.set(true) });
  }

  protected kpis(d: DashboardData) {
    const total = d.referred.n || 1;
    const w = (n: number) => (n / total) * 100;
    return [
      {
        title: 'Referred',
        n: d.referred.n,
        sub: 'For clinical assessment',
        b: d.referred.breakdown,
        width: 100,
      },
      {
        title: 'Assessed',
        n: d.assessed.n,
        sub: `${this.pct(d.assessed.pct)} of referred`,
        b: d.assessed.breakdown,
        width: w(d.assessed.n),
      },
      {
        title: 'Pending: initial',
        n: d.pendingInitial.n,
        sub: 'Awaiting first assessment',
        b: d.pendingInitial.breakdown,
        width: w(d.pendingInitial.n),
      },
      {
        title: 'Pending: re-review',
        n: d.pendingReReview.n,
        sub: 'New evidence to review',
        b: d.pendingReReview.breakdown,
        width: w(d.pendingReReview.n),
      },
    ];
  }

  protected outcomeTotal(d: DashboardData): number {
    return d.outcomes.reduce((a, o) => a + o.n, 0);
  }

  protected pct(v: number | null): string {
    return v === null ? '–' : `${v}%`;
  }
}
