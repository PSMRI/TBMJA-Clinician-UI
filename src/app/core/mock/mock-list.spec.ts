import { seedCases } from './mock-data';
import { queryCases, toApiCase } from './mock-list';

describe('mock clinicalAssessment/list', () => {
  const all = seedCases();
  const pending = all.filter((c) => c.status === 'pending');
  const reReview = pending.filter((c) => c.pendingType === 're-review');

  it('splits pending into initial and re-review', () => {
    const initial = queryCases(all, { tab: 'PENDING', type: 'INITIAL' });
    const rr = queryCases(all, { tab: 'PENDING', type: 'RE_REVIEW' });
    expect(initial.total).toBe(pending.length - reReview.length);
    expect(rr.total).toBe(reReview.length);
  });

  it('returns completed cases on the completed tab', () => {
    expect(queryCases(all, { tab: 'COMPLETED' }).total).toBe(all.length - pending.length);
  });

  it('pages the results and reports the total across pages', () => {
    const first = queryCases(all, { tab: 'PENDING', type: 'INITIAL', page: 0, size: 5 });
    const second = queryCases(all, { tab: 'PENDING', type: 'INITIAL', page: 1, size: 5 });
    expect(first.cases.length).toBe(5);
    expect(first.total).toBe(second.total);
    expect(second.cases.map((c) => c.caseID)).not.toEqual(first.cases.map((c) => c.caseID));
  });

  it('sorts by name and by date', () => {
    const names = queryCases(all, { tab: 'PENDING', type: 'INITIAL', sort: 'NAME_AZ' }).cases.map(
      (c) => c.beneficiary.fullName,
    );
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));

    const dates = queryCases(all, {
      tab: 'PENDING',
      type: 'INITIAL',
      sort: 'DATE_LISTED_NEWEST',
    }).cases.map((c) => c.dateListed);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('searches by name, case-insensitively', () => {
    const first = pending[0].name;
    const hit = queryCases(all, { tab: 'PENDING', type: 'INITIAL', search: first.toLowerCase() });
    expect(hit.cases.every((c) => c.beneficiary.fullName.includes(first.toUpperCase()))).toBeTrue();
    expect(queryCases(all, { tab: 'PENDING', search: 'zzz-no-such-person' }).total).toBe(0);
  });

  it('produces the API shape (numeric ids, upper-case indicators)', () => {
    const c = toApiCase(all[0]);
    expect(typeof c.caseID).toBe('number');
    expect(['SYMPTOMATIC', 'ASYMPTOMATIC']).toContain(c.indicators.symptoms);
    expect(c.camp?.vanName).toBeTruthy();
  });

  it('shows a mock review claim as in review by me, with the end time', () => {
    const target = queryCases(all, { tab: 'PENDING', type: 'INITIAL' }).cases[0];
    const key = all.find((c) => Number(c.id.replace(/\D/g, '')) === target.caseID)!.id;
    const lockedUntil = new Date(Date.now() + 60_000).toISOString();
    const page = queryCases(
      all,
      { tab: 'PENDING', type: 'INITIAL' },
      { [key]: { byDoctor: 'Dr. Priya Sharma', lockedUntil } },
    );
    const hit = page.cases.find((c) => c.caseID === target.caseID)!;
    expect(hit.inReview).toEqual({
      inReview: true,
      byDoctor: 'Dr. Priya Sharma',
      mine: true,
      lockedUntil,
    });
    expect(page.cases.filter((c) => c.inReview.inReview).length).toBe(1);
  });
});
