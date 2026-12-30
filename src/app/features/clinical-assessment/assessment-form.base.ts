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
  ChangeDetectorRef,
  DestroyRef,
  Directive,
  OnInit,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  FormGroup,
  ValidationErrors,
} from '@angular/forms';
import { AssessmentPayload, AssessmentVersion, Case } from '../../core/models/case.model';
import { ConfirmationService } from '../../core/services/confirmation.service';

const savedLabel = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
};

export const localIso = (d = new Date()): string => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

/** PRD: Alpha-numeric. Basic punctuation/spaces are allowed so ordinary sentences can be entered. */
export const REMARKS_PATTERN = /^[A-Za-z0-9 .,\-/()\n]*$/;

/** Behaviour both assessment forms share: saved versions, draft / submit / cancel, date rules. */
@Directive()
export abstract class AssessmentFormBase implements OnInit {
  readonly case = input.required<Case>();
  readonly saving = input(false);
  /** False only for viewing a completed case: the whole form is then read-only. */
  readonly editable = input(true);
  /**
   * Values to show instead of the case's saved draft, e.g. a submitted visit that is viewed
   * read-only. Read once when the form is created.
   */
  readonly prefill = input<AssessmentPayload | null>(null);

  /** Final submit (validated). */
  readonly submitted = output<AssessmentPayload>();
  /** The doctor pressed Save draft: store what is filled in so far (not validated, no routing). */
  readonly saveDraft = output<AssessmentPayload>();
  /** User confirmed Cancel -> page returns to the summary. */
  readonly closed = output<void>();

  protected readonly confirmation = inject(ConfirmationService);
  protected readonly destroyRef = inject(DestroyRef);
  protected readonly fb = inject(FormBuilder).nonNullable;

  private readonly cdr = inject(ChangeDetectorRef);

  abstract readonly form: FormGroup;
  /** Show a saved assessment's values. */
  protected abstract fill(draft: AssessmentPayload): void;
  /** Enables/disables fields according to the PRD dependency rules. */
  protected abstract syncState(): void;
  /** The controls whose changes re-run {@link syncState}. */
  protected abstract ruleControls(): AbstractControl[];
  /** Only values of enabled (i.e. applicable) fields; stale hidden values are dropped. */
  protected abstract payload(): AssessmentPayload;

  protected readonly today = localIso();

  /** Every saved assessment of the visit, newest first (by `lastSavedAt`). */
  protected readonly versions = computed(() => this.case().assessmentVersions ?? []);
  /** The assessment the form shows: the newest one until the doctor picks another. */
  readonly version = signal<AssessmentVersion | null>(null);
  /**
   * The shown assessment's specialist, only when the API sent its specialisation; null hides both
   * fields.
   */
  protected readonly specialist = computed(() => {
    const v = this.version();
    if (!v?.specialisation) return null;
    return { name: v.specialistName || 'NA', type: v.specialisation };
  });
  protected readonly versionOptions = computed(() =>
    this.versions().map((v) => ({
      value: v.id,
      label: `${v.draft ? 'Draft' : 'Submitted'} · ${savedLabel(v.lastSavedAt)}${
        v.specialistName ? ' · ' + v.specialistName : ''
      }`,
    })),
  );
  /** Assessment cannot pre-date the latest of TB screening, CXR and NAAT dates (PRD). */
  protected readonly minDate = computed(() => {
    const c = this.case();
    return (
      [c.summary.tbScreeningDate, c.diagnostics.cxr.date, c.diagnostics.naat.date]
        .filter((d): d is string => !!d)
        .map((d) => d.slice(0, 10)) // the day only: the time of day is not compared
        .sort()
        .pop() ?? ''
    );
  });

  private initial = '';
  /** The form's values as they were when the last save / submit payload was emitted. */
  private emittedSnapshot: string | null = null;
  /** Edited since the last successful save. */
  readonly unsaved = signal(false);

  constructor() {
    // Read-only (completed case): the whole form is disabled.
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
    // Default: the newest saved assessment (a draft, or the last submitted one when the case came
    // back for re-review), unless the page handed in values to show.
    const latest = this.prefill() ? null : (this.versions()[0] ?? null);
    this.version.set(latest);
    const draft = this.prefill() ?? (latest ? this.payloadOf(latest) : this.case().draft);
    if (draft) this.fill(draft);
    this.syncState();
    this.initial = JSON.stringify(this.form.getRawValue());
    this.form.markAsPristine();

    for (const control of this.ruleControls()) {
      control.valueChanges
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.syncState());
    }

    // Drafts are saved only by the Save draft button. This just tracks "edited since the last save"
    // so the status line can say "Unsaved changes". Setup / rule updates use emitEvent:false, so
    // only real edits (and Cancel's reset, handled there) reach here.
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.unsaved.set(true));
  }

  /** A saved assessment's values; a submitted one reopened for editing starts on today's date. */
  private payloadOf(v: AssessmentVersion): AssessmentPayload {
    return v.draft || !this.editable() ? v.payload : { ...v.payload, assessmentDate: localIso() };
  }

  /** The "assessment" dropdown: show another saved assessment's values in the form. */
  protected selectVersion(id: string): void {
    const v = this.versions().find((x) => x.id === id);
    if (!v || v.id === this.version()?.id) return;
    const apply = () => {
      this.version.set(v);
      this.fill(this.payloadOf(v));
      this.syncState();
      this.initial = JSON.stringify(this.form.getRawValue());
      this.form.markAsPristine();
      this.unsaved.set(false);
    };
    if (!this.form.dirty) return apply();
    this.confirmation
      .confirm('Switch assessment?', 'Your unsaved changes in the form will be lost.', {
        okText: 'Switch',
        cancelText: 'Keep editing',
        variant: 'warning',
      })
      .subscribe((yes) => {
        if (yes) apply();
      });
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty;
  }

  /**
   * Called by the page after a successful save. What was saved is the payload emitted when the
   * request started, so that snapshot becomes the baseline; if the doctor kept typing while the
   * request ran, the form stays dirty and the unsaved-changes prompts keep working.
   */
  markSaved(): void {
    const now = JSON.stringify(this.form.getRawValue());
    this.initial = this.emittedSnapshot ?? now;
    if (this.initial === now) {
      this.unsaved.set(false);
      this.form.markAsPristine();
    }
  }

  protected toggle<T>(control: FormControl<T[]>, value: T): void {
    const cur = control.value;
    control.setValue(cur.includes(value) ? cur.filter((x) => x !== value) : [...cur, value]);
    control.markAsDirty();
    control.markAsTouched();
  }

  /** The page's Save draft button: save what is there right now (no validation). */
  onSaveDraft(): void {
    if (!this.editable()) return;
    this.emittedSnapshot = JSON.stringify(this.form.getRawValue());
    this.saveDraft.emit(this.payload());
  }

  /** Enter in a field and the page's Submit button. Returns false (and shows the errors) when the form is invalid. */
  submit(): boolean {
    if (!this.editable()) return false;
    this.form.markAllAsTouched();
    this.cdr.markForCheck(); // the page button is outside this OnPush view
    if (this.form.invalid) return false;
    this.emittedSnapshot = JSON.stringify(this.form.getRawValue());
    this.submitted.emit(this.payload());
    return true;
  }

  /** The page's Cancel button. */
  cancel(): void {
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

  protected toggleEnabled(c: AbstractControl, on: boolean): void {
    if (on && c.disabled) c.enable({ emitEvent: false });
    if (!on && c.enabled) c.disable({ emitEvent: false });
  }

  protected dateErrors(c: AbstractControl): ValidationErrors | null {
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
