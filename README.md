# AMRIT - Clinical Specialist (Doctors) UI

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)

The AMRIT Clinical Specialist UI is the web application for clinical specialists in the TBMJA programme. Specialists use it to review referred beneficiaries, read their chest X-rays and record a clinical assessment.

## Features

* **Clinical Assessment**: Lists referred beneficiaries as pending or completed, with search and sorting.
* **CXR Assessment**: Lists the beneficiaries whose chest X-ray image is available.
* **Clinical Summary**: Shows vitals, complaints, medication, TB symptoms, clinical signs, risk factors and diagnostic results.
* **X-ray Viewer**: Opens DICOM, PNG and JPEG images, where the specialist can mark regions and add comments.
* **Assessment Form**: Saves drafts, submits assessments and shows past visits.
* **Dashboard**: Shows programme indicators, filtered by time period and village.

## Building From Source

This application is developed using Angular 20, with [Common-UI](https://github.com/PSMRI/Common-UI) as a git submodule.

### Prerequisites

* Node.js 22 (use `nvm` to manage versions: `nvm install` picks up the version from `.nvmrc`)
* Git
* Access to the AMRIT Common-API and the Clinical Assessment API

### Installation

1. Clone the repository with submodules:
   ```bash
   git clone --recurse-submodules https://github.com/PSMRI/TBMJA-Clinician-UI.git
   cd TBMJA-Clinician-UI
   ```
   If you already cloned without `--recurse-submodules`, run:
   ```bash
   git submodule update --init --recursive
   ```

2. Use the correct Node.js version:
   ```bash
   nvm install
   nvm use
   ```

3. Set the API addresses in `src/environments/environment.development.ts`.

4. Install dependencies and start the application:
   ```bash
   npm install
   npm start           # serves at http://localhost:4200
   ```

5. Open `http://localhost:4200` and sign in with an AMRIT user.

### Building for deployment

```bash
npm run build       # production build
npm run build-ci    # build configured through environment variables
```

To build a deployable WAR file (needs JDK 17 and Maven):

```bash
mvn -B package --file pom.xml -P <profile_name>
```

The available profiles are `dev`, `prod` and `ci`. The file is created as `target/tbmja-clinician.war`.

For `build-ci`, see `src/environments/environment.ci.ts.template` and [Environments and deployment](docs/architecture.md#environments-and-deployment).

### Tests and lint

```bash
npm test
npm run lint
```

## Documentation

* [Architecture](docs/architecture.md)
* [API notes](docs/api.md)
* [PRD notes, assumptions and known gaps](docs/prd-notes.md)
* [Contributing](CONTRIBUTING.md)

## Filing Issues

If you encounter any issues, bugs, or have feature requests, please file them in the [main AMRIT repository](https://github.com/PSMRI/AMRIT/issues). Centralizing all feedback helps us streamline improvements and address concerns efficiently.

## Join Our Community

We’d love to have you join our community discussions and get real-time support!
Join our [Discord server](https://discord.gg/FVQWsf5ENS) to connect with contributors, ask questions, and stay updated.
