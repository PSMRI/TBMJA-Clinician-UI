import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { Case, QUALITY_INADEQUATE_REMARK } from '../../core/models/case.model';
import { caseWithCxr, caseWithoutCxr } from '../../testing/case-fixtures';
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
  const button = (label: string) =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find((b) =>
      b.textContent?.trim().startsWith(label),
    )!;
  const withCxr = caseWithCxr;
  const withoutCxr = caseWithoutCxr;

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

  describe('drafts are saved only by the Save draft button', () => {
    const edit = (value: string) => {
      f().controls.notes.setValue(value);
      f().controls.notes.markAsDirty(); // what typing in the UI does
    };

    it('does NOT save when fields change, however long the doctor waits', fakeAsync(() => {
      setup(withCxr());
      const spy = spyOn(cmp.saveDraft, 'emit');
      edit('Cough');
      edit('Cough for 3 weeks');
      f().controls.outcome.setValue('normal');
      tick(60_000);
      expect(spy).not.toHaveBeenCalled();
    }));

    it('the Save draft button saves what is in the form right now', () => {
      setup(withCxr());
      const spy = spyOn(cmp.saveDraft, 'emit');
      edit('Cough for 3 weeks');
      button('Save draft').click();
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy).toHaveBeenCalledWith(jasmine.objectContaining({ notes: 'Cough for 3 weeks' }));
    });

    it('saves a half-filled form too (no validation)', () => {
      setup(withCxr());
      const spy = spyOn(cmp.saveDraft, 'emit');
      expect(f().valid).toBeFalse();
      button('Save draft').click();
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('shows "Unsaved changes" after an edit, until the draft is saved', () => {
      setup(withCxr());
      const el = fixture.nativeElement as HTMLElement;
      expect(el.textContent).not.toContain('Unsaved changes');
      edit('Cough for 3 weeks');
      fixture.detectChanges();
      expect(el.textContent).toContain('Unsaved changes');
      fixture.componentRef.setInput('draftStatus', { state: 'saved', at: new Date() });
      cmp.markSaved();
      fixture.detectChanges();
      expect(el.textContent).not.toContain('Unsaved changes');
      expect(el.textContent).toContain('Draft saved');
    });

    it('does not claim "Draft saved" once the doctor edits again', () => {
      setup(withCxr());
      const el = fixture.nativeElement as HTMLElement;
      fixture.componentRef.setInput('draftStatus', { state: 'saved', at: new Date() });
      cmp.markSaved();
      fixture.detectChanges();
      expect(el.textContent).toContain('Draft saved');
      edit('One more change');
      fixture.detectChanges();
      expect(el.textContent).toContain('Unsaved changes');
      expect(el.textContent).not.toContain('Draft saved');
    });

    it('shows saving and failure states', () => {
      setup(withCxr());
      const el = fixture.nativeElement as HTMLElement;
      fixture.componentRef.setInput('draftStatus', { state: 'saving' });
      fixture.detectChanges();
      expect(el.textContent).toContain('Saving draft');
      fixture.componentRef.setInput('draftStatus', {
        state: 'error',
        message: 'Case already submitted',
      });
      fixture.detectChanges();
      expect(el.textContent).toContain('Draft not saved: Case already submitted');
    });
  });

  describe('read-only until the doctor may edit (draftEditable)', () => {
    const el = () => fixture.nativeElement as HTMLElement;

    it('editable: Save draft and Submit are enabled', () => {
      setup(withCxr());
      expect(button('Save draft').hasAttribute('disabled')).toBeFalse();
      expect(button('Submit').hasAttribute('disabled')).toBeFalse();
      expect(f().controls.notes.enabled).toBeTrue();
    });

    it('not editable: every field is disabled and Save draft / Submit are disabled', () => {
      setup(withCxr());
      fixture.componentRef.setInput('editable', false);
      fixture.detectChanges();
      expect(f().disabled).toBeTrue();
      expect(button('Save draft').hasAttribute('disabled')).toBeTrue();
      expect(button('Submit').hasAttribute('disabled')).toBeTrue();
      // the controls that are not part of the reactive form are locked too
      expect(
        el().querySelector('app-assisted-textarea textarea')!.hasAttribute('disabled'),
      ).toBeTrue();
      expect(
        [...el().querySelectorAll('input[type=checkbox]')].every((i) => i.hasAttribute('disabled')),
      ).toBeTrue();
    });

    it('not editable: Submit and Save draft do nothing', () => {
      setup(withCxr());
      const submitted = spyOn(cmp.submitted, 'emit');
      const saveDraft = spyOn(cmp.saveDraft, 'emit');
      fixture.componentRef.setInput('editable', false);
      fixture.detectChanges();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (cmp as any).submit();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (cmp as any).onSaveDraft();
      expect(submitted).not.toHaveBeenCalled();
      expect(saveDraft).not.toHaveBeenCalled();
    });

    it('becoming editable re-enables the fields according to the PRD rules', () => {
      setup(withCxr());
      f().controls.cxrQualityAdequate.setValue(false); // inadequate: only remarks stays enabled
      fixture.componentRef.setInput('editable', false);
      fixture.detectChanges();
      fixture.componentRef.setInput('editable', true);
      fixture.detectChanges();
      expect(f().controls.remarks.enabled).toBeTrue();
      expect(f().controls.notes.disabled).toBeTrue(); // still off: quality is not adequate
      expect(f().controls.cxrQualityAdequate.enabled).toBeTrue();
      expect(button('Submit').hasAttribute('disabled')).toBeFalse();
    });

    it('shows a saved draft read-only', () => {
      const c = withCxr();
      c.draft = {
        assessmentDate: '2026-11-27',
        cxrQualityAdequate: true,
        interpretationOptions: [],
        interpretationText: 'Right upper zone opacity',
        notes: 'Cough for 3 weeks',
        outcome: null,
        advice: [],
        otherInvestigationDetails: '',
        remarks: '',
      };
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
      fixture.componentRef.setInput('editable', false);
      fixture.detectChanges();
      cmp = fixture.componentInstance;
      expect(f().controls.notes.value).toBe('Cough for 3 weeks');
      expect(f().disabled).toBeTrue();
    });
  });

  describe('viewing a submitted visit (prefill, no actions)', () => {
    const visit = {
      id: '9',
      visitNo: 1,
      specialistName: 'Dr. A',
      specialistType: 'Chest Physician',
      submittedAt: '2026-11-20T10:00:00',
      assessmentDate: '2026-11-20',
      cxrQualityAdequate: true as boolean | null,
      interpretationOptions: [] as string[],
      interpretationText: 'Right upper zone opacity',
      notes: 'Cough for 3 weeks with night sweats',
      outcome: 'abnormal-tb' as const,
      advice: [] as ('naat' | 'repeat-cxr' | 'refer-specialist' | 'other')[],
      otherInvestigationDetails: '',
      remarks: 'Start evaluation',
    };
    const open = (over: Partial<typeof visit> = {}, showActions = false) => {
      TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting()],
      });
      fixture = TestBed.createComponent(AssessmentFormComponent);
      fixture.componentRef.setInput('case', withCxr());
      fixture.componentRef.setInput('specialist', {
        userId: 1,
        userName: 'd',
        fullName: 'Dr X',
        specialistType: 'Chest Physician',
        mappedLocation: 'L',
      });
      fixture.componentRef.setInput('prefill', { ...visit, ...over });
      fixture.componentRef.setInput('editable', false);
      fixture.componentRef.setInput('showActions', showActions);
      fixture.detectChanges();
      cmp = fixture.componentInstance;
      return fixture.nativeElement as HTMLElement;
    };

    it("shows that visit's values, read-only", () => {
      open();
      expect(f().controls.interpretation.controls.text.value).toBe('Right upper zone opacity');
      expect(f().controls.notes.value).toBe('Cough for 3 weeks with night sweats');
      expect(f().controls.outcome.value).toBe('abnormal-tb');
      expect(f().controls.remarks.value).toBe('Start evaluation');
      expect(f().disabled).toBeTrue();
    });

    it('has no Save draft / Submit / Cancel buttons', () => {
      const el = open();
      const labels = [...el.querySelectorAll('button')].map((b) => b.textContent?.trim());
      expect(labels).not.toContain('Save draft');
      expect(labels).not.toContain('Submit');
      expect(labels).not.toContain('Cancel');
    });

    it('shows the action buttons again when asked to (the current assessment)', () => {
      const el = open({}, true);
      expect([...el.querySelectorAll('button')].map((b) => b.textContent?.trim())).toContain(
        'Save draft',
      );
    });

    it('a visit where the CXR quality was not adequate shows only the remarks', () => {
      open({
        cxrQualityAdequate: false,
        remarks: 'Image blurred',
        notes: '',
        interpretationText: '',
        outcome: undefined as never,
      });
      expect(f().controls.remarks.value).toBe('Image blurred');
      expect(fixture.nativeElement.textContent).toContain('Only Remarks can be entered');
    });
  });

  it('makes no knowledge-base (kb/...) requests - those APIs do not exist', () => {
    setup(withCxr());
    TestBed.inject(HttpTestingController).expectNone((r) => r.url.includes('/kb/'));
    expect(true).toBeTrue();
  });
});
