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
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ApiAssessmentDraft, AssessmentPayload, Case } from '../../core/models/case.model';
import { caseWithCxr, caseWithoutCxr } from '../../testing/case-fixtures';
import { assessmentToPayload, toAssessmentBody } from './assessment-api.mapper';
import {
  INADEQUATE_CXR_REMARK,
  StructuredAssessmentFormComponent,
} from './structured-assessment-form.component';

describe('StructuredAssessmentFormComponent', () => {
  let fixture: ComponentFixture<StructuredAssessmentFormComponent>;
  let cmp: StructuredAssessmentFormComponent;
  let sent: AssessmentPayload[];
  const f = () => cmp.form.controls;
  const el = () => fixture.nativeElement as HTMLElement;

  const setup = (c: Case = caseWithCxr()) => {
    fixture = TestBed.createComponent(StructuredAssessmentFormComponent);
    fixture.componentRef.setInput('case', c);
    fixture.detectChanges();
    cmp = fixture.componentInstance;
    sent = [];
    cmp.submitted.subscribe((p) => sent.push(p));
  };
  const draftBody = () => {
    cmp.saveDraft.subscribe((p) => sent.push(p));
    cmp['onSaveDraft']();
    return toAssessmentBody(sent[0], 10);
  };
  const submitBody = () => {
    expect(cmp.submit()).toBeTrue();
    return toAssessmentBody(sent[0], 10);
  };
  /** Opens the dropdown of a select and clicks the option with this label. */
  const pick = (select: string, label: string) => {
    el().querySelector<HTMLButtonElement>(`${select} button`)!.click();
    fixture.detectChanges();
    const item = [...document.querySelectorAll<HTMLElement>('z-select-item')].find(
      (x) => x.textContent?.trim() === label,
    )!;
    item.click();
    fixture.detectChanges();
    el().querySelector<HTMLButtonElement>(`${select} button`)!.click();
    fixture.detectChanges();
  };

  afterEach(() => fixture.destroy());

  it('requires a finding and an outcome', () => {
    setup();
    expect(cmp.submit()).toBeFalse();
    fixture.detectChanges();
    expect(el().textContent).toContain('This field is required.');
    f().categories.setValue(['CALCIFICATION']);
    f().outcome.setValue('pulmonary-tb');
    expect(cmp.submit()).toBeTrue();
  });

  it('sends the coded body of the API contract', () => {
    setup();
    f().categories.setValue(['LUNG_OPACITIES', 'CAVITARY_LESIONS', 'OTHER_FINDINGS']);
    f().subOptions.setValue({
      LUNG_OPACITIES: ['NODULAR_OPACITY'],
      CAVITARY_LESIONS: ['SINGLE_CAVITY'],
      // Its finding is not selected, so it is not sent.
      LUCENCY: ['PNEUMOTHORAX'],
    });
    f().otherFindings.setValue('Mild blunting of right costophrenic angle');
    f().severityGrade.setValue('Moderate');
    f().locations.setValue({
      LUNG_OPACITIES: ['RIGHT_UPPER_ZONE', 'OTHER_SITES'],
      CAVITARY_LESIONS: ['LEFT_UPPER_ZONE'],
      LUCENCY: ['HEART'],
    });
    f().otherSites.controls['LUNG_OPACITIES'].setValue('Right apical segment');
    f().outcome.setValue('eptb');
    f().subConditions.setValue(['EPTB_PLEURAL', 'EPTB_LYMPH_NODE']);
    f().remarks.setValue('Start EPTB work-up');

    const body = submitBody();
    expect(JSON.parse(body.cxrInterpretationCategories!)).toEqual([
      'LUNG_OPACITIES',
      'CAVITARY_LESIONS',
      'OTHER_FINDINGS',
    ]);
    expect(JSON.parse(body.cxrInterpretationSubOptions!)).toEqual({
      LUNG_OPACITIES: ['NODULAR_OPACITY'],
      CAVITARY_LESIONS: ['SINGLE_CAVITY'],
      abnormalityLocation: {
        LUNG_OPACITIES: ['RIGHT_UPPER_ZONE', 'OTHER_SITES'],
        CAVITARY_LESIONS: ['LEFT_UPPER_ZONE'],
      },
    });
    expect(JSON.parse(body.abnormalityLocationOtherSites!)).toEqual({
      LUNG_OPACITIES: 'Right apical segment',
    });
    expect(body.cxrOtherFindings).toBe('Mild blunting of right costophrenic angle');
    expect(body).toEqual(
      jasmine.objectContaining({
        visitCode: 10,
        cxrQualityAdequate: true,
        severityGrade: 'Moderate',
        outcome: 'EPTB',
        outcomeSubConditions: ['EPTB_PLEURAL', 'EPTB_LYMPH_NODE'],
        remarks: 'Start EPTB work-up',
      }),
    );
    expect('cxrInterpretation' in body).toBeFalse();
  });

  it('asks for the fields an option opens, and drops them when it is removed', () => {
    setup();
    f().outcome.setValue('other-respiratory');
    expect(f().subConditions.errors?.['required']).toBeTruthy();
    f().subConditions.setValue(['RESP_ASTHMA']);
    f().outcome.setValue('eptb');
    expect(f().subConditions.value).toEqual([]);

    f().outcome.setValue('other-non-respiratory');
    expect(f().subConditions.disabled).toBeTrue();
    f().otherNonRespiratory.setValue('short');
    expect(f().otherNonRespiratory.errors?.['minlength']).toBeTruthy();

    f().categories.setValue(['OTHER_FINDINGS']);
    f().locations.setValue({ OTHER_FINDINGS: ['OTHER_SITES'] });
    const sites = f().otherSites.controls['OTHER_FINDINGS'];
    expect(f().otherFindings.errors?.['required']).toBeTruthy();
    expect(sites.errors?.['required']).toBeTruthy();
    f().categories.setValue([]);
    expect(f().otherFindings.disabled && sites.disabled).toBeTrue();
  });

  it('"None" and the other advice options exclude each other; "other" needs details', () => {
    setup();
    const box = (label: string) =>
      [...el().querySelectorAll<HTMLElement>('z-checkbox')]
        .find((x) => x.textContent?.trim() === label)!
        .querySelector<HTMLElement>('input, button')!;
    box('Advice other Investigations').click();
    fixture.detectChanges();
    expect(f().advice.value).toEqual(['other']);
    expect(f().otherDetails.errors?.['required']).toBeTruthy();
    box('None').click();
    fixture.detectChanges();
    expect(f().advice.value).toEqual([]);
    expect(f().otherDetails.disabled).toBeTrue();
    cmp.saveDraft.subscribe((p) => sent.push(p));
    cmp['onSaveDraft']();
    expect(toAssessmentBody(sent[0], 10).advice).toEqual(['NONE']);
  });

  it('quality = No keeps only Remarks, filled with the PRD sentence', () => {
    setup();
    f().categories.setValue(['LUCENCY']);
    f().cxrQualityAdequate.setValue(false);
    expect(f().remarks.value).toBe(INADEQUATE_CXR_REMARK);
    expect(submitBody()).toEqual({
      visitCode: 10,
      assessmentDate: sent[0].assessmentDate,
      cxrQualityAdequate: false,
      remarks: INADEQUATE_CXR_REMARK,
    });
    f().cxrQualityAdequate.setValue(true);
    expect(f().remarks.value).toBe('');
  });

  it('asks the same of a case without an X-ray image', () => {
    setup(caseWithoutCxr());
    expect(el().querySelector('#quality-label')).not.toBeNull();
    expect(f().cxrQualityAdequate.enabled && f().categories.enabled).toBeTrue();
    f().outcome.setValue('no-abnormality');
    expect(cmp.submit()).toBeFalse();
    f().categories.setValue(['CALCIFICATION']);
    expect(submitBody().cxrQualityAdequate).toBeTrue();
  });

  it("takes choices from the dropdowns, including a finding's sub-options", () => {
    setup();
    pick('#categories', 'Cavitary lesions');
    pick('#categories', 'Lung Opacities');
    pick('li:first-child z-select.sub-options', 'Nodular opacity');
    expect(f().categories.value).toEqual(['CAVITARY_LESIONS', 'LUNG_OPACITIES']);
    expect(Object.values(f().subOptions.value!).flat()).toEqual(['NODULAR_OPACITY']);
  });

  it('lists each selected finding, and its cross removes it with its choices', () => {
    setup();
    pick('#categories', 'Lung Opacities');
    pick('#categories', 'Calcification / fibro-calcific changes');
    pick('li:first-child z-select.sub-options', 'Nodular opacity');
    const rows = () => [...el().querySelectorAll('li')];
    expect(rows().length).toBe(2);
    expect(rows()[1].querySelector('z-select.sub-options')).toBeNull();
    expect(rows()[1].querySelector('z-select.locations')).not.toBeNull();

    el().querySelector<HTMLButtonElement>('[aria-label="Remove Lung Opacities"]')!.click();
    fixture.detectChanges();
    expect(rows().length).toBe(1);
    expect(f().categories.value).toEqual(['CALCIFICATION']);
    expect(f().subOptions.value).toEqual({});
    expect(el().querySelector('#categories')!.textContent).not.toContain('Lung Opacities');
  });

  it('the cross on Other sites unselects it and clears the text', () => {
    setup();
    f().categories.setValue(['CALCIFICATION']);
    f().locations.setValue({ CALCIFICATION: ['HEART', 'OTHER_SITES'] });
    f().otherSites.controls['CALCIFICATION'].setValue('Thoracic spine');
    fixture.detectChanges();
    el()
      .querySelector<HTMLButtonElement>('[aria-label^="Remove Other sites of Calcification"]')!
      .click();
    fixture.detectChanges();
    expect(f().locations.value).toEqual({ CALCIFICATION: ['HEART'] });
    expect(f().otherSites.controls['CALCIFICATION'].value).toBe('');
    expect(el().querySelector('#otherSites-CALCIFICATION')).toBeNull();
  });

  it('shows the locations of an older record, which belong to no finding', () => {
    const saved = {
      assessmentDate: '2026-12-29',
      abnormalityLocations: ['HEART'],
      abnormalityLocationOtherSites: 'Thoracic spine',
    } as ApiAssessmentDraft;
    const payload = assessmentToPayload(saved);
    expect(payload.findings!.earlierLocations).toEqual({
      locations: ['HEART'],
      otherSites: 'Thoracic spine',
    });
  });

  it('reloads a saved assessment as the API returns it', () => {
    const saved =
      '{"LUNG_OPACITIES":["NODULAR_OPACITY"],' +
      '"abnormalityLocation":{"LUNG_OPACITIES":["HEART","OTHER_SITES"]}}';
    const payload = assessmentToPayload({
      assessmentDate: '2026-11-20',
      cxrQualityAdequate: true,
      cxrInterpretation: null,
      cxrInterpretationCategories: '["LUNG_OPACITIES","OTHER_FINDINGS"]',
      cxrInterpretationSubOptions: saved,
      cxrOtherFindings: 'Blunted angle',
      severityGrade: 'Mild',
      abnormalityLocationOtherSites: '{"LUNG_OPACITIES":"Apex"}',
      outcome: 'OTHER_RESPIRATORY',
      outcomeSubConditions: ['RESP_ASTHMA'],
      adviceNaat: true,
    } as Parameters<typeof assessmentToPayload>[0]);
    setup({ ...caseWithCxr(), draft: payload });
    expect(f().categories.value).toEqual(['LUNG_OPACITIES', 'OTHER_FINDINGS']);
    expect(f().otherFindings.value).toBe('Blunted angle');
    expect(f().subConditions.value).toEqual(['RESP_ASTHMA']);
    expect(f().advice.value).toEqual(['naat']);
    expect(f().otherSites.controls['LUNG_OPACITIES'].value).toBe('Apex');
    expect(submitBody().cxrInterpretationSubOptions).toBe(saved);
    expect(submitBody().cxrOtherFindings).toBe('Blunted angle');
  });

  it('ticks "None" again from a saved draft that has nothing else', () => {
    const saved = { assessmentDate: '2026-12-29', adviceNone: true } as ApiAssessmentDraft;
    setup({ ...caseWithCxr(), draft: assessmentToPayload(saved) });
    expect(f().adviceNone.value).toBeTrue();
    expect(draftBody().advice).toEqual(['NONE']);
  });
});
