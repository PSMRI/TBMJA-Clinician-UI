import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CaseListItem, NO_PHONE } from '../../core/models/case.model';
import { ChipTone, StatusChipComponent } from '../../shared/components/status-chip.component';

/** Beneficiary card in the line listing (PRD "Beneficiary card"). All values are read-only. */
@Component({
  selector: 'app-case-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DatePipe, StatusChipComponent],
  template: `
    <a
      [routerLink]="[basePath(), item().id]"
      class="block rounded-lg border bg-card p-4 shadow-sm transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
    >
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p class="text-base font-semibold leading-tight">{{ item().name }}</p>
          <p class="text-sm text-muted-foreground">{{ item().age }} yrs / {{ item().gender }}</p>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          @if (item().hasDraft) {
            <span class="rounded-full bg-accent px-2 py-0.5 text-xs font-medium">Draft</span>
          }
          @if (item().hasNewEvidence) {
            <span class="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning"
              >New evidence</span
            >
          }
        </div>
      </div>

      <dl class="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <dt class="mr-1 inline text-muted-foreground">AMRIT ID:</dt>
          <dd class="inline">{{ item().amritId }}</dd>
        </div>
        @if (item().nikshayId) {
          <div>
            <dt class="mr-1 inline text-muted-foreground">Nikshay ID:</dt>
            <dd class="inline">{{ item().nikshayId }}</dd>
          </div>
        }
        <div>
          <dt class="mr-1 inline text-muted-foreground">{{ item().guardianRelation }}:</dt>
          <dd class="inline">{{ item().guardianName }}</dd>
        </div>
        @if (showPhone()) {
          <div>
            <dt class="mr-1 inline text-muted-foreground">Phone:</dt>
            <dd class="inline">{{ item().phone }}</dd>
          </div>
        }
        <div>
          <dt class="mr-1 inline text-muted-foreground">Area:</dt>
          <dd class="inline">{{ item().village }} · {{ item().areaType }}</dd>
        </div>
        <div>
          <dt class="mr-1 inline text-muted-foreground">Listed:</dt>
          <dd class="inline">{{ item().listedOn | date: 'dd MMM yyyy' }}</dd>
        </div>
      </dl>

      <div class="mt-3 flex flex-wrap gap-2">
        <app-status-chip label="TB Symptoms" [value]="symptoms().text" [tone]="symptoms().tone" />
        <app-status-chip label="CXR" [value]="cxr().text" [tone]="cxr().tone" />
        <app-status-chip label="NAAT" [value]="naat().text" [tone]="naat().tone" />
      </div>
    </a>
  `,
})
export class CaseCardComponent {
  readonly item = input.required<CaseListItem>();
  /** List section the card belongs to, so opening it stays inside that section. */
  readonly basePath = input('/clinical-assessment');

  /** PRD: hide the number when the backend default 9999999999 is stored. */
  protected readonly showPhone = computed(
    () => !!this.item().phone && this.item().phone !== NO_PHONE,
  );

  protected readonly symptoms = computed<{ text: string; tone: ChipTone }>(() =>
    this.item().tbSymptomStatus === 'symptomatic'
      ? { text: 'Symptomatic', tone: 'danger' }
      : { text: 'Asymptomatic', tone: 'success' },
  );
  protected readonly cxr = computed<{ text: string; tone: ChipTone }>(() => {
    switch (this.item().cxrStatus) {
      case 'abnormal':
        return { text: 'Abnormal', tone: 'danger' };
      case 'normal':
        return { text: 'Normal', tone: 'success' };
      default:
        return { text: 'Not done', tone: 'muted' };
    }
  });
  protected readonly naat = computed<{ text: string; tone: ChipTone }>(() => {
    switch (this.item().naatStatus) {
      case 'positive':
        return { text: 'Positive', tone: 'danger' };
      case 'negative':
        return { text: 'Negative', tone: 'success' };
      default:
        return { text: 'Not done', tone: 'muted' };
    }
  });
}
