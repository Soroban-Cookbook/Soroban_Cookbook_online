#!/usr/bin/env bash
# test-examples.sh — Validate all Soroban code examples compile and their tests pass.
#
# Usage:
#   ./scripts/test-examples.sh           # test all examples
#   ./scripts/test-examples.sh counter   # test a single example by directory name
#
# Exit codes:
#   0 — all examples passed
#   1 — one or more examples failed

set -euo pipefail

rustup target add wasm32-unknown-unknown || true

EXAMPLES_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../examples" && pwd)"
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

# ── determine which examples to run ──────────────────────────────────────────

if [ $# -gt 0 ]; then
  # Single example requested
  EXAMPLE_DIRS=("$EXAMPLES_DIR/$1")
  if [ ! -d "${EXAMPLE_DIRS[0]}" ]; then
    echo "ERROR: Example '${1}' not found in ${EXAMPLES_DIR}" >&2
    exit 1
  fi
else
  # Collect every sub-directory that contains a Cargo.toml (i.e. every example)
  EXAMPLE_DIRS=()
  while IFS= read -r dir; do
    [ -n "$dir" ] && EXAMPLE_DIRS+=("$dir")
  done < <(find "$EXAMPLES_DIR" -mindepth 1 -maxdepth 1 -type d | sort)
fi

echo ""
log_info "Running tests for ${#EXAMPLE_DIRS[@]} example(s) in ${EXAMPLES_DIR}"
echo ""

# ── companion Wasm builds ─────────────────────────────────────────────────────
#
# soroban-sdk's build script refuses every Wasm build unless the build system
# sets SOROBAN_SDK_BUILD_SYSTEM_SUPPORTS_SPEC_SHAKING_V2, which only
# `stellar contract build` (stellar-cli v25.2.0+) does. A plain
# `cargo build --target ...` therefore always fails with "failed to run custom
# build command for soroban-sdk", so the Stellar CLI is required here.
#
# `stellar contract build` targets wasm32v1-none (the only Wasm target the SDK
# accepts on Rust 1.82+). Companion crates declare their own [workspace], so the
# artifact lands in <crate>/target/wasm32v1-none/release/, which is the path the
# parent example's `contractimport!` reads.
WASM_TARGET="wasm32v1-none"

# Args: <companion-crate-dir> <label>
build_companion_wasm() {
  local crate_dir="$1" label="$2" crate_name wasm_file

  if ! command -v stellar &>/dev/null; then
    log_fail "'${label}' needs the Stellar CLI (v25.2.0+) to build its Wasm."
    echo "Install it: https://developers.stellar.org/docs/tools/cli/install-cli" >&2
    return 1
  fi
  if ! rustup target list --installed 2>/dev/null | grep -qx "$WASM_TARGET"; then
    log_fail "'${label}' needs the '${WASM_TARGET}' target: rustup target add ${WASM_TARGET}"
    return 1
  fi

  log_info "Building '${label}' Wasm …"
  # Unset CARGO_TARGET_DIR so the artifact lands where contractimport! expects it.
  env -u CARGO_TARGET_DIR stellar contract build \
    --manifest-path "$crate_dir/Cargo.toml" 2>&1 || return 1

  crate_name="$(awk -F'"' '/^name *=/{print $2; exit}' "$crate_dir/Cargo.toml")"
  wasm_file="$crate_dir/target/$WASM_TARGET/release/${crate_name//-/_}.wasm"
  if [ ! -f "$wasm_file" ]; then
    log_fail "'${label}' — build reported success but ${wasm_file} is missing"
    return 1
  fi
}

# ── run tests ─────────────────────────────────────────────────────────────────

for dir in "${EXAMPLE_DIRS[@]}"; do
  name="$(basename "$dir")"

  # Skip the workspace root itself
  [ -f "$dir/Cargo.toml" ] || continue

  # Scaffolding-only placeholders (Cargo.toml + README, no contract source yet)
  # have nothing to build or test — skip until the example actually lands.
  if [ ! -f "$dir/src/lib.rs" ]; then
    log_info "Skipping '${name}' — scaffolding-only placeholder (no src/lib.rs yet)"
    continue
  fi

  log_info "Testing '${name}' …"

  # Some examples' tests `contractimport!` a companion contract's Wasm, which
  # must be built before the parent crate's tests compile.
  companion=""
  case "$name" in
    upgradeable)      companion="v2" ;;
    contract-factory) companion="child" ;;
  esac
  if [ -n "$companion" ] && [ -f "$dir/$companion/Cargo.toml" ]; then
    if ! build_companion_wasm "$dir/$companion" "${name}/${companion}"; then
      log_fail "'${name}' — ${companion} Wasm build FAILED"
      (( FAIL++ )) || true
      FAILED_EXAMPLES+=("$name")
      echo ""
      continue
    fi
  fi

  if cargo test --manifest-path "$dir/Cargo.toml" --lib 2>&1; then
    log_pass "'${name}' — all tests passed"
    (( PASS++ )) || true
  else
    log_fail "'${name}' — tests FAILED"
    (( FAIL++ )) || true
    FAILED_EXAMPLES+=("$name")
  fi

  echo ""
done

# ── summary ───────────────────────────────────────────────────────────────────

echo "─────────────────────────────────────"
echo "Results: ${PASS} passed, ${FAIL} failed"
echo "─────────────────────────────────────"

if [ "${FAIL}" -gt 0 ]; then
  echo ""
  log_fail "The following example(s) failed:"
  for ex in "${FAILED_EXAMPLES[@]}"; do
    echo "  • ${ex}"
  done
  echo ""
  echo "Fix the errors above, then re-run: ./scripts/test-examples.sh"
  exit 1
fi

echo ""
log_pass "All examples passed."
