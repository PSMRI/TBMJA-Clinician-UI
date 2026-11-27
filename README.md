# Doctors UI

Angular app for **Clinical Specialists** (TBMJA): review referred beneficiaries, read their CXR, and record a clinical assessment.
Built on the same foundations as `MMU-UI` (Angular 20, standalone components, Tailwind v4 with the AMRIT blue/white tokens, `{statusCode, data, errorMessage}` API envelope, session-token auth).

## Stack

| Concern    | Choice                                                                         |
| ---------- | ------------------------------------------------------------------------------ |
| Framework  | Angular **20** (current LTS line, same as MMU-UI), standalone + signals, TS 5.9 |
| Node       | **22 LTS** (`.nvmrc`) - Angular 20 supports 20.19+ / 22.12+ / 24, **not** 25     |
| Styling    | Tailwind CSS v4 (`src/tailwind.css` = MMU-UI tokens) + `Common-UI/v2/ui` (ZardUI) components |
| DICOM      | Cornerstone3D **2.19** (`core`, `tools`, `dicom-image-loader`), pinned exactly   |
| Dialogs    | `ZardDialogService` (Common-UI) behind `ConfirmationService`                    |
| Toasts     | `ngx-sonner`                                                                    |

## X-ray annotations

On a pending case the doctor can mark regions of the X-ray (**Box**, **Oval**, **Arrow**), write a comment for each, and press **Save annotations**. Each mark gets a numbered marker; the **Annotations** panel lists them (click to edit or delete). Saved marks are redrawn the next time the case is opened, and are read-only once the assessment is submitted. Leaving the page with unsaved annotations asks for confirmation. Saving is independent of the assessment form: `POST cases/:id/annotations` (placeholder path; the mock backend stores them with the case). Marks are stored verbatim as the viewer library's annotation objects (`ImageAnnotation.shape`) plus the comment, author and time. Length / angle tools exist but are off (`environment.viewer.measurements`) because pixel spacing isn't calibrated.

## Common-UI (shared platform UI)

`Common-UI/` is a git submodule (`github.com/PSMRI/Common-UI`), pinned to the same commit as MMU-UI, imported via the `Common-UI/v2/*` path alias. After cloning run `git submodule update --init`. doctors-ui uses its button, input, form, select, radio, radio-group, checkbox, toggle-group, dialog, loader and toast components and its session-storage service. Still app-specific because the kit has no URL-driven equivalent: the Pending/Completed tab strip (kit tabs cannot be driven from query params) and the collapsible sections (kit accordion has no controlled/default-open state).

## Run

```bash
nvm use            # Node 22
npm install        # postinstall patches Cornerstone codecs for esbuild (see below)
npm start          # http://localhost:4200  - uses the in-browser mock API
npm test           # Karma + Jasmine
npm run lint
npm run build      # production
```

**Demo login:** `doctor` / `Doctor@123` (mock API, development only). The mock serves 18 sample beneficiaries across every listing rule and queue.

## What's in it (aligned to the TBMJA PRD - Clinical Specialist)

Flow: **Home > Clinical Assessment card > Line listing (Pending / Completed) > Beneficiary card > Clinical Summary > Start Assessment.**

- **Home** - two cards (badge = Pending + Completed): **Clinical Assessment** (all referred beneficiaries) and **CXR Assessment** (only those whose CXR image is available, `/cxr-assessment`), plus the Dashboard tab. Both open the same list / detail / assessment screens; sections are defined in `features/clinical-assessment/sections.ts` (add a section there + a route entry to add another card).
- **Line listing** - tabs *Pending* (sub-tabs *Initial* / *Re-review*) and *Completed*; sort by Date listed (oldest / newest) or Name A-Z. Default order: Pending oldest first, Completed newest first. Tab, sub-tab and sort live in the URL.
- **Beneficiary card** - name, age/gender, AMRIT ID, Nikshay ID (if any), HoF/Father/Husband, phone (hidden when `9999999999`), village + area type, and result chips for TB Symptoms / CXR / NAAT.
- **Beneficiary screen** - three collapsible sections:
  1. *Clinical Summary* (vitals, chief complaint/medication table, TB symptoms answered "Yes" only, clinical signs "Present" only, risk factors, HIV, field notes; "Nothing Relevant Reported" fallbacks).
  2. *Diagnostics and CXR image viewer* (CXR result/date or reason not conducted, DICOM viewer, CXR AI report PDF, NAAT, Cy-TB and liquid culture only when available). All read-only.
  3. *Clinical Assessment Form* (header, CXR quality, interpretation options + free text, notes, outcome, advice, remarks, previous visits). Entry button: *Start Assessment* / *Continue Draft* / *Review New Evidence*.
- **Routing after Submit** (`assessment-routing.util.ts`, unit-tested, shared by UI + mock API): Normal / Not suggestive of TB -> Completed; Suggestive of TB -> Completed + Confirmed TB Cases; Inconclusive + NAAT / Repeat CXR -> Pending > Re-review and re-listed in the NAAT / Digital CXR card; Other investigations -> Pending > Re-review; Referral only -> Completed; CXR quality "No" -> Pending > Re-review with the auto remark.
- **Dashboard** - indicators 1-4 and 6-8 with Time Period and Village filters and Sex / Age / Pregnant breakdowns.
- Knowledge-base auto-complete on assessment text fields (mock CDSS list for now). The PRD asks for speech-to-text on text fields; the in-app mic button was removed - use the OS/keyboard dictation, or re-add via `assisted-textarea.component.ts`.

## Architecture (mirrors MMU-UI, modernised)

```
src/app
├─ core/
│  ├─ interceptors/   auth (token header) -> loading (spinner) -> error (401/5002/5xx) -> mock-api (dev only)
│  ├─ guards/         authGuard (server-validated), loginRedirectGuard, unsavedChangesGuard
│  ├─ services/       AuthService, SessionStorageService, SessionTimeoutService,
│  │                  ConfirmationService, SpinnerService
│  ├─ error/          GlobalErrorHandler + ErrorStateService (toast / fatal)
│  ├─ mock/           in-browser fake backend  <- delete when real API exists
│  └─ models/
├─ shared/components/ ErrorBoundary, Spinner, ConfirmDialog
└─ features/
   ├─ auth/                login
   ├─ layout/              authenticated shell (Home / Dashboard tabs)
   ├─ home/                Clinical Assessment card
   ├─ clinical-assessment/ line list, beneficiary card, detail page, summary, diagnostics,
   │                       assessment form, routing rules, CasesService, KnowledgeBaseService
   ├─ dashboard/           indicators + pure aggregation (dashboard.util.ts)
   └─ viewer/dicom-viewer/ Cornerstone engine, tool registry, viewer component
```

| MMU-UI                                      | doctors-ui                                                                           |
| ------------------------------------------- | ------------------------------------------------------------------------------------ |
| `HttpInterceptorService` (one big class)    | Three small functional interceptors; session timer lives in `SessionTimeoutService`   |
| `AuthGuard` calls `validateSessionKey`      | `authGuard` does the same, function-based                                             |
| `ConfirmationService` + `CommonDialog`      | `ConfirmationService.confirm()/alert()` on `ZardDialogService` (Common-UI)            |
| `GlobalErrorHandler` (log + rethrow)        | Logs, then flips `ErrorBoundary` to a recoverable fallback                            |
| `CanDeactivateGuardService`                 | `unsavedChangesGuard` + confirmation modal                                            |
| 27 min idle warning, extend or logout       | Same, `environment.sessionWarnAfterMs`                                                |
| 5002 only handled inside `catchError`       | 5002 (HTTP 200) is detected on the *success* path, where it actually arrives          |

Session expiry (401 or 5002) is funnelled through `SessionTimeoutService.expire()`, which is guarded so a burst of failing calls shows a single dialog.

## Connecting the real backend

1. `src/environments/*.ts` - set `apiBaseUrl`, `useMockApi: false`.
2. Remove `mockApiInterceptor` from `app.config.ts` and delete `core/mock/`.
3. Adjust endpoint paths in `AuthService` / `PatientsService` (all HTTP is in those two files).
4. `Patient.dicomUrl` must be reachable by the browser (WADO-URI, or put a proxy in front of PACS). Image requests already carry the `Authorization` header (`CornerstoneEngine.initDicomLoader`).

## DICOM viewer & annotations (future-proofing)

All Cornerstone code is in `features/viewer/dicom-viewer/`:

- `cornerstone-engine.service.ts` - the only place that touches Cornerstone; exposes a small `ViewerHandle`.
- `viewer-tools.ts` - **tool registry**. Length, Angle, Rectangle, Ellipse and Arrow-note tools are already registered but hidden by `environment.viewer.annotations`.
- `dicom-viewer.component` - toolbar is generated from the registry.

**To turn annotations on:** set `viewer.annotations: true` in the environment. To add another tool, append one line to `VIEWER_TOOLS`.
**To persist annotations later:** add `getAnnotations()/setAnnotations()` to `ViewerHandle` (Cornerstone: `annotation.state.getAllAnnotations()` / `addAnnotation()`) and save them with the recommendation via `PatientsService`.
Also supported by the library when needed: multiple series/stack scrolling, MPR, segmentation, and compressed transfer syntaxes (JPEG, JPEG-LS, JPEG2000, HTJ2K - decoders are already bundled).

Sample studies in `public/dicom/` (the mock patients cycle through them):

| File | What it is | Why it's useful |
| --- | --- | --- |
| `real-chest-cr.dcm` | Real chest CR, 440x440, 10-bit, MONOCHROME1 | Inverted photometric interpretation (re-saved with a Part 10 header; pixel data untouched) |
| `real-hand-dx.dcm` | Real GE digital X-ray of hands, 14-bit | Larger image, embedded VOI windows |
| `real-dx-jpeg2000.dcm` | Real DX, 16-bit, JPEG2000 lossless | Exercises the compressed-image decoder; its embedded window is wrong, which the viewer corrects (below) |
| `sample-chest-xray.dcm` | Synthetic chest, uncompressed | Fast, always-available baseline |

The `real-*` files come from the open GDCM test-data repo (https://github.com/malaterre/gdcmdata). They are test fixtures, not clinical data - replace with your own before demos.

Viewer behaviours these files drove: images are pre-loaded so a bad file shows the in-viewer *Retry* message (not a blank page); and if a file's embedded window doesn't overlap its pixel values, an automatic 1st-99th percentile window is used (also on *Reset*). Files must be DICOM Part 10 (with the `DICM` header).

### Build quirks (already handled, don't remove)

- `scripts/patch-cornerstone-codecs.mjs` (postinstall) adds `"browser": {"fs": false, "path": false}` to the Cornerstone codec packages; their WASM loaders reference Node built-ins that esbuild can't resolve.
- `decode.worker.ts` + `webWorkerTsConfig`: the loader's own `new Worker(new URL(...))` lives in `node_modules`, which Angular's builder doesn't bundle, so the app owns the worker and registers it with Cornerstone's worker manager.
- `allowedCommonJsDependencies` silences warnings for Cornerstone's CJS transitive deps.
- The viewer is lazy-loaded (~1.8 MB) - initial bundle stays ~440 kB.

## PRD assumptions & open questions

Implemented as written unless listed here - please confirm with product / clinical team:

1. **CXR-less beneficiaries.** PRD enables Section 2 only if a CXR exists, but children 3-14 and "could not undergo CXR" cases must still be assessed. Only the CXR-specific fields (quality, interpretation) are disabled for them; notes, outcome and advice stay enabled. One constant switches to the literal behaviour: `REQUIRE_CXR_FOR_ASSESSMENT` in `assessment-form.component.ts`.
2. **"CXR image reviewed = Yes"** is referenced but never defined. Treated as *quality adequate = Yes* (and CXR available). Dashboard indicator 7 counts a CXR as reviewed once the case has a submitted assessment.
3. **Clinical interpretation dropdown options** are blank in the PRD. A placeholder list in the mock knowledge base is used until the CDSS knowledge base is supplied. Free-text interpretations (not the 1000-char notes) are added to the knowledge base on submit.
4. **Advice rules overlap.** "Referred to a specialist" -> Completed; if NAAT / Repeat CXR / Other is also ticked the case stays Pending > Re-review.
5. **Save draft** is not a button in the PRD but is implied ("Continue Draft", "without saving changes since the last draft").
6. **Temperature labels** (Hypothermia < 95, Normal <= 99.5, Fever > 99.5 deg F) and the **remarks "alphanumeric"** rule (letters, digits, spaces and . , - / ( ) allowed) are assumptions.
7. **Dashboard** numbering skips indicator 5 in the PRD; outcome % is out of cases with an assigned outcome; aggregation runs client-side.
8. **Out of scope here:** offline mode, Confirmed TB Cases / NAAT / Digital CXR modules (only routing flags exist), role-based module hiding beyond this single role, the real API contract.

## Known gaps (intentional for this first cut)

- Session storage uses Common-UI's `SessionStorageService` (ng-cryptostore). `environment.encKey` is empty in dev - set the real key per environment at deploy time, same as MMU-UI.
- Login sends the password as-is; MMU-UI AES-encrypts it before sending - match whatever the doctors API expects in `AuthService.login`.
- No i18n, no pagination, no e2e suite checked in.
