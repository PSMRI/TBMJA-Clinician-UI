import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AssessmentRecord, Case } from '../../core/models/case.model';
import { AuthService } from '../../core/services/auth.service';
import { CaseDetailComponent } from './case-detail.component';
import { buildCase } from '../../testing/case-fixtures';
import { CasesService } from './cases.service';

const record = (n: number, over: Partial<AssessmentRecord> = {}): AssessmentRecord => ({
  id: String(100 + n),
  visitNo: n,
  specialistName: `Dr. ${n}`,
  specialistType: 'Chest Physician',
  submittedAt: `2026-11-${10 + n}T10:00:00`,
  assessmentDate: `2026-11-${10 + n}`,
  cxrQualityAdequate: true,
  interpretationOptions: [],
  interpretationText: `Interpretation of visit ${n}`,
  notes: `Notes of visit ${n} with enough characters`,
  outcome: 'inconclusive',
  advice: ['naat'],
  otherInvestigationDetails: '',
  remarks: '',
  ...over,
});

/** An open (re-review) case with two submitted visits, and no X-ray image so the viewer stays out of the test. */
const openCase = (): Case =>
  buildCase({
    status: 'pending',
    pendingType: 're-review',
    assessments: [record(1), record(2, { outcome: 'normal', advice: [] })],
    hasDraft: false,
    draftEditable: true,
    lock: { byDoctor: 'Dr X', mine: true, lockedUntil: null },
  });

describe('CaseDetailComponent - visits in the Clinical Assessment Form', () => {
  let fixture: ComponentFixture<CaseDetailComponent>;
  const el = () => fixture.nativeElement as HTMLElement;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cmp = () => fixture.componentInstance as any;

  async function open(c: Case) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: CasesService, useValue: { get: () => of(c) } },
        {
          provide: AuthService,
          useValue: {
            user: signal({
              userId: 1,
              userName: 'd',
              fullName: 'Dr X',
              specialistType: 'Chest Physician',
              mappedLocation: 'L',
            }),
            token: 't',
          },
        },
      ],
    });
    fixture = TestBed.createComponent(CaseDetailComponent);
    fixture.componentRef.setInput('id', '1');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    cmp().formOpen.set(true);
    fixture.detectChanges();
  }

  const forms = () => [...el().querySelectorAll('app-assessment-form')] as HTMLElement[];
  const labels = (root: ParentNode) =>
    [...root.querySelectorAll('button')].map((b) => b.textContent?.trim());

  it('an open case offers every submitted visit plus the current assessment, in order', async () => {
    await open(openCase());
    const opts = cmp().visitOptions() as { value: string; label: string }[];
    expect(opts.map((o) => o.value)).toEqual(['101', '102', 'current']);
    expect(opts[0].label).toContain('Visit 1');
    expect(opts[1].label).toContain('Visit 2');
    expect(opts[1].label).toContain('Normal');
    expect(opts[2].label).toBe('Visit 3 · new assessment');
    expect(el().querySelector('z-select[aria-label="Visit"]')).toBeTruthy();
  });

  it('starts on the editable current assessment', async () => {
    await open(openCase());
    expect(cmp().selectedVisit()).toBe('current');
    expect(forms().length).toBe(1);
    expect(labels(forms()[0])).toContain('Submit');
  });

  it('a draft shows as "draft in progress" on the current entry', async () => {
    const c = openCase();
    c.hasDraft = true;
    await open(c);
    const opts = cmp().visitOptions() as { label: string }[];
    expect(opts.at(-1)!.label).toBe('Visit 3 · draft in progress');
  });

  it("selecting a submitted visit shows that visit's data read-only, with no action buttons", async () => {
    await open(openCase());
    cmp().selectedVisit.set('101');
    fixture.detectChanges();
    const all = forms();
    expect(all.length).toBe(2); // the hidden current form + the visit view
    const view = all[1];
    expect((view.querySelector('#notes') as HTMLTextAreaElement).value).toBe(
      'Notes of visit 1 with enough characters',
    );
    expect(view.querySelector('#notes')!.hasAttribute('disabled')).toBeTrue();
    const l = labels(view);
    expect(l).not.toContain('Submit');
    expect(l).not.toContain('Save draft');
    expect(el().textContent).toContain('Submitted by Dr. 1');
  });

  it('switching to another visit shows that visit instead', async () => {
    await open(openCase());
    cmp().selectedVisit.set('101');
    fixture.detectChanges();
    cmp().selectedVisit.set('102');
    fixture.detectChanges();
    const view = forms()[1];
    expect((view.querySelector('#notes') as HTMLTextAreaElement).value).toBe(
      'Notes of visit 2 with enough characters',
    );
    expect(el().textContent).toContain('Submitted by Dr. 2');
  });

  it('keeps the current assessment (hidden) so unsaved edits survive looking at another visit', async () => {
    await open(openCase());
    const current = forms()[0];
    cmp().selectedVisit.set('101');
    fixture.detectChanges();
    expect(forms()[0]).toBe(current); // same element, not re-created
    expect((current.parentElement as HTMLElement).hasAttribute('hidden')).toBeTrue();
    cmp().selectedVisit.set('current');
    fixture.detectChanges();
    expect((current.parentElement as HTMLElement).hasAttribute('hidden')).toBeFalse();
    expect(forms().length).toBe(1); // the visit view is gone
  });

  it('a completed case lists only its visits and opens on the latest, read-only', async () => {
    const c = openCase();
    c.status = 'completed';
    c.pendingType = undefined;
    c.draftEditable = false;
    await open(c);
    const opts = cmp().visitOptions() as { value: string }[];
    expect(opts.map((o) => o.value)).toEqual(['101', '102']);
    expect(cmp().selectedVisit()).toBe('102');
    expect(forms().length).toBe(1);
    expect((forms()[0].querySelector('#notes') as HTMLTextAreaElement).value).toBe(
      'Notes of visit 2 with enough characters',
    );
    expect(labels(forms()[0])).not.toContain('Submit');
  });

  it('with no submitted visits there is nothing to choose, so no dropdown', async () => {
    const c = openCase();
    c.assessments = [];
    await open(c);
    expect(el().querySelector('z-select[aria-label="Visit"]')).toBeNull();
    expect(forms().length).toBe(1);
  });

  it('no longer lists previous visits as text under the form', async () => {
    await open(openCase());
    expect(el().textContent).not.toContain('Results of previous visits');
  });
});
