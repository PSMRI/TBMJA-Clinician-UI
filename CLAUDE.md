# CLAUDE.md

Clinical Specialist UI (TBMJA PRD) - Angular 20 app (standalone components, signals, Tailwind v4). See README.md for architecture and PRD assumptions.

## Commands
- `npm start` (mock API on, port 4200) · `npm test` · `npm run lint` · `npm run build` · `npm run format`
- Use Node 22 (`nvm use`). Node 25 is not supported by Angular 20.

## Conventions
- Standalone components only, `ChangeDetectionStrategy.OnPush`, signals for state, `inject()` over constructor DI.
- Feature code in `src/app/features/<feature>`, cross-cutting in `core/`, reusable UI in `shared/`.
- Style with Tailwind utilities + theme tokens (`bg-primary`, `text-muted-foreground`, ...). Never hardcode hex. Tokens live in `src/tailwind.css` (copied from MMU-UI).
- **Do not re-implement shared UI.** Buttons, inputs, selects, radios, checkboxes, forms, dialogs, loader, toast, toggle-group come from the `Common-UI` submodule (`Common-UI/v2/ui/*`, `z-*` components); session storage from `Common-UI/v2/registrar/services/session-storage.service`. Only build app-specific components. Never edit files under `Common-UI/` - fix them upstream.
- After cloning: `git submodule update --init` (pinned to the same commit as MMU-UI).
- User-facing dialogs go through `ConfirmationService`; transient feedback through `toast` (ngx-sonner); recoverable HTTP errors are already toasted by `errorInterceptor` - don't double-handle them.
- API calls return the `{statusCode, data, errorMessage}` envelope; unwrap in the feature service.
- Outcome/advice -> queue routing lives only in `assessment-routing.util.ts` (keep it pure, update its spec when rules change). Test results and the clinical summary are read-only; the specialist's input is a separate AssessmentRecord.
- Only `cornerstone-engine.service.ts` and `viewer-tools.ts` may import `@cornerstonejs/*`.
- Prettier (single quotes, 80 cols) and ESLint are enforced; run `npm run format && npm run lint`.
- Don't remove the Cornerstone build workarounds (codec patch script, `decode.worker.ts`) - see README.
