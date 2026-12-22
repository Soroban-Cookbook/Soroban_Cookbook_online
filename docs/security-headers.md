# Security headers and CSP

This document covers the security posture of the Soroban Cookbook documentation
site and the steps needed to harden it at both the application and infrastructure
levels.

## XSS Prevention

### Application layer (already in place)

| Control | Location | Notes |
|---|---|---|
| No `dangerouslySetInnerHTML` | All components | Confirmed by grep audit (issue #233). |
| No `innerHTML` / `eval` | All components | Confirmed by grep audit. |
| Controlled email input | `NewsletterSignup` | React controlled component; value never injected into DOM. |
| Email regex validation | `NewsletterSignup` | Validates before any fetch. |
| `sanitizeUrl()` on all dynamic `href` values | `PatternPreview` | Blocks `javascript:`, `data:`, `vbscript:` schemes. |
| `sanitizeUrl()` on `window.location.href` | `PatternPreview` | Same guard as above. |
| HTTPS-only newsletter endpoint | `NewsletterSignup` | `isHttpsUrl()` rejects non-HTTPS values at runtime. |
| `rel="noopener noreferrer"` on `target="_blank"` | `Testimonials` | Prevents reverse tab-nabbing. |
| `<meta http-equiv="Content-Security-Policy">` | `docusaurus.config.ts` | Client-side CSP. |

### CSP limitations of meta delivery

A `<meta http-equiv="Content-Security-Policy">` tag cannot enforce:

- `frame-ancestors` (must be an HTTP response header)
- `sandbox`
- `report-uri` / `report-to`

These must be set at the HTTP server or CDN layer.

### Known limitation: 'unsafe-inline' in style-src

Security review note: inline scripts are hash-pinned in `script-src`, but the site still allows 'unsafe-inline' in `style-src` because Docusaurus emits dynamic inline styles that are not yet nonce- or hash-pinned. This is reflected in `documentation/docusaurus.config.ts`, `vercel.json`, and `documentation/static/_headers`. Until style-src hardening is implemented, treat the CSP as partially hardened and avoid introducing additional inline style or injection sinks.

## Required server-level HTTP headers

### Vercel (vercel.json)

```json
{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Frame-Options", "value": "DENY" },
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
        { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=()" },
        { "key": "Cross-Origin-Opener-Policy", "value": "same-origin" },
        { "key": "Cross-Origin-Embedder-Policy", "value": "require-corp" },
        { "key": "Content-Security-Policy", "value": "default-src 'self'; script-src 'self' 'sha256-O8zYuOjyuzUZDv3fub7DKfAs5TEd1dG+fz+hCSCFmQA=' https://www.googletagmanager.com https://www.google-analytics.com https://www.clarity.ms; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://api.dicebear.com https://www.googletagmanager.com https://www.google-analytics.com https://c.clarity.ms https://c.bing.com; font-src 'self' data:; connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://www.googletagmanager.com https://*.clarity.ms https://c.bing.com https://*.algolia.net https://*.algolianet.com https://api.sorobancookbook.org; form-action 'self'; object-src 'none'; base-uri 'self'; worker-src 'self'; frame-ancestors 'none'" }
      ]
    }
  ]
}
```

### Netlify (public/_headers)
/*

X-Frame-Options: DENY

X-Content-Type-Options: nosniff

Referrer-Policy: strict-origin-when-cross-origin

Cross-Origin-Opener-Policy: same-origin

Cross-Origin-Embedder-Policy: require-corp

Content-Security-Policy: default-src 'self'; script-src 'self' 'sha256-O8zYuOjyuzUZDv3fub7DKfAs5TEd1dG+fz+hCSCFmQA=' https://www.googletagmanager.com https://www.google-analytics.com https://www.clarity.ms; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://api.dicebear.com https://www.googletagmanager.com https://www.google-analytics.com https://c.clarity.ms https://c.bing.com; font-src 'self' data:; connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://www.googletagmanager.com https://*.clarity.ms https://c.bing.com https://*.algolia.net https://*.algolianet.com https://api.sorobancookbook.org; form-action 'self'; object-src 'none'; base-uri 'self'; worker-src 'self'; frame-ancestors 'none'
## Newsletter endpoint

The `NEWSLETTER_ENDPOINT` env var must be an `https://` URL. Set it at build time:

```bash
NEWSLETTER_ENDPOINT=https://your-api.example.com/subscribe pnpm build
```

### Rate limiting (issue #351)

The static site has **no in-repo API**. Operators who set `NEWSLETTER_ENDPOINT` must
enforce rate limits at the gateway (Cloudflare, API Gateway, Formspree, etc.).

**Abuse scenario (documented):** An attacker scripts rapid `POST` requests with
random emails. Without gateway limits this can fill a mailing list or exhaust
provider quotas.

| Layer | Control |
|-------|---------|
| Client | `NewsletterSignup` enforces a 3s submit cooldown, ignores in-flight double submits, and surfaces HTTP **429** as “Too many requests…”. |
| Gateway (required when endpoint is live) | Cap e.g. **5 requests / IP / minute** on the subscribe path; return **429** with `Retry-After`. |
| Provider | Prefer vendors with built-in bot / rate protection. |

Client cooldown alone is not a security boundary — always configure the gateway.
