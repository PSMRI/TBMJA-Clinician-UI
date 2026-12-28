# Architecture

## Stack

| Concern    | Choice                                                                         |
| ---------- | ------------------------------------------------------------------------------ |
| Framework  | Angular **20** (current LTS line, same as MMU-UI), standalone + signals, TS 5.9 |
| Node       | **22 LTS** (`.nvmrc`) - Angular 20 supports 20.19+ / 22.12+ / 24, **not** 25     |
| Styling    | Tailwind CSS v4 (`src/tailwind.css` = MMU-UI tokens) + `Common-UI/v2/ui` (ZardUI) components |
| DICOM      | Cornerstone3D **2.19** (`core`, `tools`, `dicom-image-loader`), pinned exactly   |
| Dialogs    | `ZardDialogService` (Common-UI) behind `ConfirmationService`                    |
| Toasts     | `ngx-sonner`                                                                    |

## Architecture (mirrors MMU-UI, modernised)

```
src/app
├─ core/
│  ├─ interceptors/   auth (token header) -> loading (spinner) -> error (401/5002, error popups)
│  ├─ guards/         authGuard (server-validated), loginRedirectGuard, unsavedChangesGuard
│  ├─ services/       AuthService, SessionStorageService, SessionTimeoutService,
│  │                  ConfirmationService, SpinnerService
│  ├─ error/          GlobalErrorHandler + ErrorStateService (toast / fatal)
│  └─ models/
├─ shared/components/ ErrorBoundary, Spinner, ConfirmDialog
└─ features/
   ├─ auth/                login
   ├─ layout/              authenticated shell (Home / Dashboard tabs)
   ├─ home/                Clinical Assessment card
   ├─ clinical-assessment/ line list, beneficiary card, detail page, summary, diagnostics,
   │                       assessment form, CasesService + API mappers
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

## Common-UI (shared platform UI)

`Common-UI/` is a git submodule (`github.com/PSMRI/Common-UI`), pinned to the same commit as MMU-UI, imported via the `Common-UI/v2/*` path alias. After cloning run `git submodule update --init`. doctors-ui uses its button, input, form, select, radio, radio-group, checkbox, toggle-group, dialog, loader and toast components and its session-storage service. Still app-specific because the kit has no URL-driven equivalent: the Pending/Completed tab strip (kit tabs cannot be driven from query params) and the collapsible sections (kit accordion has no controlled/default-open state).

## Environments and deployment

**Environments:** `src/environments/environment.ts` is git-ignored (a local scratch copy, as in MMU-UI and ADMIN-UI); `npm start/build/test` create it from `environment.development.ts` when missing (`scripts/ensure-environment.mjs`), so a fresh clone works. Angular swaps it for a tracked file per configuration: `environment.development.ts` (serve/watch), `environment.prod.ts` (production build), `environment.test.ts` (unit tests). Edit those, not `environment.ts`. If you call `ng` directly on a fresh clone, run `npm run ensure-env` first.

**CI / deployment build:** `npm run build-ci` renders the git-ignored `src/environments/environment.ci.ts` from `environment.ci.ts.template` (`scripts/ci-prebuild.mjs`) and builds with `--configuration ci`. The pipeline sets the values as environment variables; unset ones fall back to `https://amritdemo.piramalswasthya.org/`:

| Variable | Default | Meaning |
|---|---|---|
| `COMMON_API_BASE` | `<base>/common-api/` | Common-API (login, logout, session) |
| `CLINICIAN_API_BASE` | `<base>/tbmja-api/` | Clinical Assessment API |
| `EXTEND_SESSION_URL` | `<CLINICIAN_API_BASE>common/extend/redisSession` | "Stay signed in" endpoint |
| `SESSION_STORAGE_ENC_KEY` | *(none, set it in the pipeline)* | `encKey` for Common-UI's session storage |
| `SESSION_WARN_AFTER_MS` | `1620000` (27 min) | Idle time before the expiry prompt |
| `VIEWER_ANNOTATIONS` / `VIEWER_MEASUREMENTS` | `true` / `false` | Viewer feature flags |

`build-dev` and `build-prod` build with the tracked `environment.development.ts` / `environment.prod.ts`.

**Signing in:** with a real AMRIT user. There is no mock backend and no demo account: every call goes to the APIs configured in `src/environments/` (see [API notes](api.md)).

## Backend configuration

- `src/environments/environment*.ts` set the two services (`authApiUrl` = AMRIT Common-API, `apiBaseUrl` = Clinical Assessment API), `extendSessionUrl`, `encKey`, `skipNgrokWarning` (dev tunnels only) and the viewer flags. There is **no mock backend**: nothing is served in the browser and no sample data ships with the app.
- All Clinical Assessment HTTP is in `features/clinical-assessment/cases.service.ts`; request / response shapes are mapped in `*.mapper.ts` next to it. Auth is in `core/services/auth.service.ts`.
- The DICOM viewer shows the CXR image when the response carries its address. Image requests carry the `Authorization` header (`CornerstoneEngine.initDicomLoader`), and the address must be reachable by the browser (WADO-URI, or a proxy in front of PACS).

## DICOM viewer & annotations (future-proofing)

All Cornerstone code is in `features/viewer/dicom-viewer/`:

- `cornerstone-engine.service.ts` - the only place that touches Cornerstone; exposes a small `ViewerHandle`.
- `viewer-tools.ts` - **tool registry**. Length, Angle, Rectangle, Ellipse and Arrow-note tools are registered there. Marks with comments are shown by `environment.viewer.annotations`, measurements by `environment.viewer.measurements`.
- `dicom-viewer.component` - toolbar is generated from the registry.

To add another tool, append one line to `VIEWER_TOOLS`. How marks are saved is described in [api.md](api.md#x-ray-annotations).

Also supported by the library when needed: multiple series/stack scrolling, MPR, segmentation, and compressed transfer syntaxes (JPEG, JPEG-LS, JPEG2000, HTJ2K - decoders are already bundled).

Viewer behaviours: images are pre-loaded so a bad file shows the in-viewer *Retry* message (not a blank page); and if a file's embedded window doesn't overlap its pixel values, an automatic 1st-99th percentile window is used (also on *Reset*). Files must be DICOM Part 10 (with the `DICM` header).

### Build quirks (already handled, don't remove)

- `scripts/patch-cornerstone-codecs.mjs` (postinstall) adds `"browser": {"fs": false, "path": false}` to the Cornerstone codec packages; their WASM loaders reference Node built-ins that esbuild can't resolve.
- `decode.worker.ts` + `webWorkerTsConfig`: the loader's own `new Worker(new URL(...))` lives in `node_modules`, which Angular's builder doesn't bundle, so the app owns the worker and registers it with Cornerstone's worker manager.
- `allowedCommonJsDependencies` silences warnings for Cornerstone's CJS transitive deps.
- The viewer is lazy-loaded (~1.8 MB) - initial bundle stays ~440 kB.
