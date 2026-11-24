import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ADVICE_LABELS, AssessmentRecord } from '../../core/models/case.model';

interface VisitView {
  n: number;
  date: string;
  interpretation: string;
  notes: string;
  advice: string;
}

/** PRD: "Results of Previous Visits Interpretations" - read-only, filled values only, no blanks. */
@Component({
  selector: 'app-previous-visits',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe],
  template: `
    @if (visits().length) {
      <h3 class="text-sm font-semibold">Results of previous visits</h3>
      <ol class="mt-2 grid gap-2">
        @for (v of visits(); track v.n) {
          <li class="rounded-md border bg-muted/40 p-3 text-sm">
            <p class="text-xs font-medium text-muted-foreground">
              Visit {{ v.n }} · {{ v.date | date: 'dd MMM yyyy' }}
            </p>
            @if (v.interpretation) {
              <p class="mt-1">
                <span class="text-muted-foreground">Clinical interpretation of CXR: </span
                >{{ v.interpretation }}
              </p>
            }
            @if (v.notes) {
              <p class="mt-1">
                <span class="text-muted-foreground">Clinical assessment notes: </span>{{ v.notes }}
              </p>
            }
            @if (v.advice) {
              <p class="mt-1">
                <span class="text-muted-foreground">Recommended next steps: </span>{{ v.advice }}
              </p>
            }
          </li>
        }
      </ol>
    }
  `,
})
export class PreviousVisitsComponent {
  readonly assessments = input.required<AssessmentRecord[]>();

  protected readonly visits = computed<VisitView[]>(() =>
    this.assessments()
      .map((a, i) => ({
        n: i + 1,
        date: a.submittedAt,
        interpretation: [...a.interpretationOptions, a.interpretationText.trim()]
          .filter(Boolean)
          .join('; '),
        notes: a.notes.trim(),
        advice: [...a.advice.map((x) => ADVICE_LABELS[x]), a.otherInvestigationDetails.trim()]
          .filter(Boolean)
          .join('; '),
      }))
      .filter((v) => v.interpretation || v.notes || v.advice),
  );
}
