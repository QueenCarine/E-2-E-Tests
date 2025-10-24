# Selenium E2E Tests for biopima-eight.vercel.app

# Cypress E2E Tests for biopima-eight.vercel.app

This repository now uses Cypress for end-to-end tests against https://biopima-eight.vercel.app/ (configurable via environment variables).

Prerequisites

- Node.js (16+ recommended)

Install dev dependencies:

```bash
npm install
```

Run tests (headless):

```bash
npm test
```

Open Cypress GUI (local debugging):

```bash
npm run test:headed
```

Environment variables (optional):

- BASE_URL - base URL of the site (defaults to the value in `cypress.config.js`)
- TEST_EMAIL, TEST_PASSWORD - credentials for login when SUBMIT_LOGIN is set
- SUBMIT_LOGIN=1 - actually submit login form (disabled by default)
- SUBMIT_SIGNUP=1 - actually submit signup form (disabled by default)
- POST_LOGIN_SELECTOR or POST_LOGIN_TEXT - used to verify successful login
- SELECTOR overrides available; see `cypress/e2e/biopima.spec.js` for details

Notes

- Tests are intentionally non-destructive by default. Set SUBMIT\_\* env vars to perform real submissions.
- If a browser version mismatch occurs in CI, either install a compatible browser or run Cypress using the bundled Electron browser.
# E-2-E-Tests
