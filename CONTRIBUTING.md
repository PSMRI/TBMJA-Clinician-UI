# Contributing to doctors-ui

## Prerequisites

- **Node.js**: v22 LTS (see `.nvmrc`; Angular 20 does not support Node 25)
- **Angular CLI**: v20 (`npm install -g @angular/cli`, or use `npx ng`)
- **Git**: v2.x or higher

## Local Setup

1. Clone the repository with its submodule:
   ```bash
   git clone --recurse-submodules https://github.com/PSMRI/TBMJA-Clinician-UI.git
   cd TBMJA-Clinician-UI
   ```
   If you already cloned it: `git submodule update --init`

2. Use the right Node version and install dependencies:
   ```bash
   nvm use
   npm install
   ```

3. Start the dev server:
   ```bash
   npm start
   ```
   Access at `http://localhost:4200`. The app talks to the real APIs configured in `src/environments/`; there is no mock backend.

## Branch Naming

Use prefixes for clarity:
- `feat/` — New features
- `fix/` — Bug fixes
- `chore/` — Dependencies, build, tooling
- `docs/` — Documentation updates
- `refactor/` — Code improvements

Example: `feat/assessment-voice-input`

## Commits

Write clear commit messages in the Conventional Commits style:

```
type(scope): description

Valid types: feat, fix, build, chore, ci, docs, perf, refactor, revert, style, test
Example: feat(assessment): add voice input to remarks
```

## PR Checklist

Before submitting a PR:

- [ ] `npm run format && npm run lint` — Prettier and ESLint pass
- [ ] `npm test` — tests pass
- [ ] `npm run build` — the app builds with no errors or warnings
- [ ] Branch follows the naming convention
- [ ] No mock or demo data added to the app (unit tests build their own fixtures)

## Code Standards

- Standalone components only, `ChangeDetectionStrategy.OnPush`, signals for state, `inject()` over constructor DI.
- Feature code in `src/app/features/<feature>`, cross-cutting code in `src/app/core`, reusable UI in `src/app/shared`.
- Use the shared `Common-UI` components (`z-*`) instead of re-implementing buttons, inputs, dialogs and similar. Never edit files under `Common-UI/`; fix them upstream.
- Style with Tailwind utilities and theme tokens; do not hardcode colours.
- Only `cornerstone-engine.service.ts` and `viewer-tools.ts` may import `@cornerstonejs/*`.

## Running Tests

```bash
npm test
```

## Questions?

See [Architecture](docs/architecture.md) and [PRD notes](docs/prd-notes.md).
File issues in the [main AMRIT repo](https://github.com/PSMRI/AMRIT/issues).
