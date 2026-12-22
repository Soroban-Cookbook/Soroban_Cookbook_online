---
sidebar_position: 14
title: Contributing Translations
description: How to add or update a locale translation for the Soroban Cookbook.
---

## Overview

Translations live under `documentation/i18n/<locale>/docusaurus-plugin-content-docs/current/`, mirroring the structure of `documentation/docs/`.

Currently tracked locales: **`es`** (Spanish) and **`pt-BR`** (Brazilian Portuguese).

---

## Folder Layout

```
documentation/
├── docs/                          # Source of truth (English)
│   └── getting-started/setup.md
└── i18n/
    ├── es/
    │   └── docusaurus-plugin-content-docs/
    │       └── current/           # mirrors docs/
    │           └── getting-started/setup.md
    └── pt-BR/
        └── docusaurus-plugin-content-docs/
            └── current/
                └── getting-started/setup.md
```

To translate a page, copy the source file from `docs/` into the matching path under `i18n/<locale>/docusaurus-plugin-content-docs/current/` and translate the body text.

---

## Front Matter Conventions

Keep all front matter keys identical to the English source. Only translate the **values** of `title` and `description`:

```md
---
sidebar_position: 1
title: Configuración          # translated
description: Cómo instalar…  # translated
---
```

Do **not** change `sidebar_position`, `id`, or any other structural keys.

---

## Glossary — Terms to Keep in English

The following technical terms must remain untranslated:

| Term | Reason |
|---|---|
| Soroban | Product name |
| Stellar | Network name |
| `soroban-sdk` | Crate name |
| WASM / WebAssembly | Technical standard |
| XDR | Protocol format |
| Testnet / Mainnet | Network names |
| CLI | Abbreviation |

---

## Previewing a Locale Locally

```bash
cd documentation

# Spanish
bun start -- --locale es

# Brazilian Portuguese
bun start -- --locale pt-BR
```

Visit `http://localhost:3000/es/` or `http://localhost:3000/pt-BR/` to review your changes.

---

## Checking Translation Status

Run the status script to see which pages are translated, missing, or outdated:

```bash
node documentation/scripts/translation-status.mjs
```

Optional flags:

```bash
# Output a JSON report
node documentation/scripts/translation-status.mjs --json

# Output a Markdown report
node documentation/scripts/translation-status.mjs --md
```

---

## Submitting a Translation PR

1. Branch from `main` using `docs/i18n-<locale>-<topic>` (e.g. `docs/i18n-es-getting-started`).
2. Copy and translate the target file(s).
3. Run `node documentation/scripts/translation-status.mjs` and confirm the page moves from **missing** to **translated**.
4. Run `bun run build` to verify no build errors.
5. Open a PR referencing the relevant issue.

---

## Related Links

- [Contributing Guide](../contributing.md)
- [Adding a Tested Example](./add-tested-example.md)
