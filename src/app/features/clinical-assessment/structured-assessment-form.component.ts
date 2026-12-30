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
import {
  AbstractControl,
  FormControl,
  FormRecord,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideX } from '@ng-icons/lucide';
import { ZardCheckboxComponent } from 'Common-UI/v2/ui/checkbox';
import { ZardFormImports } from 'Common-UI/v2/ui/form';
import { ZardInputDirective } from 'Common-UI/v2/ui/input';
import { ZardRadioComponent } from 'Common-UI/v2/ui/radio';
import { ZardRadioGroupComponent } from 'Common-UI/v2/ui/radio-group';
import { ZardSelectImports } from 'Common-UI/v2/ui/select';
import {
  ADVICE_LABELS,
  Advice,
  AssessmentPayload,
  ClinicalOutcome,
  OUTCOME_LABELS,
  Outcome,
  StructuredFindings,
} from '../../core/models/case.model';
import { ChipLineComponent } from '../../shared/components/chip-line.component';
import { AssistedTextareaComponent } from '../../shared/components/assisted-textarea.component';
import { AssessmentFormBase, REMARKS_PATTERN, localIso } from './assessment-form.base';
import {
  ABNORMALITY_LOCATIONS,
  CLINICAL_OUTCOMES,
  CXR_FINDINGS,
  Option,
  SUB_CONDITIONS,
} from './assessment-options';

/** PRD: filled into Remarks when the CXR quality is not adequate. */
export const INADEQUATE_CXR_REMARK =
  'Quality of Chest X-Ray is inadequate and needs to get Chest X-Ray done again.';

/** Required, and spaces alone do not count. */
const notBlank = (c: AbstractControl): ValidationErrors | null =>
  String(c.value ?? '').trim() ? null : { required: true };

/** The assessment form of the Clinical Assessment and Referrals cards: coded findings. */
@Component({
  selector: 'app-structured-assessment-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    NgIcon,
    AssistedTextareaComponent,
    ChipLineComponent,
    ZardCheckboxComponent,
    ZardFormImports,
    ZardInputDirective,
    ZardRadioComponent,
    ZardRadioGroupComponent,
    ZardSelectImports,
  ],
  templateUrl: './structured-assessment-form.component.html',
  viewProviders: [provideIcons({ lucideX })],
})
export class StructuredAssessmentFormComponent extends AssessmentFormBase {
  protected readonly findings = CXR_FINDINGS;
  protected readonly locationOptions = ABNORMALITY_LOCATIONS;
  protected readonly adviceOptions = (Object.keys(ADVICE_LABELS) as Advice[]).map((value) => ({
    value,
    label: ADVICE_LABELS[value],
  }));

  readonly form = this.fb.group({
    assessmentDate: [localIso(), [Validators.required, (c: AbstractControl) => this.dateErrors(c)]],
    cxrQualityAdequate: [true as boolean | null],
    categories: [[] as string[], Validators.required],
    subOptions: this.fb.control<Record<string, string[]>>({}),
    otherFindings: [
      '',
      [notBlank, Validators.maxLength(1500), Validators.pattern(REMARKS_PATTERN)],
    ],
    severityGrade: ['', Validators.maxLength(100)],
    locations: this.fb.control<Record<string, string[]>>({}),
    // One text per finding, enabled while that finding has "Other sites" among its locations.
    otherSites: new FormRecord(
      Object.fromEntries(
        CXR_FINDINGS.map((x) => [
          x.value,
          this.fb.control('', [notBlank, Validators.maxLength(100)]),
        ]),
      ),
    ),
    outcome: [null as Outcome | null, Validators.required],
    subConditions: [[] as string[], Validators.required],
    otherNonRespiratory: ['', [notBlank, Validators.minLength(10), Validators.maxLength(1000)]],
    advice: [[] as Advice[]],
    adviceNone: [false],
    otherDetails: ['', [notBlank, Validators.maxLength(200)]],
    remarks: ['', [Validators.maxLength(200), Validators.pattern(REMARKS_PATTERN)]],
  });

  private readonly value = toSignal(this.form.valueChanges);
  /** The raw values (disabled fields included), refreshed on every change. */
  protected readonly v = () => {
    this.value();
    return this.form.getRawValue();
  };
  protected readonly qualityValue = toSignal(this.form.controls.cxrQualityAdequate.valueChanges, {
    initialValue: true as boolean | null,
  });
  protected readonly qualityInadequate = computed(() => this.qualityValue() === false);

  /** A saved assessment's free-text interpretation from before the coded findings (read-only). */
  protected legacyInterpretation(): string {
    return this.version()?.payload.interpretationText ?? '';
  }

  /** Locations of an older assessment, saved before they belonged to a finding (read-only). */
  protected earlierLocations(): string {
    const e = this.version()?.payload.findings?.earlierLocations;
    if (!e) return '';
    return [this.labelsOf(e.locations, this.locationOptions).join(', '), e.otherSites]
      .filter(Boolean)
      .join(' — ');
  }

  /** The new outcomes; a read-only older assessment also lists the outcome it was saved with. */
  protected outcomes(): { value: Outcome; label: string }[] {
    const saved = this.form.controls.outcome.value;
    const values: Outcome[] = [...CLINICAL_OUTCOMES];
    if (!this.editable() && saved && !values.includes(saved)) values.push(saved);
    return values.map((value) => ({ value, label: OUTCOME_LABELS[value] }));
  }

  protected subConditionOptions() {
    return SUB_CONDITIONS[this.form.controls.outcome.value as ClinicalOutcome] ?? [];
  }

  protected selectedFindings() {
    const selected = this.form.controls.categories.value;
    return this.findings.filter((x) => selected.includes(x.value));
  }

  /** The row's cross: unselects the finding and forgets what was chosen under it. */
  protected removeFinding(code: string): void {
    const { categories, subOptions, locations, otherSites, otherFindings } = this.form.controls;
    for (const control of [subOptions, locations]) {
      const rest = { ...control.value };
      delete rest[code];
      control.setValue(rest);
    }
    otherSites.controls[code].setValue('');
    if (code === 'OTHER_FINDINGS') otherFindings.setValue('');
    categories.setValue((categories.value ?? []).filter((x) => x !== code));
    categories.markAsDirty();
  }

  protected labelsOf(values: string[] | null, options: Option[]): string[] {
    return (values ?? []).map((v) => options.find((o) => o.value === v)?.label ?? v);
  }

  protected subOptionsOf(code: string): string[] {
    return (this.v().subOptions as Partial<Record<string, string[]>>)[code] ?? [];
  }

  protected setSubOptions(code: string, values: string[]): void {
    const control = this.form.controls.subOptions;
    control.setValue({ ...control.value, [code]: values });
    control.markAsDirty();
  }

  protected locationsOf(code: string): string[] {
    return (this.v().locations as Partial<Record<string, string[]>>)[code] ?? [];
  }

  protected setLocations(code: string, values: string[]): void {
    const control = this.form.controls.locations;
    control.setValue({ ...control.value, [code]: values });
    control.markAsDirty();
  }

  /** The cross on a finding's Other sites: unselects it and clears the text. */
  protected removeOtherSites(code: string): void {
    this.form.controls.otherSites.controls[code].setValue('');
    this.setLocations(
      code,
      this.locationsOf(code).filter((x) => x !== 'OTHER_SITES'),
    );
  }

  /** "None" and the other advice options exclude each other. */
  protected toggleAdvice(value: Advice): void {
    this.form.controls.adviceNone.setValue(false);
    this.toggle(this.form.controls.advice as FormControl<Advice[]>, value);
  }

  protected toggleNone(): void {
    const none = this.form.controls.adviceNone;
    none.setValue(!none.value);
    none.markAsDirty();
    if (none.value) this.form.controls.advice.setValue([]);
  }

  protected err(path: string): string | null {
    const c = this.form.get(path);
    if (!c || c.disabled || !(c.touched || c.dirty) || !c.errors) return null;
    const e = c.errors;
    if (e['required']) return 'This field is required.';
    if (e['minlength']) return `Enter at least ${e['minlength'].requiredLength} characters.`;
    if (e['maxlength']) return `Maximum ${e['maxlength'].requiredLength} characters.`;
    if (e['pattern']) return 'Use letters, numbers, spaces and basic punctuation (. , - / ) only.';
    if (e['future']) return 'Assessment date cannot be in the future.';
    if (e['beforeEvidence'])
      return `Assessment date cannot be before the latest test/screening date (${this.minDate()}).`;
    return 'Invalid value.';
  }

  protected ruleControls(): AbstractControl[] {
    const f = this.form.controls;
    // The quality rule first fills Remarks, then every rule is re-applied by syncState.
    f.cxrQualityAdequate.valueChanges.subscribe((adequate) => this.autoRemark(adequate));
    return [f.cxrQualityAdequate, f.categories, f.locations, f.outcome, f.advice];
  }

  private autoRemark(adequate: boolean | null): void {
    const remarks = this.form.controls.remarks;
    if (adequate === false && !remarks.value.trim()) remarks.setValue(INADEQUATE_CXR_REMARK);
    else if (adequate !== false && remarks.value === INADEQUATE_CXR_REMARK) remarks.setValue('');
  }

  protected fill(draft: AssessmentPayload): void {
    const x = draft.findings;
    this.form.patchValue({
      assessmentDate: draft.assessmentDate,
      cxrQualityAdequate: draft.cxrQualityAdequate ?? true,
      categories: x?.categories ?? [],
      subOptions: x?.subOptions ?? {},
      otherFindings: x?.otherFindings ?? '',
      severityGrade: x?.severityGrade ?? '',
      locations: x?.locations ?? {},
      // Every finding, so nothing is left over from the previously shown version.
      otherSites: Object.fromEntries(
        CXR_FINDINGS.map((o) => [o.value, x?.otherSites[o.value] ?? '']),
      ),
      // An editable form offers only the new outcomes.
      outcome:
        !this.editable() || CLINICAL_OUTCOMES.some((o) => o === draft.outcome)
          ? draft.outcome
          : null,
      subConditions: x?.subConditions ?? [],
      otherNonRespiratory: x?.otherNonRespiratory ?? '',
      advice: draft.advice,
      adviceNone: x?.adviceNone ?? false,
      otherDetails: draft.otherInvestigationDetails,
      remarks: draft.remarks,
    });
  }

  protected syncState(): void {
    // A read-only form stays disabled whoever calls this (Cancel, switching versions ...).
    if (!this.editable()) {
      if (this.form.enabled) this.form.disable({ emitEvent: false });
      return;
    }
    const f = this.form.controls;
    const canAssess = f.cxrQualityAdequate.value !== false;

    this.toggleEnabled(f.cxrQualityAdequate, true);
    this.toggleEnabled(f.categories, canAssess);
    this.toggleEnabled(f.subOptions, canAssess);
    this.toggleEnabled(f.otherFindings, canAssess && f.categories.value.includes('OTHER_FINDINGS'));
    this.toggleEnabled(f.locations, canAssess);
    for (const [code, control] of Object.entries(f.otherSites.controls)) {
      const wanted =
        f.categories.value.includes(code) && !!f.locations.value[code]?.includes('OTHER_SITES');
      this.toggleEnabled(control, canAssess && wanted);
    }
    this.toggleEnabled(f.severityGrade, canAssess);
    this.toggleEnabled(f.outcome, canAssess);
    const subs = this.subConditionOptions();
    this.toggleEnabled(f.subConditions, canAssess && subs.length > 0);
    // Drop choices that belong to a previously selected outcome.
    const kept = f.subConditions.value.filter((x) => subs.some((s) => s.value === x));
    if (kept.length !== f.subConditions.value.length) f.subConditions.setValue(kept);
    this.toggleEnabled(
      f.otherNonRespiratory,
      canAssess && f.outcome.value === 'other-non-respiratory',
    );
    this.toggleEnabled(f.advice, canAssess);
    this.toggleEnabled(f.adviceNone, canAssess);
    this.toggleEnabled(f.otherDetails, canAssess && f.advice.value.includes('other'));
  }

  protected payload(): AssessmentPayload {
    const f = this.form.controls;
    const list = (c: FormControl<string[]>) => (c.enabled ? c.value : []);
    const text = (c: FormControl<string>) => (c.enabled ? c.value.trim() : '');
    const findings: StructuredFindings = {
      categories: list(f.categories),
      subOptions: f.subOptions.enabled ? f.subOptions.value : {},
      otherFindings: text(f.otherFindings),
      severityGrade: text(f.severityGrade),
      locations: f.locations.enabled ? f.locations.value : {},
      otherSites: Object.fromEntries(
        Object.entries(f.otherSites.controls)
          .filter(([, c]) => c.enabled)
          .map(([code, c]) => [code, c.value.trim()]),
      ),
      subConditions: list(f.subConditions),
      otherNonRespiratory: text(f.otherNonRespiratory),
      adviceNone: f.adviceNone.enabled && f.adviceNone.value,
    };
    return {
      findings,
      assessmentDate: f.assessmentDate.value,
      cxrQualityAdequate: f.cxrQualityAdequate.enabled ? f.cxrQualityAdequate.value : null,
      interpretationOptions: [],
      interpretationText: '',
      outcome: f.outcome.enabled ? f.outcome.value : null,
      advice: f.advice.enabled ? f.advice.value : [],
      otherInvestigationDetails: text(f.otherDetails),
      remarks: f.remarks.value.trim(),
    };
  }
}
