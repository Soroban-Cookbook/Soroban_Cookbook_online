# End-to-End Tests

This directory contains Playwright end-to-end tests for the Soroban Cookbook. These tests verify site functionality, accessibility, and visual consistency.

## Prerequisites

Ensure you have [Bun](https://bun.sh/) installed. Then, install dependencies and the Playwright browsers:

```bash
bun install --frozen-lockfile
bunx playwright install --with-deps chromium
```

Note: Ensure the `STELLAR_CLI_VERSION` environment variable is set to a valid version (e.g., `v22.0.0`) if the CI environment requires a specific binary download, as the current CI configuration may be attempting to fetch a non-existent version.

## Running Tests

Tests run against a production build of the site. You must build the site first:

```bash
bun run build
bun run serve
```

In a separate terminal, run the tests:

- **Run all tests:** `bun run test:e2e`
- **Run a specific file:** `bunx playwright test documentation/e2e/smoke.spec.ts`
- **Run a specific test:** `bunx playwright test -g "navbar is visible"`
- **Headed mode (watch browser):** `bunx playwright test --headed`
- **Debug mode (open inspector):** `bunx playwright test --debug`

## Scripts

Defined in the root `package.json`:
- `test:e2e`: Runs all Playwright tests in the `documentation/e2e/` directory.

## Visual Regression

Visual snapshots are stored in `documentation/e2e/test-results/`. 

- **Update snapshots:** If you intentionally change the UI, update the baselines by running:
  ```bash
  bunx playwright test --update-snapshots
  ```
- **When to update:** Only update snapshots when you have verified the visual changes are intentional and correct.

## Debugging

- **HTML Report:** After a run, open the report with `bunx playwright show-report`.
- **Trace Viewer:** If a test fails, use the trace viewer to inspect the state:
  ```bash
  bunx playwright show-trace test-results/<trace-file>.zip
  ```
