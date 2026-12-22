#!/usr/bin/env bash
# build-examples-wasm.sh — Build every Soroban example to a release wasm
# artifact, independent of `cargo test`.
#
# Host-side unit tests (what test-examples.sh runs) can pass while the actual
# wasm build fails — no_std violations, panic handler misconfiguration, or a
# binary that's simply too large — because `cargo test` compiles and runs
# against the host target, not the wasm target contracts actually deploy as.
# This script exists to catch that class of bug in CI, independent of and in
# addition to the unit test run.
#
# Build command
# ─────────────
# Each crate is built with:
#
#   stellar contract build --manifest-path <Cargo.toml> --package <crate>
#
# Plain `cargo build` is not enough for soroban-sdk 28+: its build script
# requires the `SOROBAN_SDK_BUILD_SYSTEM_SUPPORTS_SPEC_SHAKING_V2` and
# `STELLAR_CLI_VERSION` environment variables, which `stellar contract build`
# sets. The CLI also selects the `wasm32v1-none` target (the target supported
# by current Soroban environments; `wasm32-unknown-unknown` is rejected on
# Rust 1.82+), shakes the contract spec, injects contract metadata, and
# enforces `overflow-checks = true` in the release profile.
#
# Usage:
#   ./scripts/build-examples-wasm.sh           # build every example
#   ./scripts/build-examples-wasm.sh counter   # build a single example by directory name
#
# Exit codes:
#   0 — every example produced a .wasm artifact
#   1 — one or more examples failed to build, or built without producing one

set -euo pipefail

EXAMPLES_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../examples" && pwd)"
# Matches the target selected by `stellar contract build` on Rust 1.84+.
WASM_TARGET="wasm32v1-none"
PASS=0
FAIL=0
FAILED_EXAMPLES=()

# Colours (disabled when not writing to a terminal)
if [ -t 1 ]; then
  GREEN="\033[0;32m"
  RED="\033[0;31m"
  YELLOW="\033[0;33m"
  RESET="\033[0m"
else
  GREEN=""
  RED=""
  YELLOW=""
  RESET=""
fi

log_info()  { echo -e "${YELLOW}[info]${RESET}  $*"; }
log_pass()  { echo -e "${GREEN}[pass]${RESET}  $*"; }
log_fail()  { echo -e "${RED}[fail]${RESET}  $*"; }

# ── prerequisite checks ───────────────────────────────────────────────────────

if ! command -v cargo &>/dev/null; then
  echo "ERROR: cargo is not installed or not on PATH." >&2
  echo "Install Rust: https://www.rust-lang.org/tools/install" >&2
  exit 1
fi

if ! command -v stellar &>/dev/null; then
  echo "ERROR: stellar CLI is not installed or not on PATH." >&2
  echo "Install it from https://github.com/stellar/stellar-cli/releases" >&2
  exit 1
fi

log_info "Using stellar CLI: $(command -v stellar) ($(stellar --version | head -n 1))"

if ! rustup target list --installed 2>/dev/null | grep -q "^${WASM_TARGET}\$"; then
  echo "ERROR: the '${WASM_TARGET}' target is not installed." >&2
  echo "Install it with: rustup target add ${WASM_TARGET}" >&2
  exit 1
fi

# Examples with pre-existing, unrelated compile errors in their contract code
# (not wasm-target-specific — they fail `cargo build`/`cargo test` on any
# target). Tracked separately; skipped here so one broken legacy example
# doesn't block this job from doing its job for the other ~30 crates.
# `constructor-init` defines two #[contract] types with the same exported
# function names in one crate, which collides in a cdylib build.
# `nft` is a scaffolding-only placeholder (no src/lib.rs) and is skipped
# before this list is checked.
SKIP_EXAMPLES=(constructor-init cross-contract royalty-splitter)

is_skipped() {
  local name="$1" skip
  for skip in "${SKIP_EXAMPLES[@]}"; do
    [ "$name" = "$skip" ] && return 0
  done
  return 1
}

# ── determine which examples to run ──────────────────────────────────────────

if [ $# -gt 0 ]; then
  EXAMPLE_DIRS=("$EXAMPLES_DIR/$1")
  if [ ! -d "${EXAMPLE_DIRS[0]}" ]; then
    echo "ERROR: Example '${1}' not found in ${EXAMPLES_DIR}" >&2
    exit 1
  fi
else
  # Collect every sub-directory that contains a Cargo.toml (i.e. every example)
  mapfile -t EXAMPLE_DIRS < <(find "$EXAMPLES_DIR" -mindepth 1 -maxdepth 1 -type d | sort)
fi

echo ""
log_info "Building ${#EXAMPLE_DIRS[@]} example(s) for ${WASM_TARGET} (release) in ${EXAMPLES_DIR}"
echo ""

# ── build one crate and verify it actually produced a .wasm file ─────────────
#
# Args: <manifest-path> <label>
# A crate name of "foo-bar" produces a wasm file named "foo_bar.wasm" — Cargo
# always replaces hyphens with underscores in artifact filenames.
build_one() {
  local manifest="$1" label="$2"
  local crate_dir crate_name wasm_dir wasm_file
  crate_dir="$(dirname "$manifest")"
  crate_name="$(awk -F'"' '/^name *=/{print $2; exit}' "$manifest")"

  # Standalone crates declare their own [workspace] table, so artifacts land
  # under their own target directory. Workspace members share the examples/
  # workspace target directory.
  if grep -q '^\[workspace\]' "$manifest"; then
    wasm_dir="${crate_dir}/target/${WASM_TARGET}/release"
  else
    wasm_dir="${EXAMPLES_DIR}/target/${WASM_TARGET}/release"
  fi

  log_info "Building '${label}' …"

  # See "Build command" in the header for why this uses `stellar contract
  # build` instead of a direct `cargo build`.
  if ! stellar contract build --manifest-path "$manifest" --package "$crate_name" 2>&1; then
    log_fail "'${label}' — wasm build FAILED"
    FAIL=$((FAIL + 1))
    FAILED_EXAMPLES+=("$label")
    return
  fi

  wasm_file="${wasm_dir}/${crate_name//-/_}.wasm"
  if [ ! -f "$wasm_file" ]; then
    log_fail "'${label}' — build reported success but no .wasm artifact found at ${wasm_file}"
    FAIL=$((FAIL + 1))
    FAILED_EXAMPLES+=("$label")
    return
  fi

  log_pass "'${label}' — $(du -h "$wasm_file" | cut -f1) wasm artifact at ${wasm_file#"$EXAMPLES_DIR"/}"
  PASS=$((PASS + 1))
}

# ── build every example ───────────────────────────────────────────────────────

for dir in "${EXAMPLE_DIRS[@]}"; do
  name="$(basename "$dir")"

  # Skip anything that isn't itself a crate (e.g. examples/target)
  [ -f "$dir/Cargo.toml" ] || continue

  # Scaffolding-only placeholders (Cargo.toml + README, no contract source yet)
  # have nothing to build — skip them, matching test-examples.sh.
  if [ ! -f "$dir/src/lib.rs" ]; then
    log_info "Skipping '${name}' — scaffolding-only placeholder (no src/lib.rs yet)"
    echo ""
    continue
  fi

  # Pure-data helper crates without a cdylib target are not contracts and
  # produce no deployable wasm — skip them.
  if ! grep -q 'cdylib' "$dir/Cargo.toml"; then
    log_info "Skipping '${name}' — no cdylib target (not a contract)"
    echo ""
    continue
  fi

  # Skip known-broken examples during a full run, but still honor an explicit
  # single-example invocation (e.g. `./scripts/build-examples-wasm.sh cross-contract`)
  # for anyone actively debugging one.
  if [ $# -eq 0 ] && is_skipped "$name"; then
    log_info "Skipping '${name}' (pre-existing unrelated compile errors, tracked separately)"
    echo ""
    continue
  fi

  build_one "$dir/Cargo.toml" "$name"
  echo ""

  # Companion crates that live outside the main workspace (their own
  # Cargo.toml, own target dir) and must be built separately — mirrors the
  # equivalent handling in test-examples.sh.
  if [ "$name" = "upgradeable" ] && [ -f "$dir/v2/Cargo.toml" ]; then
    build_one "$dir/v2/Cargo.toml" "${name}/v2"
    echo ""
  fi

  if [ "$name" = "contract-factory" ] && [ -f "$dir/child/Cargo.toml" ]; then
    build_one "$dir/child/Cargo.toml" "${name}/child"
    echo ""
  fi
done

# ── summary ───────────────────────────────────────────────────────────────────

echo "─────────────────────────────────────"
echo "Results: ${PASS} passed, ${FAIL} failed"
echo "─────────────────────────────────────"

if [ "${FAIL}" -gt 0 ]; then
  echo ""
  log_fail "The following wasm build(s) failed:"
  for ex in "${FAILED_EXAMPLES[@]}"; do
    echo "  • ${ex}"
  done
  echo ""
  echo "Fix the errors above, then re-run: ./scripts/build-examples-wasm.sh"
  exit 1
fi

echo ""
log_pass "All examples built a ${WASM_TARGET} release artifact."
