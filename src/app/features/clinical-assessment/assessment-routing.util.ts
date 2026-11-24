import { AssessmentPayload, RoutingResult } from '../../core/models/case.model';

/**
 * Where a case goes after the specialist SUBMITS an assessment (PRD "Assessment Outcome" and
 * "Recommended Advice" rules). Pure so the mock backend, UI messages and tests share one rule set.
 */
export function routeAfterSubmit(
  p: Pick<AssessmentPayload, 'cxrQualityAdequate' | 'outcome' | 'advice'>,
): RoutingResult {
  const none: RoutingResult = { status: 'pending', movedToConfirmedTb: false, relistedIn: [] };

  // Inadequate CXR quality: no outcome; goes to Pending > Re-review.
  if (p.cxrQualityAdequate === false) return { ...none, pendingType: 're-review' };

  switch (p.outcome) {
    case 'abnormal-tb':
      return { status: 'completed', movedToConfirmedTb: true, relistedIn: [] };
    case 'normal':
    case 'abnormal-not-tb':
      return { status: 'completed', movedToConfirmedTb: false, relistedIn: [] };
    case 'inconclusive': {
      const relistedIn: RoutingResult['relistedIn'] = [];
      if (p.advice.includes('naat')) relistedIn.push('naat');
      if (p.advice.includes('repeat-cxr')) relistedIn.push('digital-cxr');
      const needsMoreWork = relistedIn.length > 0 || p.advice.includes('other');
      // Referral to a specialist/higher centre is itself an assigned outcome => Completed,
      // unless other follow-up work (NAAT / CXR / other investigations) is also pending.
      if (!needsMoreWork && p.advice.includes('refer-specialist')) {
        return { status: 'completed', movedToConfirmedTb: false, relistedIn: [] };
      }
      return { ...none, pendingType: 're-review', relistedIn };
    }
    default:
      return { ...none, pendingType: 're-review' };
  }
}

/** Human-readable result of a submit, shown in the confirmation toast. */
export function describeRouting(r: RoutingResult): string {
  if (r.movedToConfirmedTb)
    return 'Assessment completed. Beneficiary moved to Confirmed TB Cases for counselling and contact tracing.';
  if (r.status === 'completed') return 'Assessment completed.';
  const parts = ['Moved to Pending > Re-review.'];
  if (r.relistedIn.includes('naat')) parts.push('Re-listed in the NAAT card.');
  if (r.relistedIn.includes('digital-cxr'))
    parts.push('Re-listed in the Digital Chest X-ray card.');
  return parts.join(' ');
}
