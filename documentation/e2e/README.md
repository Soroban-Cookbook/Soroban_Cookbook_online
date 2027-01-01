# End-to-End Tests

This directory contains Playwright end-to-end tests for the Soroban Cookbook. These tests verify site functionality, accessibility, and visual consistency.

## Prerequisites

Ensure you have [Bun](https://bun.sh/) installed. Then, install dependencies and the Playwright browsers:

```bash
bun install --frozen-lockfile
bunx playwright install --with-deps chromium
```

Note: Ensure the `STELLAR_CLI_VERSION` environment variable is set to a valid release version (e.g., `v22.0.0`). If the CI fails with a 404 error, verify that the version specified in the workflow configuration exists in the [Stellar CLI releases](https://github.com/stellar/stellar-cli/releases).

```bash
bun run build
bun run serve
```
Note: Ensure the `STELLAR_CLI_VERSION` environment variable is set to a valid version (e.g., `v23.0.0`). If the CI fails with a 404 error, verify that the version specified in the workflow configuration exists in the [Stellar CLI releases](https://github.com/stellar/stellar-cli/releases).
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
