#!/usr/bin/env node
/**
 * translation-status.mjs
 *
 * Compares documentation/docs against each locale under documentation/i18n/*
 * and classifies every page as:
 *   - translated  : locale file exists and is newer than (or same age as) the source
 *   - outdated    : locale file exists but source was modified after it
 *   - missing     : no locale file exists
 *
 * Usage:
 *   node documentation/scripts/translation-status.mjs          # table output
 *   node documentation/scripts/translation-status.mjs --json   # JSON output
 *   node documentation/scripts/translation-status.mjs --md     # Markdown output
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const docsRoot = path.resolve(__dirname, '../docs');
const i18nRoot = path.resolve(__dirname, '../i18n');

const args = process.argv.slice(2);
const outputJson = args.includes('--json');
const outputMd = args.includes('--md');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Walk a directory and return all .md / .mdx files. */
function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, files);
    else if (/\.(md|mdx)$/.test(ent.name)) files.push(p);
  }
  return files;
}

/**
 * Return the last git commit timestamp (Unix seconds) for a file.
 * Falls back to fs.statSync mtime if git history is unavailable.
 */
function gitMtime(filePath) {
  try {
    const out = execSync(`git log -1 --format=%ct -- "${filePath}"`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trim();
    if (out) return parseInt(out, 10);
  } catch {
    // git not available or file not tracked
  }
  try {
    return Math.floor(fs.statSync(filePath).mtimeMs / 1000);
  } catch {
    return 0;
  }
}

/** Discover locale codes from i18n/<locale>/docusaurus-plugin-content-docs/current */
function discoverLocales() {
  if (!fs.existsSync(i18nRoot)) return [];
  return fs
    .readdirSync(i18nRoot, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .filter((locale) => {
      const cur = path.join(i18nRoot, locale, 'docusaurus-plugin-content-docs', 'current');
      return fs.existsSync(cur);
    });
}

// ---------------------------------------------------------------------------
// Core logic
// ---------------------------------------------------------------------------

const locales = discoverLocales();

if (locales.length === 0) {
  console.log('No locale folders found under documentation/i18n/. Nothing to report.');
  process.exit(0);
}

const sourceFiles = walk(docsRoot);

/** Build status for one locale. */
function buildLocaleStatus(locale) {
  const localeDocsRoot = path.join(
    i18nRoot,
    locale,
    'docusaurus-plugin-content-docs',
    'current',
  );

  const rows = sourceFiles.map((srcFile) => {
    const rel = path.relative(docsRoot, srcFile).replace(/\\/g, '/');
    const localeFile = path.join(localeDocsRoot, rel);
    const srcMtime = gitMtime(srcFile);

    if (!fs.existsSync(localeFile)) {
      return { page: rel, status: 'missing', srcMtime, localeMtime: null };
    }

    const localeMtime = gitMtime(localeFile);
    const status = localeMtime >= srcMtime ? 'translated' : 'outdated';
    return { page: rel, status, srcMtime, localeMtime };
  });

  return rows;
}

const report = {};
for (const locale of locales) {
  report[locale] = buildLocaleStatus(locale);
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

if (outputJson) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

function statusEmoji(s) {
  return s === 'translated' ? '✅' : s === 'outdated' ? '⚠️ ' : '❌';
}

if (outputMd) {
  for (const locale of locales) {
    const rows = report[locale];
    const counts = { translated: 0, outdated: 0, missing: 0 };
    for (const r of rows) counts[r.status]++;

    console.log(`## ${locale}\n`);
    console.log(
      `✅ translated: ${counts.translated} | ⚠️  outdated: ${counts.outdated} | ❌ missing: ${counts.missing}\n`,
    );
    console.log('| Page | Status |');
    console.log('|---|---|');
    for (const r of rows) {
      console.log(`| ${r.page} | ${statusEmoji(r.status)} ${r.status} |`);
    }
    console.log('');
  }
  process.exit(0);
}

// Default: plain table
for (const locale of locales) {
  const rows = report[locale];
  const counts = { translated: 0, outdated: 0, missing: 0 };
  for (const r of rows) counts[r.status]++;

  const colWidth = Math.max(6, ...rows.map((r) => r.page.length));
  const sep = `+-${'-'.repeat(colWidth)}-+-${'-'.repeat(12)}-+`;

  console.log(`\nLocale: ${locale}`);
  console.log(
    `  ✅ translated: ${counts.translated}  ⚠️  outdated: ${counts.outdated}  ❌ missing: ${counts.missing}`,
  );
  console.log(sep);
  console.log(`| ${'Page'.padEnd(colWidth)} | ${'Status'.padEnd(12)} |`);
  console.log(sep);
  for (const r of rows) {
    console.log(`| ${r.page.padEnd(colWidth)} | ${(statusEmoji(r.status) + ' ' + r.status).padEnd(14)} |`);
  }
  console.log(sep);
}
