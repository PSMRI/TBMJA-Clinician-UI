import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { toast } from 'ngx-sonner';
import {
  AssessmentPayload,
  Case,
  ImageAnnotation,
  NO_PHONE,
  OUTCOME_LABELS,
} from '../../core/models/case.model';
import { HasUnsavedChanges } from '../../core/guards/unsaved-changes.guard';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmationService } from '../../core/services/confirmation.service';
import { CollapsibleSectionComponent } from '../../shared/components/collapsible-section.component';
import { AssessmentFormComponent } from './assessment-form.component';
import { describeRouting } from './assessment-routing.util';
import { CasesService } from './cases.service';
import { SECTIONS, Section, sectionOf } from './sections';
import { ClinicalSummaryComponent } from './clinical-summary.component';
import { DiagnosticsComponent } from './diagnostics.component';
import { KnowledgeBaseService } from './knowledge-base.service';
import { PreviousVisitsComponent } from './previous-visits.component';
import { ZardButtonComponent } from 'Common-UI/v2/ui/button';

/**
 * Beneficiary screen (PRD): three collapsible sections - Clinical Summary,
 * Diagnostics & CXR viewer, Clinical Assessment Form. Everything above the form is read-only.
 */
@Component({
  selector: 'app-case-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    CollapsibleSectionComponent,
    ClinicalSummaryComponent,
    DiagnosticsComponent,
    AssessmentFormComponent,
    PreviousVisitsComponent,
    ZardButtonComponent,
  ],
  templateUrl: './case-detail.component.html',
})
export class CaseDetailComponent implements HasUnsavedChanges {
  /** Route param `:id`. */
  readonly id = input.required<string>();
  /** Route data: the list section this beneficiary was opened from (Back / post-submit return there). */
  readonly section = input<Section>('all');
  protected readonly def = computed(() => SECTIONS[sectionOf(this.section())]);

  private readonly service = inject(CasesService);
  private readonly kb = inject(KnowledgeBaseService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  private readonly form = viewChild(AssessmentFormComponent);

  protected readonly c = signal<Case | null>(null);
  protected readonly loadFailed = signal(false);
  protected readonly saving = signal(false);
  protected readonly savingAnnotations = signal(false);
  /** The viewer has marks / comments that are not saved yet. */
  protected readonly annotationsDirty = signal(false);

  protected readonly summaryOpen = signal(true);
  protected readonly diagnosticsOpen = signal(true);
  protected readonly formOpen = signal(false);

  protected readonly outcomeLabels = OUTCOME_LABELS;
  protected readonly showPhone = computed(() => !!this.c()?.phone && this.c()?.phone !== NO_PHONE);

  /** Label of the entry button (PRD: Start Assessment / Continue Draft / Review New Evidence). */
  protected readonly action = computed(() => {
    const c = this.c();
    if (!c || c.status === 'completed') return null;
    if (c.hasDraft) return 'Continue Draft';
    if (c.hasNewEvidence) return 'Review New Evidence';
    return 'Start Assessment';
  });

  constructor() {
    queueMicrotask(() => this.load());
  }

  protected load(): void {
    this.loadFailed.set(false);
    this.service.get(this.id()).subscribe({
      next: (c) => this.c.set(c),
      error: () => this.loadFailed.set(true),
    });
  }

  hasUnsavedChanges(): boolean {
    return !!this.form()?.hasUnsavedChanges() || this.annotationsDirty();
  }

  protected start(): void {
    this.formOpen.set(true);
    setTimeout(() =>
      document.getElementById('assessment')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  }

  protected closeForm(): void {
    this.formOpen.set(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected saveAnnotations(annotations: ImageAnnotation[]): void {
    const c = this.c();
    if (!c) return;
    this.savingAnnotations.set(true);
    this.service.saveAnnotations(c.id, annotations).subscribe({
      next: (saved) => {
        this.savingAnnotations.set(false);
        this.c.set({ ...c, annotations: saved });
        toast.success('Annotations saved');
      },
      error: () => {
        this.savingAnnotations.set(false);
        this.confirmation.alert('The annotations could not be saved. Please try again.', 'error');
      },
    });
  }

  protected saveDraft(payload: AssessmentPayload): void {
    const c = this.c();
    if (!c) return;
    this.saving.set(true);
    this.service.submit(c.id, { payload, draft: true }).subscribe({
      next: (res) => {
        this.saving.set(false);
        this.form()?.markSaved();
        this.c.set(res.case);
        toast.success('Draft saved');
      },
      error: () => this.saving.set(false),
    });
  }

  protected submit(payload: AssessmentPayload): void {
    const c = this.c();
    if (!c) return;
    this.confirmation
      .confirm(
        'Submit assessment?',
        `This submits ${c.name}'s clinical assessment. It cannot be edited afterwards.`,
        { okText: 'Submit' },
      )
      .subscribe((yes) => {
        if (!yes) return;
        this.saving.set(true);
        this.service.submit(c.id, { payload, draft: false }).subscribe({
          next: (res) => {
            this.saving.set(false);
            this.form()?.markSaved(); // so the unsaved-changes guard doesn't fire on the redirect below
            // New interpretations missing from the CDSS knowledge base get added (PRD). Best effort.
            if (payload.interpretationText)
              this.kb
                .contribute('cxr-interpretation', payload.interpretationText)
                .subscribe({ error: () => undefined });
            const routing = res.routing;
            toast.success(routing ? describeRouting(routing) : 'Assessment submitted');
            const done = routing?.status === 'completed';
            this.router.navigate([this.def().path], {
              queryParams: done ? { tab: 'completed' } : { tab: 'pending', type: 're-review' },
            });
          },
          error: () => {
            this.saving.set(false);
            this.confirmation.alert(
              'The assessment could not be submitted. Please try again.',
              'error',
            );
          },
        });
      });
  }
}
