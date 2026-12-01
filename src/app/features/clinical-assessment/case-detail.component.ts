import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { apiErrorMessage } from '../../core/error/api-error';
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
import { describeResult, isCompleted } from './assessment-api.mapper';
import { DraftStatus } from './draft-status';
import { ListingContext } from './beneficiary-detail.mapper';
import { CasesService } from './cases.service';
import { SECTIONS, Section, sectionOf } from './sections';
import { ClinicalSummaryComponent } from './clinical-summary.component';
import { DiagnosticsComponent } from './diagnostics.component';
import { ZardButtonComponent } from 'Common-UI/v2/ui/button';
import { ZardFormImports } from 'Common-UI/v2/ui/form';
import { ZardSelectImports } from 'Common-UI/v2/ui/select';

/**
 * Beneficiary screen (PRD): three collapsible sections - Clinical Summary,
 * Diagnostics & CXR viewer, Clinical Assessment Form. Everything above the form is read-only.
 */
/** Value of the visit dropdown's "current assessment" entry. */
const CURRENT_VISIT = 'current';

const shortDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

@Component({
  selector: 'app-case-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    RouterLink,
    CollapsibleSectionComponent,
    ClinicalSummaryComponent,
    DiagnosticsComponent,
    AssessmentFormComponent,
    ZardButtonComponent,
    ZardFormImports,
    ZardSelectImports,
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
  private readonly confirmation = inject(ConfirmationService);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  private readonly form = viewChild(AssessmentFormComponent);

  protected readonly c = signal<Case | null>(null);
  protected readonly loadFailed = signal(false);
  protected readonly saving = signal(false);
  protected readonly reviewing = signal(false);

  /** Which visit the Clinical Assessment Form shows: the editable current one, or a submitted one by id. */
  protected readonly selectedVisit = signal<string>(CURRENT_VISIT);
  /** Submitted visits (oldest first) plus, for an open case, the current assessment. */
  protected readonly visitOptions = computed(() => {
    const c = this.c();
    if (!c) return [];
    const past = c.assessments.map((a, i) => {
      const outcome = a.outcome ? OUTCOME_LABELS[a.outcome] : '';
      const date = shortDate(a.submittedAt || a.assessmentDate);
      return {
        value: a.id,
        label: `Visit ${a.visitNo ?? i + 1} · ${date}${outcome ? ' · ' + outcome : ''}`,
      };
    });
    const current =
      c.status === 'pending'
        ? [
            {
              value: CURRENT_VISIT,
              label: `Visit ${c.assessments.length + 1} · ${c.hasDraft ? 'draft in progress' : 'new assessment'}`,
            },
          ]
        : [];
    return [...past, ...current];
  });
  /** The submitted visit being viewed (read-only), if one is selected. */
  protected readonly viewedVisit = computed(
    () => this.c()?.assessments.find((a) => a.id === this.selectedVisit()) ?? null,
  );
  /** Which message the assessment section shows: editable / needs-review / locked-other. */
  protected readonly lockState = computed(() => {
    const c = this.c();
    if (!c || c.status !== 'pending') return null;
    if (c.draftEditable) return 'editable' as const;
    return c.lock && !c.lock.mine ? ('locked-other' as const) : ('needs-review' as const);
  });
  /** State of the background draft save, shown under the form. */
  protected readonly draftStatus = signal<DraftStatus>({ state: 'idle' });
  private draftSub: Subscription | null = null;
  private submittedOk = false;
  protected readonly savingAnnotations = signal(false);
  /** The viewer has marks / comments that are not saved yet. */
  protected readonly annotationsDirty = signal(false);

  protected readonly summaryOpen = signal(true);
  protected readonly diagnosticsOpen = signal(true);
  protected readonly formOpen = signal(false);

  protected readonly outcomeLabels = OUTCOME_LABELS;
  protected readonly ageGender = computed(() => {
    const c = this.c();
    if (!c) return '';
    return [c.age === null ? 'Age not recorded' : `${c.age} yrs`, c.gender]
      .filter(Boolean)
      .join(' / ');
  });
  protected readonly area = computed(() =>
    [this.c()?.village, this.c()?.areaType].filter(Boolean).join(' · '),
  );
  protected readonly showPhone = computed(() => !!this.c()?.phone && this.c()?.phone !== NO_PHONE);

  /** Label of the entry button (PRD: Start Assessment / Continue Draft / Review New Evidence). */
  protected readonly action = computed(() => {
    const c = this.c();
    if (!c || c.status === 'completed') return null;
    if (c.hasDraft) return 'Continue Draft';
    if (c.hasNewEvidence) return 'Review New Evidence';
    return 'Start Assessment';
  });

  /** Set by the list card (router state) - the detail endpoint doesn't know status / date listed. */
  private readonly listing: ListingContext =
    ((history.state ?? {}) as { listing?: ListingContext }).listing ?? {};

  constructor() {
    queueMicrotask(() => this.load());
  }

  protected load(): void {
    this.loadFailed.set(false);
    this.service.get(this.id(), this.listing).subscribe({
      next: (c) => {
        this.c.set(c);
        // An open case starts on the editable current assessment; a completed one on its latest visit.
        const last = c.assessments.at(-1);
        this.selectedVisit.set(c.status === 'completed' && last ? last.id : CURRENT_VISIT);
      },
      error: (e) => {
        // HTTP errors already got a popup; this also surfaces a response the mapping could not read.
        console.error('Could not load the beneficiary', e);
        this.loadFailed.set(true);
      },
    });
  }

  hasUnsavedChanges(): boolean {
    return !!this.form()?.hasUnsavedChanges() || this.annotationsDirty();
  }

  protected start(): void {
    if (this.c()?.status === 'pending') this.selectedVisit.set(CURRENT_VISIT);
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
      error: () => this.savingAnnotations.set(false), // the error popup already explains why
    });
  }

  /**
   * Save draft button: stores what the form holds right now. A second press cancels a save that is
   * still in flight; nothing is saved once a submit is running or has succeeded.
   */
  protected saveDraft(payload: AssessmentPayload): void {
    const c = this.c();
    if (!c || this.saving() || this.submittedOk || !c.draftEditable) return;
    this.draftSub?.unsubscribe();
    this.draftStatus.set({ state: 'saving' });
    this.draftSub = this.service.saveDraft(c.id, payload).subscribe({
      next: (res) => {
        this.form()?.markSaved();
        this.draftStatus.set({ state: 'saved', at: new Date() });
        if (!res.draftEditable) this.setEditable(false); // the backend says this doctor can no longer edit
      },
      error: (err: unknown) => {
        // 409: the review lock is no longer this doctor's (expired, or taken by someone else).
        if (err instanceof HttpErrorResponse && err.status === 409) this.setEditable(false);
        this.draftStatus.set({ state: 'error', message: this.errorText(err) });
      },
    });
  }

  /** Flips the page between editable and read-only (buttons and fields follow). */
  private setEditable(editable: boolean): void {
    this.c.update((c) => (c ? { ...c, draftEditable: editable } : c));
  }

  /** "Review": take the review lock so this doctor may edit; the response says whether editing is now allowed. */
  protected takeReview(): void {
    const c = this.c();
    if (!c || this.reviewing()) return;
    this.reviewing.set(true);
    this.service.markInReview(c.id).subscribe({
      next: (res) => {
        this.reviewing.set(false);
        this.c.update((cur) =>
          cur
            ? {
                ...cur,
                draftEditable: res.draftEditable,
                lock: {
                  byDoctor: this.auth.user()?.fullName ?? null,
                  mine: true,
                  lockedUntil: cur.lock?.lockedUntil ?? null,
                },
              }
            : cur,
        );
        toast.success('Marked as in review');
      },
      error: () => this.reviewing.set(false), // e.g. 409 "already in review by Dr X": the popup says so
    });
  }

  private errorText(err: unknown): string {
    if (err instanceof HttpErrorResponse) return apiErrorMessage(err);
    return err instanceof Error && err.message ? err.message : 'Please try again.';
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
        this.draftSub?.unsubscribe(); // an in-flight draft save must not land after the submit
        this.saving.set(true);
        this.service.submitAssessment(c.id, payload).subscribe({
          next: (res) => {
            this.saving.set(false);
            this.submittedOk = true;
            this.form()?.markSaved(); // so the unsaved-changes guard doesn't fire on the redirect below
            toast.success(describeResult(res));
            this.router.navigate([this.def().path], {
              queryParams: isCompleted(res)
                ? { tab: 'completed' }
                : { tab: 'pending', type: 're-review' },
            });
          },
          error: () => this.saving.set(false), // the error popup already explains why
        });
      });
  }
}
