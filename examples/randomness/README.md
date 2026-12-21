# Randomness

## License and origin

This crate is original to the [Soroban Cookbook](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online) repository.
It was not adapted from any external source.
Licensed under the [MIT License](../../LICENSE) — Copyright (c) 2026 Soroban Cookbook.

## Overview

Demonstrates two on-chain randomness patterns for Soroban smart contracts:

1. **Commit-reveal raffle** — participants commit a SHA-256 hash of their secret, then reveal the secret after all commitments are in. The winner is derived deterministically from `sha256(secret_1 || secret_2 || ... || secret_n)`. This prevents participants from choosing their secret based on others' values.

2. **`env.prng()` simulation helper** — shows the ledger PRNG API (`gen_range` and `shuffle`).

> ⚠️ **`env.prng()` must not be used for high-value or adversarial outcomes.** Ledger PRNG is seeded from validator-visible entropy; a motivated validator can influence the result. Use a commit-reveal scheme or a VRF oracle for any outcome where a financial reward depends on the random value.

## Functions

| Function | Description |
|---|---|
| `init` | Initialise (or reset) the raffle into the Commit phase. |
| `commit(participant, commitment)` | Submit a SHA-256 commitment during the Commit phase. |
| `open_reveal` | Advance the raffle from Commit → Reveal phase. |
| `reveal(participant, secret)` | Reveal the secret; rejected if the hash does not match the commitment. |
| `pick_winner` | Derive a deterministic winner from all revealed secrets. |
| `get_winner` | Return the stored winner address (valid after `pick_winner`). |
| `current_phase` | Return the current phase symbol (`commit`, `reveal`, or `done`). |
| `prng_demo(upper_bound)` | Return a random `u64` in `[0, upper_bound)` via `env.prng()` (non-adversarial only). |
| `prng_shuffle(items)` | Shuffle a `Vec<u64>` in place via `env.prng()` (non-adversarial only). |

### Errors

| Error | Code | Meaning |
|---|---|---|
| `WrongPhase` | 1 | Action not allowed in the current phase. |
| `CommitMismatch` | 2 | Revealed secret does not match the stored commitment. |
| `AlreadyCommitted` | 3 | Participant has already committed in this round. |
| `NotCommitted` | 4 | Participant has not committed; cannot reveal. |
| `AlreadyRevealed` | 5 | Participant has already revealed. |
| `NoReveals` | 6 | No participants have revealed; cannot pick a winner. |

## Running tests

```bash
# From the repository root — the same command CI runs
./scripts/test-examples.sh randomness

# Or invoke cargo directly
cargo test --manifest-path examples/randomness/Cargo.toml
```

## Related documentation

- [Randomness & Entropy](https://soroban-cookbook.dev/docs/concepts/randomness) — the concept page this example supports
- [Pattern Library](https://soroban-cookbook.dev/docs/patterns/overview) — every documented pattern
- [Adding a Tested Example](https://soroban-cookbook.dev/docs/contributing/add-tested-example) — how these crates are structured
