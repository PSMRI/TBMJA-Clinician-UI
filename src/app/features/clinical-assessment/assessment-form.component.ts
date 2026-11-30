import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import {
  ADVICE_LABELS,
  Advice,
  AssessmentPayload,
  Case,
  OUTCOME_LABELS,
  Outcome,
  QUALITY_INADEQUATE_REMARK,
} from '../../core/models/case.model';
import { ClinicalSpecialist } from '../../core/models/user.model';
import { ZardButtonComponent } from 'Common-UI/v2/ui/button';
import { ZardCheckboxComponent } from 'Common-UI/v2/ui/checkbox';
import { ZardFormImports } from 'Common-UI/v2/ui/form';
import { ZardInputDirective } from 'Common-UI/v2/ui/input';
import { ZardRadioComponent } from 'Common-UI/v2/ui/radio';
import { ZardRadioGroupComponent } from 'Common-UI/v2/ui/radio-group';
import { ZardSelectImports } from 'Common-UI/v2/ui/select';
import { DraftStatus } from './draft-status';
import { ConfirmationService } from '../../core/services/confirmation.service';
import { AssistedTextareaComponent } from '../../shared/components/assisted-textarea.component';
import { KnowledgeBaseService } from './knowledge-base.service';
import { PreviousVisitsComponent } from './previous-visits.component';

/**
 * PRD note: Section 2 is enabled only when a CXR is available, but cases listed because a CXR
 * could not be done (pregnancy, children 3-14, ...) must still be assessable. With this `false`
 * only the CXR-specific fields (quality, interpretation) are disabled for them; set `true` to
 * follow the PRD text literally (whole section locked without a CXR). Confirm with product.
 */
const REQUIRE_CXR_FOR_ASSESSMENT = false;

const localIso = (d = new Date()): string => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

/** PRD: at least one interpretation option or free text. */
const interpretationRequired = (g: AbstractControl): ValidationErrors | null => {
  const options = g.get('options')?.value as string[] | undefined;
  const text = ((g.get('text')?.value as string | undefined) ?? '').trim();
  return options?.length || text ? null : { required: true };
};

/** PRD: Alpha-numeric. Basic punctuation/spaces are allowed so ordinary sentences can be entered. */
const REMARKS_PATTERN = /^[A-Za-z0-9 .,\-/()\n]*$/;

@Component({
  selector: 'app-assessment-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    AssistedTextareaComponent,
    PreviousVisitsComponent,
    ZardButtonComponent,
    ZardCheckboxComponent,
    ZardFormImports,
    ZardInputDirective,
    ZardRadioComponent,
    ZardRadioGroupComponent,
    ZardSelectImports,
  ],
  templateUrl: './assessment-form.component.html',
})
export class AssessmentFormComponent implements OnInit {
  readonly case = input.required<Case>();
  readonly specialist = input.required<ClinicalSpecialist>();
  readonly saving = input(false);
  /**
   * May the doctor edit now? (the backend's `draftEditable`: they hold the review lock and the case
   * is open). When false the whole form is read-only and Save draft / Submit are disabled.
   */
  readonly editable = input(true);

  /** Final submit (validated). */
  readonly submitted = output<AssessmentPayload>();
  /** The doctor pressed Save draft: store what is filled in so far (not validated, no routing). */
  readonly saveDraft = output<AssessmentPayload>();
  /** State of the background draft save, shown next to the buttons. */
  readonly draftStatus = input<DraftStatus>({ state: 'idle' });
  /** User confirmed Cancel -> page returns to the summary. */
  readonly closed = output<void>();

  private readonly confirmation = inject(ConfirmationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly kb = inject(KnowledgeBaseService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly interpretationTerms = toSignal(this.kb.terms('cxr-interpretation'), {
    initialValue: [] as string[],
  });
  protected readonly assessmentTerms = toSignal(this.kb.terms('assessment-terms'), {
    initialValue: [] as string[],
  });

  protected readonly outcomes = (Object.keys(OUTCOME_LABELS) as Outcome[]).map((value) => ({
    value,
    label: OUTCOME_LABELS[value],
  }));
  protected readonly adviceOptions = (Object.keys(ADVICE_LABELS) as Advice[]).map((value) => ({
    value,
    label: ADVICE_LABELS[value],
  }));

  protected readonly form = this.fb.group({
    assessmentDate: [localIso(), [Validators.required, (c: AbstractControl) => this.dateErrors(c)]],
    cxrQualityAdequate: [true as boolean | null],
    interpretation: this.fb.group(
      {
        options: [[] as string[]],
        text: ['', Validators.maxLength(500)],
      },
      { validators: interpretationRequired },
    ),
    notes: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(1000)]],
    outcome: [null as Outcome | null, Validators.required],
    advice: [[] as Advice[], Validators.required],
    otherDetails: ['', [Validators.required, Validators.maxLength(200)]],
    remarks: ['', [Validators.maxLength(200), Validators.pattern(REMARKS_PATTERN)]],
  });

  protected readonly draftError = computed(() => {
    const d = this.draftStatus();
    return d.state === 'error' ? d.message : '';
  });

  protected readonly today = localIso();
  /** Assessment cannot pre-date the latest of TB screening, CXR and NAAT dates (PRD). */
  protected readonly minDate = computed(() => {
    const c = this.case();
    return (
      [c.summary.tbScreeningDate, c.diagnostics.cxr.date, c.diagnostics.naat.date]
        .filter((d): d is string => !!d)
        .sort()
        .pop() ?? ''
    );
  });

  protected readonly qualityInadequate = computed(
    () => this.case().cxrAvailable && this.qualityValue() === false,
  );
  protected readonly cxrMissing = computed(() => !this.case().cxrAvailable);

  private qualityValue = toSignal(this.form.controls.cxrQualityAdequate.valueChanges, {
    initialValue: true as boolean | null,
  });
  protected readonly outcomeValue = toSignal(this.form.controls.outcome.valueChanges, {
    initialValue: null as Outcome | null,
  });

  private initial = '';
  /** Edited since the last successful save. */
  protected readonly unsaved = signal(false);

  constructor() {
    // Read-only (no review lock / not mine / completed): the whole form is disabled.
    effect(() => {
      const ok = this.editable();
      untracked(() => {
        if (ok) {
          this.form.enable({ emitEvent: false });
          this.syncState(); // re-apply the PRD dependency rules
        } else {
          this.form.disable({ emitEvent: false });
        }
      });
    });
  }

  ngOnInit(): void {
    const draft = this.case().draft;
    if (draft) {
      this.form.patchValue({
        assessmentDate: draft.assessmentDate,
        cxrQualityAdequate: draft.cxrQualityAdequate ?? true,
        interpretation: { options: draft.interpretationOptions, text: draft.interpretationText },
        notes: draft.notes,
        outcome: draft.outcome,
        advice: draft.advice,
        otherDetails: draft.otherInvestigationDetails,
        remarks: draft.remarks,
      });
    }
    this.syncState();
    this.initial = JSON.stringify(this.form.getRawValue());
    this.form.markAsPristine();

    const f = this.form.controls;
    const resync = () => this.syncState();
    f.cxrQualityAdequate.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(resync);
    f.outcome.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(resync);
    f.advice.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(resync);

    // Drafts are saved only by the Save draft button. This just tracks "edited since the last save"
    // so the status line can say "Unsaved changes". Setup / rule updates use emitEvent:false, so
    // only real edits (and Cancel's reset, handled there) reach here.
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.unsaved.set(true));
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty;
  }

  /** Called by the page after a successful draft save so leaving doesn't prompt. */
  markSaved(): void {
    this.unsaved.set(false);
    this.form.markAsPristine();
    this.initial = JSON.stringify(this.form.getRawValue());
  }

  protected toggle<T>(control: FormControl<T[]>, value: T): void {
    const cur = control.value;
    control.setValue(cur.includes(value) ? cur.filter((x) => x !== value) : [...cur, value]);
    control.markAsDirty();
    control.markAsTouched();
  }

  protected err(path: string): string | null {
    const c = this.form.get(path);
    if (!c || c.enabled === false || !(c.touched || c.dirty) || !c.errors) return null;
    const e = c.errors;
    if (e['required'])
      return path === 'interpretation'
        ? 'Select an interpretation or enter free text.'
        : 'This field is required.';
    if (e['minlength']) return `Enter at least ${e['minlength'].requiredLength} characters.`;
    if (e['maxlength']) return `Maximum ${e['maxlength'].requiredLength} characters.`;
    if (e['pattern']) return 'Use letters, numbers, spaces and basic punctuation (. , - / ) only.';
    if (e['future']) return 'Assessment date cannot be in the future.';
    if (e['beforeEvidence'])
      return `Assessment date cannot be before the latest test/screening date (${this.minDate()}).`;
    return 'Invalid value.';
  }

  /** The Save draft button: save what is there right now (no validation). */
  protected onSaveDraft(): void {
    if (!this.editable()) return;
    this.saveDraft.emit(this.payload());
  }

  protected submit(): void {
    if (!this.editable()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.submitted.emit(this.payload());
  }

  protected cancel(): void {
    this.confirmation
      .confirm('Cancel assessment', 'Are you sure?', {
        okText: 'Yes',
        cancelText: 'No',
        variant: 'warning',
      })
      .subscribe((yes) => {
        if (!yes) return;
        // Back to the last saved state: discards what was not saved with Save draft.
        this.form.reset(JSON.parse(this.initial) as never);
        this.syncState();
        this.form.markAsPristine();
        this.unsaved.set(false);
        this.closed.emit();
      });
  }

  /** Enables/disables fields according to the PRD dependency rules. */
  private syncState(): void {
    const f = this.form.controls;
    const hasCxr = this.case().cxrAvailable;
    const qualityOk = !hasCxr || f.cxrQualityAdequate.value !== false;
    const canAssess = qualityOk && (hasCxr || !REQUIRE_CXR_FOR_ASSESSMENT);
    const inconclusive = canAssess && f.outcome.value === 'inconclusive';

    this.toggleEnabled(f.cxrQualityAdequate, hasCxr);
    this.toggleEnabled(f.interpretation, hasCxr && qualityOk);
    this.toggleEnabled(f.notes, canAssess);
    this.toggleEnabled(f.outcome, canAssess);
    this.toggleEnabled(f.advice, inconclusive);
    this.toggleEnabled(f.otherDetails, inconclusive && f.advice.value.includes('other'));

    // Inadequate quality: remarks is auto-filled (PRD). Switching back removes only that auto text.
    const remarks = f.remarks;
    if (hasCxr && f.cxrQualityAdequate.value === false) {
      if (remarks.value !== QUALITY_INADEQUATE_REMARK)
        remarks.setValue(QUALITY_INADEQUATE_REMARK, { emitEvent: false });
    } else if (remarks.value === QUALITY_INADEQUATE_REMARK) {
      remarks.setValue('', { emitEvent: false });
    }
  }

  private toggleEnabled(c: AbstractControl, on: boolean): void {
    if (on && c.disabled) c.enable({ emitEvent: false });
    if (!on && c.enabled) c.disable({ emitEvent: false });
  }

  /** Only values of enabled (i.e. applicable) fields are sent; stale hidden values are dropped. */
  private payload(): AssessmentPayload {
    const f = this.form.controls;
    const interp = f.interpretation;
    return {
      assessmentDate: f.assessmentDate.value,
      cxrQualityAdequate: f.cxrQualityAdequate.enabled ? f.cxrQualityAdequate.value : null,
      interpretationOptions: interp.enabled ? interp.controls.options.value : [],
      interpretationText: interp.enabled ? interp.controls.text.value.trim() : '',
      notes: f.notes.enabled ? f.notes.value.trim() : '',
      outcome: f.outcome.enabled ? f.outcome.value : null,
      advice: f.advice.enabled ? f.advice.value : [],
      otherInvestigationDetails: f.otherDetails.enabled ? f.otherDetails.value.trim() : '',
      remarks: f.remarks.value.trim(),
    };
  }

  private dateErrors(c: AbstractControl): ValidationErrors | null {
    const v = c.value as string;
    if (!v) return null;
    if (v > localIso()) return { future: true };
    let min = '';
    try {
      min = this.minDate(); // inputs aren't bound yet while the form is first being constructed
    } catch {
      /* validated again once inputs are available */
    }
    return min && v < min ? { beforeEvidence: true } : null;
  }
}
