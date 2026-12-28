# Deployment Guide

This document provides comprehensive information about deploying the Soroban Cookbook documentation.

## GitHub Pages Deployment

### Overview

The documentation is automatically deployed to GitHub Pages on every push to the `main` branch via GitHub Actions. The workflow is defined in `.github/workflows/deploy.yml`.

### Prerequisites

Before the workflow can successfully deploy, ensure the following repository settings are configured:

#### 1. Enable GitHub Pages

1. Navigate to your repository settings
2. Go to **Settings → Pages**
3. Under "Build and deployment":
   - Set **Source** to "GitHub Actions"
   - This allows the workflow to deploy built artifacts

#### 2. Configure Workflow Permissions

1. Go to **Settings → Actions → General**
2. Under "Workflow permissions":
   - Select "Read and write permissions"
   - Enable "Allow GitHub Actions to create and approve pull requests"
3. This grants the workflow necessary permissions to deploy

#### 3. Set Up Branch Protection (Recommended)

1. Go to **Settings → Branches**
2. Add a rule for the `main` branch:
   - Require status checks to pass before merging
   - Select the "build" job from the deploy workflow
   - This ensures only successful builds are merged

### Workflow Details

**Trigger Events:**

- Push to `main` branch
- Manual trigger via "Run workflow" button in Actions tab

**Build Process:**

1. Checkout code
2. Setup Bun
3. Install dependencies using `bun install --frozen-lockfile`
4. Build documentation with `bun run build`
5. Upload build artifact to GitHub Pages

**Deployment Process:**

1. Configure GitHub Pages environment
2. Deploy artifact to GitHub Pages
3. Deployment URL available in workflow run details

### Monitoring Deployments

1. Go to **Actions** tab in your repository
2. Select the "Deploy to GitHub Pages" workflow
3. View recent runs and their status
4. Click on a run to see detailed logs

### Troubleshooting

#### Workflow Fails with "Pages is not enabled"

**Solution:** Ensure GitHub Pages source is set to "GitHub Actions" in repository settings.

#### Deployment Skipped

**Solution:** Check that:

- You're pushing to the `main` branch
- Workflow permissions are set to "Read and write"
- No branch protection rules are blocking the deployment

#### Build Fails

**Solution:** Check the workflow logs for specific errors:

1. Go to Actions tab
2. Click on the failed run
3. Expand the "Build website" step to see error details

Common issues:

- Missing dependencies: Run `bun install --frozen-lockfile` locally to verify
- TypeScript errors: Run `bun run typecheck` locally
- Build errors: Run `bun run build` locally to reproduce

#### Artifact Upload Fails

**Solution:** Verify that:

- The build directory exists at `documentation/build`
- Build completed successfully (check previous step logs)
- Sufficient storage quota available

### Manual Deployment

To manually trigger a deployment:

1. Go to **Actions** tab
2. Select "Deploy to GitHub Pages" workflow
3. Click "Run workflow"
4. Select the branch (usually `main`)
5. Click "Run workflow"

### Rollback

GitHub Pages automatically serves the latest deployment. To quickly rollback to a previous version:

#### Option 1: Revert Commit (Recommended)

This creates an audit trail of all deployments:

1. Identify the problematic commit SHA
2. Create a revert commit on `main`:
   ```bash
   git revert <commit-sha>
   git push origin main
   ```
3. The "Deploy to GitHub Pages" workflow automatically triggers
4. Wait for workflow to complete (~3-5 minutes)
5. The live site now serves the previous working version

**Advantages:**

- Git history shows exactly what was reverted and when
- Automatic CI/CD pipeline handles deployment
- Safe: no force-push operations

#### Option 2: Manual Rollback via GitHub Actions

If you need to rollback without committing a revert:

1. Go to **Actions** tab
2. Select "Deploy to GitHub Pages" workflow
3. Click "Run workflow"
4. Select the branch (`main`)
5. Select a previous git commit from the dropdown
6. Click "Run workflow"

This deploys the selected commit's state without creating a revert commit.

#### Option 3: GitHub Pages Branch Rollback

If the issue persists after revert, you can manually rollback the GitHub Pages deployment:

1. Navigate to **Settings → Pages**
2. Under "Build and deployment", the currently deployed commit is shown
3. Previous deployments are available through GitHub's deployment history
4. Select a previous deployment to activate it (if available)

#### Staging Verification Before Production

This repository features an automated **staging deployment** pipeline configured within `.github/workflows/deploy.yml` that isolates staging builds to avoid any overwrites to the live production site.

##### Split-Deployment Architecture

Because GitHub Pages only supports a single active custom domain/deployment per repository, deploying staging to the same Pages target directly would overwrite your production environment. To solve this, our deployment pipeline uses a **split-deployment strategy**:

1. **Production Deployment (`main` branch)**:
   - Deploys automatically on merge to `main`.
   - Uses the native `actions/deploy-pages` to deploy the static assets directly to GitHub Pages.
   - Tied to the `github-pages` environment at `https://soroban-cookbook.dev`.

2. **Staging Deployment (`staging` branch)**:
   - Deploys automatically on push/merge to `staging`.
   - Generates the build with `SITE_URL` dynamically set to `https://staging.soroban-cookbook.dev`.
   - Pushes the compiled static directory to a dedicated **`gh-pages-staging`** branch using `peaceiris/actions-gh-pages`.
   - This ensures staging remains safely isolated. Your custom domain provider (or external hosting platforms such as Vercel, Netlify, or Cloudflare Pages) can then be pointed to read from the `gh-pages-staging` branch to serve the staging site at `https://staging.soroban-cookbook.dev` without ever affecting your live site!

##### Step-by-Step Staging and Production Release Process

To test and release a new feature:

1. Create a pull request targeting the `staging` branch to test integration.
2. Push or merge changes to the `staging` branch.
3. The CD pipeline will trigger and automatically push the new staging build to the `gh-pages-staging` branch.
4. Verify that the staging site at `https://staging.soroban-cookbook.dev` behaves correctly.
5. Once verified, create a pull request from `staging` to `main`.
6. Merging to `main` will automatically build and deploy to the production environment (`github-pages`) at `https://soroban-cookbook.dev`.

**Note:** This repository uses GitHub Pages for hosting, which tracks deployments. Each successful workflow run creates a deployment artifact that can be restored if needed.

## Vercel Deployment

### Overview

The project is configured for deployment on [Vercel](https://vercel.com) using a single canonical configuration file (`vercel.json`) at the repository root and orchestration scripts in `scripts/`.

### Vercel Root Directory Setting

> [!IMPORTANT]
> When importing this project into Vercel, ensure the **Root Directory** setting is left as `./` (the repository root / default).
>
> **Do NOT set the Root Directory to `documentation/`.**

#### Why the Root Directory must be the repository root:

1. **Single Source of Truth (`vercel.json`)**: All Vercel configuration—build commands, install commands, output directory, and edge security headers (CSP, HSTS, X-Frame-Options)—lives in the single root `vercel.json`. There is no secondary `documentation/vercel.json`, preventing configuration drift and duplicated header definitions.
2. **Build Pipeline**: The root `vercel.json` executes `bash scripts/vercel-install.sh` (`bun install --frozen-lockfile` inside `documentation/`) and `bash scripts/vercel-build.sh` (`bun run build` inside `documentation/`), emitting output to `documentation/build`.
3. **Security Headers Enforcement**: Vercel evaluates `vercel.json` at the configured project root directory. Keeping the root directory at `./` ensures that Vercel's edge network applies all security headers defined in `vercel.json`.

### Project Configuration in Vercel

When importing or configuring the project in the Vercel dashboard:

| Setting                 | Recommended Value                                  | Notes                                         |
| ----------------------- | -------------------------------------------------- | --------------------------------------------- |
| **Root Directory**      | `./` (default repository root)                     | **Must not** be set to `documentation`        |
| **Framework Preset**    | Other                                              | Vercel reads configuration from `vercel.json` |
| **Build Command**       | Left default (or `bash scripts/vercel-build.sh`)   | Defined in `vercel.json`                      |
| **Output Directory**    | Left default (or `documentation/build`)            | Defined in `vercel.json`                      |
| **Install Command**     | Left default (or `bash scripts/vercel-install.sh`) | Defined in `vercel.json`                      |
| **Development Command** | Left default (or `bash scripts/vercel-dev.sh`)     | Defined in `vercel.json`                      |

## Local Development

### Building Locally

```bash
cd documentation
bun install
bun run build
```

The built site will be in `documentation/build/`.

### Serving Locally

```bash
cd documentation
bun run serve
```

Visit `http://localhost:3000` to view the built site.

### Development Server

```bash
cd documentation
bun start
```

This starts a live-reload development server at `http://localhost:3000`.

### Local Newsletter Mock Server

When `NEWSLETTER_ENDPOINT` is unset, `NewsletterSignup` (`documentation/src/components/NewsletterSignup/NewsletterSignup.tsx`) runs in demo mode and simulates a successful submission locally. To test real `POST` requests against a local stub without configuring a production email service, run the included mock server:

```bash
node scripts/local-newsletter-mock.mjs
# or with Bun:
bun scripts/local-newsletter-mock.mjs
```

The mock server listens on `http://127.0.0.1:8787` (override with `PORT=<port>`), accepts `POST` requests with a JSON `{ "email": "..." }` body and optional `X-CSRF-Token` header, logs the payload, and returns `200 OK`:

```bash
curl -X POST http://127.0.0.1:8787/subscribe \
  -H 'Content-Type: application/json' \
  -d '{"email":"dev@example.com"}'
```

> **Note:** `NewsletterSignup` validates that `NEWSLETTER_ENDPOINT` is an `https://` URL (and the site's CSP sets `connect-src 'self' https:`). To test the browser form directly against the local mock, expose `http://127.0.0.1:8787` over HTTPS using a local proxy or tunnel (for example, Caddy or ngrok) and pass that `https://` URL as `NEWSLETTER_ENDPOINT` when starting Docusaurus.

### Newsletter Endpoint CORS Requirements

`NEWSLETTER_ENDPOINT` is an external origin, so the endpoint must allow browser
cross-origin `POST` requests from the documentation site's origin. At minimum,
the endpoint should return these headers for requests with a JSON content type:

```http
Access-Control-Allow-Origin: https://soroban-cookbook.dev
Access-Control-Allow-Methods: POST, OPTIONS
Access-Control-Allow-Headers: Content-Type, X-CSRF-Token
```

The endpoint must also handle preflight `OPTIONS` requests with the same
allowed origin and headers, and respond with a successful status (for example,
`204 No Content`). The browser form sends `credentials: 'omit'`, so the endpoint
does not need `Access-Control-Allow-Credentials` or cookies. If the endpoint
supports multiple documentation origins, configure `Access-Control-Allow-Origin`
to return only an explicitly allowed origin rather than a wildcard.

## Environment Variables

Deployment does not require any environment variables to succeed — the build falls back to safe defaults (an inert newsletter form, a hidden Discord link) if none are set. Two optional variables enable real integrations:

| Variable              | Used by                                                                  | Purpose                                                                                       |
| --------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `NEWSLETTER_ENDPOINT` | `documentation/docusaurus.config.ts` → `customFields.newsletterEndpoint` | POST endpoint the newsletter signup form submits `{ "email": string }` to.                    |
| `DISCORD_INVITE_URL`  | `documentation/docusaurus.config.ts` → `customFields.discordInviteUrl`   | Discord invite link surfaced in the UI once the server exists.                                |
| `GA_MEASUREMENT_ID`   | `documentation/docusaurus.config.ts` → `customFields.gaMeasurementId`    | GA4 measurement ID (`G-XXXXXXX`) for conversion funnel tracking. See [Analytics](#analytics). |
| `CLARITY_PROJECT_ID`  | `documentation/docusaurus.config.ts` → `customFields.clarityProjectId`   | Microsoft Clarity project ID for heatmaps. See [Analytics](#analytics).                       |
| `SENTRY_DSN`          | `documentation/src/theme/Root.tsx`                                       | Public Sentry project DSN used only to submit client-side error events.                       |
| `SENTRY_ENVIRONMENT`  | `documentation/src/theme/Root.tsx`                                       | Optional Sentry environment name (for example `production`).                                  |
| `SENTRY_RELEASE`      | `documentation/src/theme/Root.tsx`                                       | Optional Sentry release identifier.                                                           |

**These values are never hardcoded in source.** They are read from `process.env` at build time (see the `customFields` block in `docusaurus.config.ts`) and are wired into the production build via `.github/workflows/deploy.yml`, which sources them from **GitHub Repository Secrets**:

```yaml
- name: Build website
  run: bun run build
  env:
    NEWSLETTER_ENDPOINT: ${{ secrets.NEWSLETTER_ENDPOINT }}
    DISCORD_INVITE_URL: ${{ secrets.DISCORD_INVITE_URL }}
```

### Setting up the secrets

1. Go to **Settings → Secrets and variables → Actions → Secrets** tab.
2. Click **New repository secret**.
3. Add `NEWSLETTER_ENDPOINT` (and/or `DISCORD_INVITE_URL`) with the real value.
4. Re-run the deploy workflow (push to `main` or trigger manually) — no code changes required.

### Important: these are not confidential at runtime

Because this is a fully static site, any value baked in via `customFields` ends up readable in the published JavaScript bundle — a visitor's browser has to receive it to use it. Storing them as GitHub Secrets controls **who can set or change the value** (write access to repo secrets) and **keeps it out of git history and pull request diffs**; it does not make the value secret from website visitors. Treat these as build-time configuration, not authentication credentials — never put real API keys, passwords, or signing keys into `customFields` or any other value that reaches the client bundle.

This repo follows the same secrets-only pattern for actual credentials: `.github/workflows/deploy.yml` reads `SLACK_WEBHOOK_URL` / `DISCORD_WEBHOOK_URL` exclusively via `${{ secrets.* }}` (see [Deploy Status Notifications](#deploy-status-notifications) below) and never hardcode them. There are no `.env` files committed to this repository — `.gitignore` excludes `.env*` so local secrets never reach version control.

## Analytics

Two optional, **consent-gated** analytics integrations ship with the site:

| Tool               | Purpose                                             | Enabled by           |
| ------------------ | --------------------------------------------------- | -------------------- |
| Google Analytics 4 | Conversion funnel: landing → docs → GitHub          | `GA_MEASUREMENT_ID`  |
| Microsoft Clarity  | Heatmaps and session replay (click/scroll behavior) | `CLARITY_PROJECT_ID` |

Both are **off by default**. With neither variable set, no third-party script is
ever requested and the consent banner does not render.

### Privacy model

No analytics script loads until the visitor explicitly clicks **Accept** on the
consent banner. Specifically:

- The banner renders only when at least one of the two IDs is configured.
- The choice is stored in `localStorage` under `sc-analytics-consent`.
- Declining stores `denied` and loads nothing; the banner does not reappear.
- GA4 is configured with `anonymize_ip: true`.
- Consent is checked again on every page load — nothing is injected on the
  strength of a build-time flag alone.

Implementation: [`src/utils/cookieConsent.ts`](./documentation/src/utils/cookieConsent.ts)
(consent state), [`src/utils/analytics.ts`](./documentation/src/utils/analytics.ts)
(script loaders and event helpers),
[`src/components/CookieConsent/`](./documentation/src/components/CookieConsent/) (UI),
[`src/components/FunnelTracker/`](./documentation/src/components/FunnelTracker/)
(route and outbound-click steps), all mounted from
[`src/theme/Root.tsx`](./documentation/src/theme/Root.tsx).

Full data-handling practices are documented in the
[Privacy Policy](/docs/legal/privacy) (GDPR-compliant), linked from the consent
banner and footer.

### Setup

1. Create a GA4 property (**Admin → Data Streams → Web**) and copy its
   measurement ID (`G-XXXXXXX`), and/or create a Clarity project and copy its
   project ID.
2. Add them as **repository secrets** named `GA_MEASUREMENT_ID` and
   `CLARITY_PROJECT_ID` (**Settings → Secrets and variables → Actions**).
3. Add them to the `env:` block of the "Build website" step in
   `.github/workflows/deploy.yml` — as with the other build-time values, these
   end up readable in the client bundle, so treat them as configuration, not
   credentials (see [the note above](#important-these-are-not-confidential-at-runtime)).
4. Redeploy.

### Conversion funnel (GA4)

The site emits four ordered events. Build the funnel exploration in GA4 from
these, in this order:

| Step | Event name            | Fired when                                                                          |
| ---- | --------------------- | ----------------------------------------------------------------------------------- |
| 1    | `funnel_landing_view` | Homepage viewed                                                                     |
| 2    | `funnel_cta_click`    | A homepage hero CTA is clicked (`cta_id`: `hero_get_started`, `hero_view_patterns`) |
| 3    | `funnel_docs_view`    | Any `/docs` page viewed                                                             |
| 4    | `funnel_github_click` | Any outbound `github.com` link clicked                                              |

In GA4: **Explore → Funnel exploration**, add each event as a step in order,
then apply `cta_id` or `page_path` as a breakdown dimension.

### Other tracked events

Beyond the funnel, the site emits:

| Event                 | Parameters                          | Purpose                                                                                |
| --------------------- | ----------------------------------- | -------------------------------------------------------------------------------------- |
| `search`              | `search_term`, `search_results`     | Site search. GA4's reserved name, so terms appear in the built-in Search Terms report. |
| `search_no_results`   | `search_term`                       | Zero-result queries — each is a documentation gap.                                     |
| `doc_feedback`        | `page_path`, `helpful` (`yes`/`no`) | "Was this page helpful?" vote.                                                         |
| `doc_feedback_detail` | `page_path`                         | Reader clicked through to write detailed feedback.                                     |
| `experiment_exposure` | `experiment_id`, `variant`          | A/B variant was rendered.                                                              |

Custom parameters need registering as GA4 custom dimensions before they can be
reported on, and registration is not retroactive — see
[ANALYTICS_DASHBOARD.md → Required custom dimensions](./ANALYTICS_DASHBOARD.md#required-custom-dimensions).

### Dashboard and experiments

- **[ANALYTICS_DASHBOARD.md](./ANALYTICS_DASHBOARD.md)** — the metric catalog,
  how to build the Looker Studio dashboard, and the weekly popular-pages report.
- **[A/B testing plan](./documentation/docs/planning/ab-testing.md)** — the
  approval process and plan template required before enabling any experiment.

**Verifying:** open the site with the browser devtools Network tab filtered to
`google-analytics` or `clarity`, accept the consent banner, and click a hero
CTA. You should see the collect request fire. In GA4, **Reports → Realtime**
shows the events within ~30 seconds. Note that ad blockers suppress both tools —
test in a clean profile.

### CSP

Both scripts require their origins in `script-src`. This is already applied, and
must stay in sync across all three places the policy is defined (see
[Security Headers](#security-headers)):

```
script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.clarity.ms
```

## Press Kit

Brand assets, boilerplate copy, fast facts, and screenshots for media and
ecosystem partners live in **[PRESS_KIT.md](./PRESS_KIT.md)**. Screenshots are
regenerated from a real build with `bun run press:screenshots`.

## Performance Considerations

- Build time: ~2-3 minutes (depends on content size)
- Artifact size: ~5-10 MB (typical for Docusaurus sites)
- Deployment time: ~1-2 minutes

## Security

### Content Security Policy (CSP)

The documentation site is protected by a strict Content-Security-Policy that prevents XSS and injection attacks.

**CSP Implementation:**

- Meta tag added to all pages via Docusaurus configuration (`documentation/docusaurus.config.ts`)
- Static `_headers` file provided for edge deployment compatibility
- Additional security headers configured for defense-in-depth

**Key Directives:**

- `default-src 'self'`: All content from same origin
- `script-src 'self' 'wasm-unsafe-eval'`: Scripts from same origin (wasm needed for Docusaurus)
- `style-src 'self' 'unsafe-inline'`: Styles from same origin with inline support (required for theming)
- `frame-ancestors 'none'`: Prevents clickjacking
- Other headers: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`

See [docs/security-headers.md](./docs/security-headers.md) for detailed CSP documentation and testing instructions.

### Workflow Security

- Workflow uses `actions/checkout@v4` (latest stable)
- Permissions are minimal: `contents: read`, `pages: write`, `id-token: write`
- No secrets required for GitHub Pages deployment
- All code is built from the repository source

### Security Headers

The site ships a production-grade HTTP security baseline:

| Header                      | Value                                          | Purpose                                                                                |
| --------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------- |
| `X-Frame-Options`           | `DENY`                                         | Blocks the site from being framed (clickjacking).                                      |
| `X-Content-Type-Options`    | `nosniff`                                      | Stops browsers from MIME-sniffing responses.                                           |
| `X-XSS-Protection`          | `1; mode=block`                                | Legacy reflected-XSS filter for older browsers.                                        |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains; preload` | Forces HTTPS for one year, including subdomains.                                       |
| `Content-Security-Policy`   | see below                                      | Restricts which origins scripts, styles, fonts, images, and connections may load from. |

```
default-src 'self';
script-src 'self' 'sha256-O8zYuOjyuzUZDv3fub7DKfAs5TEd1dG+fz+hCSCFmQA=' https://www.googletagmanager.com https://www.google-analytics.com https://www.clarity.ms;
style-src 'self' 'unsafe-inline';
img-src 'self' data: https://api.dicebear.com https://www.googletagmanager.com https://www.google-analytics.com https://c.clarity.ms https://c.bing.com;
font-src 'self' data:;
connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://www.googletagmanager.com https://*.clarity.ms https://c.bing.com https://*.algolia.net https://*.algolianet.com https://api.sorobancookbook.org;
form-action 'self';
object-src 'none';
base-uri 'self';
worker-src 'self';
frame-ancestors 'none';
```

`script-src` avoids `'unsafe-inline'` to provide robust XSS mitigation; inline scripts required by Docusaurus (such as theme color mode initialization) are allowlisted via cryptographic SHA-256 hashes (`'sha256-O8zYuOjyuzUZDv3fub7DKfAs5TEd1dG+fz+hCSCFmQA='`), and Docusaurus's `baseUrlIssueBanner` is disabled (`baseUrlIssueBanner: false`) to avoid unhashed inline scripts. `script-src` also allowlists `www.googletagmanager.com`, `www.google-analytics.com`, and `www.clarity.ms` for optional consent-gated analytics. `style-src` retains `'unsafe-inline'` because Docusaurus injects dynamic inline CSS styles for theming. `img-src` allowlists `api.dicebear.com` (homepage testimonial avatars) and analytics endpoints. `connect-src` is strictly scoped to `'self'`, analytics endpoints (`google-analytics.com`, `googletagmanager.com`, `clarity.ms`, `c.bing.com`), Algolia search (`*.algolia.net`, `*.algolianet.com`), remote compilation (`api.sorobancookbook.org`), and the operator's configured `NEWSLETTER_ENDPOINT` origin (if set). `form-action` is restricted to `'self'` rather than wildcard `https:`, preventing form hijacking and data exfiltration.

**Where this is defined (three places, kept in sync):**

1. **`vercel.json`** (repo root) — a `headers` block. This is the single canonical Vercel configuration file and the only mechanism enforced when deployed via Vercel (Vercel edge network honors custom response headers). Vercel's project Root Directory must be left as `./` (repository root) so this configuration is applied.
2. **`documentation/static/_headers`** — the Netlify/Cloudflare Pages `_headers` file convention. Docusaurus copies everything under `static/` into the build root, so this lands at `build/_headers`. Honored automatically if this site is ever hosted on Netlify or Cloudflare Pages; harmless (ignored) elsewhere.
3. **`documentation/docusaurus.config.ts`** → `headTags` — a `<meta http-equiv="Content-Security-Policy">` tag baked into every page's `<head>`. This is the **only** mechanism that works on plain GitHub Pages, because GitHub Pages serves static files with no way to attach custom HTTP response headers (no edge functions, no header config). A caveat: the `<meta>` form of CSP cannot carry `frame-ancestors` — browsers silently ignore that directive outside a real HTTP header — and meta tags cannot express `X-Frame-Options`, `X-Content-Type-Options`, `Strict-Transport-Security`, or `X-XSS-Protection` at all (these are HTTP-header-only). **If you need those four headers enforced on a custom domain backed by GitHub Pages, put a CDN in front of it** (e.g. a Cloudflare proxy with a Transform Rule / Response Header Rule adding them) — there is no static-file-only way to add them on GitHub Pages itself.

**Verification methods:**

```bash
# Inspect headers actually returned by the live site (works for Vercel/Netlify/CDN-fronted deployments):
curl -sI https://soroban-cookbook.dev | grep -iE 'x-frame-options|x-content-type-options|x-xss-protection|strict-transport-security|content-security-policy'

# Confirm the CSP <meta> tag is present in the built HTML (works for any host, including plain GitHub Pages):
grep -o '<meta http-equiv="Content-Security-Policy"[^>]*>' documentation/build/index.html

# Browser-based audit:
# https://securityheaders.com — paste the deployed URL for a graded report.
```

This repo's `documentation/e2e/smoke-console.spec.ts` Playwright suite (`bun run test:console`, also run in CI as the `e2e-console` job) loads the homepage, docs pages, search, and the 404 page with a real Chromium instance and fails the build if the browser logs any CSP violation — so any future change that introduces a new third-party script, font, image host, or inline style that the policy doesn't already allow will be caught automatically rather than silently breaking in production.

## Deploy Status Notifications

Deployment success and failure alerts are sent directly from `.github/workflows/deploy.yml` via the `notify` job (`Deploy Status Notification`). The job always runs after `build` and `deploy` (`if: always()`), so the team is notified whether the pipeline succeeds or fails.

| Outcome                            | Channels             | Payload includes                                                 |
| ---------------------------------- | -------------------- | ---------------------------------------------------------------- |
| Build + deploy both succeed        | Slack and/or Discord | Branch, commit, actor, site URL, Actions run URL                 |
| Build or deploy fails / is skipped | Slack and/or Discord | Branch, commit, actor, build/deploy job results, Actions run URL |

Webhooks are optional. If neither secret is set, the notify job logs a setup hint and exits successfully so deployments are never blocked by missing notification config.

### Setup

#### Slack (`SLACK_WEBHOOK_URL`)

Create a Slack or Discord Incoming Webhook and store it as the `SLACK_WEBHOOK_URL` or `DISCORD_WEBHOOK_URL` repository secret.

#### Discord (`DISCORD_WEBHOOK_URL`)

1. In Discord: **Server Settings → Integrations → Webhooks → New Webhook**.
2. Choose the target channel (e.g. `#deployments`), then copy the webhook URL.
3. Go to **GitHub → Settings → Secrets and variables → Actions**.
4. Click **New repository secret**.
5. Name: `DISCORD_WEBHOOK_URL` — Value: the Discord webhook URL.

#### Verify

1. Trigger a deploy (`push` to `main` or **Actions → CD - Deploy to GitHub Pages → Run workflow**).
2. When the run finishes, confirm a success or failure message appears in Slack and/or Discord.

## Future Improvements

- [ ] Add build caching to speed up deployments
- [ ] Add performance metrics collection
- [ ] Implement preview deployments for pull requests
- [ ] Run periodic manual Lighthouse mobile audits (see `documentation/docs/contributing/mobile-performance.md`)
- [x] Set up deployment notifications

## Support

For issues or questions:

1. Check the troubleshooting section above
2. Review workflow logs in the Actions tab
3. Open an issue on GitHub with workflow logs attached
4. Join the [Stellar Discord](https://discord.gg/stellardev) for community support

### Sentry error monitoring

The `SENTRY_DSN` is intentionally public: every browser that can run the documentation site must receive the DSN to submit error events. It is therefore expected to appear in network requests and the JavaScript bundle. Treat the DSN as a public project identifier, not as an authentication secret. Never place Sentry authentication tokens, internal credentials, or API keys in `SENTRY_DSN` or other browser-bundled values.

Configure `SENTRY_DSN` as a repository secret and add `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, and `SENTRY_RELEASE` to the deployment build environment. These are build-time configuration and remain readable by site visitors.

A public DSN permits event submission but does not authorize reading project data. To prevent fabricated-event flooding:

1. Open the Sentry project dashboard and enable **Spike Protection** under **Settings**.
2. Configure project rate limits appropriate for expected browser error volume.
3. Follow Sentry's current [data volume and rate-limit documentation](https://docs.sentry.io/product/quotas/) and [spike protection documentation](https://docs.sentry.io/product/alerts/).
4. Review inbound data filters and discard recurring noise or invalid events.
5. Verify quotas and alert destinations periodically.

Project-side limits and filtering are required controls; changing the browser sample rate alone does not prevent abuse of a public DSN. Production builds must not expose debug event helpers such as `window.__sentryTest`.
