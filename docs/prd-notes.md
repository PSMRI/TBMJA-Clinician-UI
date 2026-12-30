# PRD notes

## What's in it (aligned to the TBMJA PRD - Clinical Specialist)

Flow: **Home > Clinical Assessment card > Line listing (Pending / Completed) > Beneficiary card > Clinical Summary > Clinical Assessment Form.**

- **Home** - two cards: **Clinical Assessment** (all referred beneficiaries; badge = total, with "N pending · N completed" from the counts API) and **CXR Assessment** (only those whose CXR image is available, `/cxr-assessment`; each card's numbers come from `GET clinicalAssessment/counts?aiInvalidCxr=false|true`), plus the Dashboard tab. Both open the same list / detail / assessment screens; sections are defined in `features/clinical-assessment/sections.ts` (add a section there + a route entry to add another card).
- **Line listing** - tabs *Pending* (sub-tabs *Initial* / *Re-review*) and *Completed*; sort by Date listed (oldest / newest) or Name A-Z. Default order: Pending oldest first, Completed newest first. Tab, sub-tab and sort live in the URL.
- **Beneficiary card** - name, age/gender, AMRIT ID, Nikshay ID (if any), HoF/Father/Husband, phone (hidden when `9999999999`), village + area type, and result chips for TB Symptoms / CXR / NAAT.
- **Beneficiary screen** - three collapsible sections:
  1. *Clinical Summary* (vitals, chief complaint/medication table, TB symptoms answered "Yes" only, clinical signs "Present" only, risk factors, HIV, field notes; "Nothing Relevant Reported" fallbacks).
  2. *Diagnostics and CXR image viewer* (CXR result/date or reason not conducted, DICOM viewer, CXR AI report PDF, NAAT, Cy-TB and liquid culture only when available). All read-only.
  3. *Clinical Assessment Form* (visit dropdown, header, CXR quality, interpretation, outcome, advice, remarks).
- **Two assessment forms.** The CXR Assessment card uses `assessment-form.component.ts` (free-text interpretation, four outcomes). Clinical Assessment and Referrals use `structured-assessment-form.component.ts`: coded findings, each with its own sub-options and locations, seven outcomes with sub-conditions, advice and severity grade (codes in `assessment-options.ts`; `cxrInterpretationCategories` and `cxrInterpretationSubOptions` are sent as JSON strings, the locations inside the latter as `abnormalityLocation: {finding: [codes]}` and `abnormalityLocationOtherSites` as a `{finding: text}` JSON string; the Other findings text is its own `cxrOtherFindings` field). The CXR card's draft and submit calls carry the query parameter `fromCXRAssessment=true`. Shared behaviour is in `assessment-form.base.ts`. "None" advice is sent as `advice: ["NONE"]`; 
- **After Submit** the backend decides where the case goes and returns its `status` (`COMPLETED` -> Completed tab; `PENDING_RE_REVIEW` -> Pending > Re-review) plus any retest it raised, which the page shows in the confirmation.
- **Dashboard** - `POST clinicalAssessment/dashboard` (indicators 1-4 and 6-8, Sex / Age / Pregnant breakdowns) with Time Period (sent as fromDate/toDate) and Village (`GET clinicalAssessment/dashboard/villages`, sent as villageID) filters. The camp (`vanID`) filter is supported by the API but has no UI yet. Response mapping lives in `dashboard.util.ts`. It shows the seven assessment outcomes, the CXR card's four results (`cxrAssessmentResults`), chest X-ray abnormalities, severity grades as entered, and advice including "None".
- **Removed:** the CDSS knowledge-base calls (`kb/cxr-interpretation`, `kb/assessment-terms`) - those APIs do not exist, so the interpretation is free text only (no option chips, no auto-complete suggestions). The PRD asks for speech-to-text on text fields; the in-app mic button was removed - use the OS/keyboard dictation, or re-add via `assisted-textarea.component.ts`.

## PRD assumptions & open questions

Implemented as written unless listed here - please confirm with product / clinical team:

1. **CXR-less beneficiaries.** PRD enables Section 2 only if a CXR exists, but children 3-14 and "could not undergo CXR" cases must still be assessed, so neither form disables anything when there is no CXR image.
2. **"CXR image reviewed = Yes"** is referenced but never defined. Treated as *quality adequate = Yes* (and CXR available). Dashboard indicator 7 counts a CXR as reviewed once the case has a submitted assessment.
3. **Clinical interpretation dropdown options** are blank in the PRD and there is no knowledge-base API, so the interpretation is free text for now.
4. **Advice rules overlap.** "Referred to a specialist" -> Completed; if NAAT / Repeat CXR / Other is also ticked the case stays Pending > Re-review.
5. **Save draft** is not a button in the PRD but is implied ("Continue Draft", "without saving changes since the last draft").
6. **Temperature labels** (Hypothermia < 95, Normal <= 99.5, Fever > 99.5 deg F) and the **remarks "alphanumeric"** rule (letters, digits, spaces and . , - / ( ) allowed) are assumptions.
7. **Dashboard** numbering skips indicator 5 in the PRD; outcome % is out of cases with an assigned outcome.
8. **Out of scope here:** offline mode, Confirmed TB Cases / NAAT / Digital CXR modules (only routing flags exist), role-based module hiding beyond this single role, the real API contract.

## Known gaps (intentional for this first cut)

- Session storage uses Common-UI's `SessionStorageService` (ng-cryptostore). `environment.encKey` is empty in dev - set the real key per environment at deploy time, same as MMU-UI.
- No i18n, no e2e suite checked in.
