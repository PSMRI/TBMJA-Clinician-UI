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
import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import {
  ADVICE_LABELS,
  Advice,
  AssessmentPayload,
  CxrOutcome,
  OUTCOME_LABELS,
  Outcome,
} from '../../core/models/case.model';
import { ZardCheckboxComponent } from 'Common-UI/v2/ui/checkbox';
import { ZardFormImports } from 'Common-UI/v2/ui/form';
import { ZardInputDirective } from 'Common-UI/v2/ui/input';
import { ZardRadioComponent } from 'Common-UI/v2/ui/radio';
import { ZardRadioGroupComponent } from 'Common-UI/v2/ui/radio-group';
import { ZardSelectImports } from 'Common-UI/v2/ui/select';
import { AssistedTextareaComponent } from '../../shared/components/assisted-textarea.component';
import { AssessmentFormBase, REMARKS_PATTERN, localIso } from './assessment-form.base';

const CXR_OUTCOMES: CxrOutcome[] = ['normal', 'abnormal-tb', 'abnormal-not-tb', 'inconclusive'];

/** PRD: at least one interpretation option or free text. */
const interpretationRequired = (g: AbstractControl): ValidationErrors | null => {
  const options = g.get('options')?.value as string[] | undefined;
  const text = ((g.get('text')?.value as string | undefined) ?? '').trim();
  return options?.length || text ? null : { required: true };
};

/** The CXR Assessment card's form. */
@Component({
  selector: 'app-assessment-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    AssistedTextareaComponent,
    ZardCheckboxComponent,
    ZardFormImports,
    ZardInputDirective,
    ZardRadioComponent,
    ZardRadioGroupComponent,
    ZardSelectImports,
  ],
  templateUrl: './assessment-form.component.html',
})
export class AssessmentFormComponent extends AssessmentFormBase {
  protected readonly outcomes = CXR_OUTCOMES.map((value) => ({
    value,
    label: OUTCOME_LABELS[value],
  }));
  protected readonly adviceOptions = (Object.keys(ADVICE_LABELS) as Advice[]).map((value) => ({
    value,
    label: ADVICE_LABELS[value],
  }));

  readonly form = this.fb.group({
    assessmentDate: [localIso(), [Validators.required, (c: AbstractControl) => this.dateErrors(c)]],
    cxrQualityAdequate: [true as boolean | null],
    interpretation: this.fb.group(
      {
        options: [[] as string[]],
        text: ['', Validators.maxLength(500)],
      },
      { validators: interpretationRequired },
    ),
    outcome: [null as Outcome | null, Validators.required],
    advice: [[] as Advice[], Validators.required],
    otherDetails: ['', [Validators.required, Validators.maxLength(200)]],
    remarks: ['', [Validators.maxLength(200), Validators.pattern(REMARKS_PATTERN)]],
  });

  protected readonly qualityInadequate = computed(() => this.qualityValue() === false);

  private qualityValue = toSignal(this.form.controls.cxrQualityAdequate.valueChanges, {
    initialValue: true as boolean | null,
  });
  protected readonly outcomeValue = toSignal(this.form.controls.outcome.valueChanges, {
    initialValue: null as Outcome | null,
  });

  protected ruleControls(): AbstractControl[] {
    const f = this.form.controls;
    return [f.cxrQualityAdequate, f.outcome, f.advice];
  }

  protected fill(draft: AssessmentPayload): void {
    this.form.patchValue({
      assessmentDate: draft.assessmentDate,
      cxrQualityAdequate: draft.cxrQualityAdequate ?? true,
      interpretation: { options: draft.interpretationOptions, text: draft.interpretationText },
      // An outcome of the other form's list is not offered here.
      outcome: CXR_OUTCOMES.find((o) => o === draft.outcome) ?? null,
      advice: draft.advice,
      otherDetails: draft.otherInvestigationDetails,
      remarks: draft.remarks,
    });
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

  /** Enables/disables fields according to the PRD dependency rules. */
  protected syncState(): void {
    // A read-only form stays disabled whoever calls this (Cancel, switching versions ...).
    if (!this.editable()) {
      if (this.form.enabled) this.form.disable({ emitEvent: false });
      return;
    }
    const f = this.form.controls;
    const canAssess = f.cxrQualityAdequate.value !== false;
    const inconclusive = canAssess && f.outcome.value === 'inconclusive';

    this.toggleEnabled(f.cxrQualityAdequate, true);
    this.toggleEnabled(f.interpretation, canAssess);
    this.toggleEnabled(f.outcome, canAssess);
    this.toggleEnabled(f.advice, inconclusive);
    this.toggleEnabled(f.otherDetails, inconclusive && f.advice.value.includes('other'));
  }

  /** Only values of enabled (i.e. applicable) fields are sent; stale hidden values are dropped. */
  protected payload(): AssessmentPayload {
    const f = this.form.controls;
    const interp = f.interpretation;
    return {
      fromCXRAssessment: true,
      assessmentDate: f.assessmentDate.value,
      cxrQualityAdequate: f.cxrQualityAdequate.enabled ? f.cxrQualityAdequate.value : null,
      interpretationOptions: interp.enabled ? interp.controls.options.value : [],
      interpretationText: interp.enabled ? interp.controls.text.value.trim() : '',
      outcome: f.outcome.enabled ? f.outcome.value : null,
      advice: f.advice.enabled ? f.advice.value : [],
      otherInvestigationDetails: f.otherDetails.enabled ? f.otherDetails.value.trim() : '',
      remarks: f.remarks.value.trim(),
    };
  }
}
