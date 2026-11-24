import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Case, QUALITY_INADEQUATE_REMARK } from '../../core/models/case.model';
import { seedCases } from '../../core/mock/mock-data';
import { AssessmentFormComponent } from './assessment-form.component';

describe('AssessmentFormComponent (PRD rules)', () => {
  let fixture: ComponentFixture<AssessmentFormComponent>;
  let cmp: AssessmentFormComponent;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const f = () => (cmp as any).form as AssessmentFormComponent['form'];

  const setup = (c: Case) => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(AssessmentFormComponent);
    fixture.componentRef.setInput('case', c);
    fixture.componentRef.setInput('specialist', {
      userId: 1,
      userName: 'd',
      fullName: 'Dr X',
      specialistType: 'Chest Physician',
      mappedLocation: 'L',
    });
    fixture.detectChanges();
    cmp = fixture.componentInstance;
  };
  const withCxr = () => structuredClone(seedCases().find((c) => c.id === 'C-2001')!); // abnormal CXR, initial
  const withoutCxr = () => structuredClone(seedCases().find((c) => c.id === 'C-2003')!); // pregnant, no CXR

  afterEach(() => TestBed.inject(HttpTestingController).match(() => true));

  it('requires interpretation, notes (>=10 chars) and outcome', () => {
    setup(withCxr());
    expect(f().valid).toBeFalse();
    f().controls.interpretation.controls.options.setValue(['Consolidation']);
    f().controls.notes.setValue('too short');
    f().controls.outcome.setValue('normal');
    expect(f().controls.notes.errors?.['minlength']).toBeTruthy();
    f().controls.notes.setValue('Long enough assessment notes.');
    expect(f().valid).toBeTrue();
  });

  it('accepts free-text interpretation instead of dropdown options, max 500 chars', () => {
    setup(withCxr());
    f().controls.interpretation.controls.text.setValue('Right upper zone opacity');
    expect(f().controls.interpretation.valid).toBeTrue();
    f().controls.interpretation.controls.text.setValue('x'.repeat(501));
    expect(f().controls.interpretation.controls.text.errors?.['maxlength']).toBeTruthy();
  });

  it('quality = No disables everything except remarks and auto-fills the remark', () => {
    setup(withCxr());
    f().controls.cxrQualityAdequate.setValue(false);
    expect(f().controls.interpretation.disabled).toBeTrue();
    expect(f().controls.notes.disabled).toBeTrue();
    expect(f().controls.outcome.disabled).toBeTrue();
    expect(f().controls.remarks.enabled).toBeTrue();
    expect(f().controls.remarks.value).toBe(QUALITY_INADEQUATE_REMARK);
    expect(f().valid).toBeTrue(); // can submit with nothing else

    f().controls.cxrQualityAdequate.setValue(true);
    expect(f().controls.notes.enabled).toBeTrue();
    expect(f().controls.remarks.value).toBe('');
  });

  it('advice is enabled and required only when outcome is inconclusive; "other" needs details', () => {
    setup(withCxr());
    expect(f().controls.advice.disabled).toBeTrue();
    f().controls.outcome.setValue('inconclusive');
    expect(f().controls.advice.enabled).toBeTrue();
    expect(f().controls.advice.errors?.['required']).toBeTruthy();
    f().controls.advice.setValue(['other']);
    expect(f().controls.otherDetails.enabled).toBeTrue();
    expect(f().controls.otherDetails.errors?.['required']).toBeTruthy();
    f().controls.advice.setValue(['naat']);
    expect(f().controls.otherDetails.disabled).toBeTrue();
    f().controls.outcome.setValue('normal');
    expect(f().controls.advice.disabled).toBeTrue();
  });

  it('beneficiaries without a CXR: CXR-specific fields disabled, notes/outcome still available', () => {
    setup(withoutCxr());
    expect(f().controls.cxrQualityAdequate.disabled).toBeTrue();
    expect(f().controls.interpretation.disabled).toBeTrue();
    expect(f().controls.notes.enabled).toBeTrue();
    expect(f().controls.outcome.enabled).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('CXR not available');
  });

  it('assessment date: not in the future and not before the latest evidence date', () => {
    setup(withCxr());
    const d = f().controls.assessmentDate;
    d.setValue('2999-01-01');
    expect(d.errors?.['future']).toBeTrue();
    d.setValue('2000-01-01');
    expect(d.errors?.['beforeEvidence']).toBeTrue();
  });

  it('remarks: max 200 chars and alphanumeric', () => {
    setup(withCxr());
    const r = f().controls.remarks;
    r.setValue('ok remark, 123');
    expect(r.valid).toBeTrue();
    r.setValue('bad <script> remark');
    expect(r.errors?.['pattern']).toBeTruthy();
    r.setValue('a'.repeat(201));
    expect(r.errors?.['maxlength']).toBeTruthy();
  });

  it('emits only applicable values on submit (stale hidden advice is dropped)', () => {
    setup(withCxr());
    const spy = spyOn(cmp.submitted, 'emit');
    f().patchValue({
      notes: 'Reviewed fully, normal CXR.',
      outcome: 'inconclusive',
      advice: ['naat'],
    });
    f().controls.interpretation.controls.options.setValue(['Normal study']);
    f().controls.outcome.setValue('normal'); // advice now disabled
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (cmp as any).submit();
    expect(spy).toHaveBeenCalledWith(
      jasmine.objectContaining({ outcome: 'normal', advice: [], otherInvestigationDetails: '' }),
    );
  });
});
