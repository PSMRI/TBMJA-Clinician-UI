import { describeRouting, routeAfterSubmit } from './assessment-routing.util';

describe('routeAfterSubmit', () => {
  it('inadequate CXR quality -> Pending / Re-review, no outcome', () => {
    expect(routeAfterSubmit({ cxrQualityAdequate: false, outcome: null, advice: [] })).toEqual({
      status: 'pending',
      pendingType: 're-review',
      movedToConfirmedTb: false,
      relistedIn: [],
    });
  });

  it('Abnormal - Suggestive of TB -> Completed and moved to Confirmed TB Cases', () => {
    const r = routeAfterSubmit({ cxrQualityAdequate: true, outcome: 'abnormal-tb', advice: [] });
    expect(r.status).toBe('completed');
    expect(r.movedToConfirmedTb).toBeTrue();
  });

  for (const outcome of ['normal', 'abnormal-not-tb'] as const) {
    it(`${outcome} -> Completed, not Confirmed TB`, () => {
      const r = routeAfterSubmit({ cxrQualityAdequate: true, outcome, advice: [] });
      expect(r.status).toBe('completed');
      expect(r.movedToConfirmedTb).toBeFalse();
    });
  }

  it('inconclusive + NAAT and repeat CXR -> Pending / Re-review and re-listed in both referral cards', () => {
    const r = routeAfterSubmit({
      cxrQualityAdequate: true,
      outcome: 'inconclusive',
      advice: ['naat', 'repeat-cxr'],
    });
    expect(r).toEqual({
      status: 'pending',
      pendingType: 're-review',
      movedToConfirmedTb: false,
      relistedIn: ['naat', 'digital-cxr'],
    });
  });

  it('inconclusive + other investigations -> Pending / Re-review, not re-listed', () => {
    const r = routeAfterSubmit({
      cxrQualityAdequate: true,
      outcome: 'inconclusive',
      advice: ['other'],
    });
    expect(r.status).toBe('pending');
    expect(r.pendingType).toBe('re-review');
    expect(r.relistedIn).toEqual([]);
  });

  it('inconclusive + referral only -> Completed', () => {
    expect(
      routeAfterSubmit({
        cxrQualityAdequate: true,
        outcome: 'inconclusive',
        advice: ['refer-specialist'],
      }).status,
    ).toBe('completed');
  });

  it('inconclusive + referral AND NAAT -> stays Pending / Re-review', () => {
    expect(
      routeAfterSubmit({
        cxrQualityAdequate: true,
        outcome: 'inconclusive',
        advice: ['refer-specialist', 'naat'],
      }).status,
    ).toBe('pending');
  });

  it('describes routing for the confirmation message', () => {
    expect(
      describeRouting(
        routeAfterSubmit({ cxrQualityAdequate: true, outcome: 'abnormal-tb', advice: [] }),
      ),
    ).toContain('Confirmed TB Cases');
    expect(
      describeRouting(
        routeAfterSubmit({ cxrQualityAdequate: true, outcome: 'inconclusive', advice: ['naat'] }),
      ),
    ).toContain('NAAT card');
  });
});
