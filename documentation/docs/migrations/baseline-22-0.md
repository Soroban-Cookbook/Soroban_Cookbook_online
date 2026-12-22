---
sidebar_position: 3
title: "Baseline: docs versioning starts at 22.0"
description: What documentation version 22.0 represents and how to use versioned docs going forward.
---

# Historical baseline: docs versioning started at `22.0`

This isn't a migration between two SDK releases — it's the starting point. Documentation
versioning was introduced against `soroban-sdk` **22.0.0**, the version the cookbook's examples
target at the time versioning was enabled (see the `soroban-sdk` dependency in
[`examples/hello-world/Cargo.toml`](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/blob/main/examples/hello-world/Cargo.toml)).

The `22.0` snapshot was retired when the cookbook adopted SDK 28.x. It is no longer published as
a selectable docs version.

## What this means for readers

- The historical snapshot documented `soroban-sdk` 22.0.0; current examples target SDK 28.x.
- **Next 🚧** tracks in-progress documentation updates for the latest stable SDK major.
- The current numbered snapshot is **28.0**, for SDK 28.x.

## What this means for contributors

Make ongoing changes in `docs/` (the "Next" version), and see
[Versioning Strategy](/docs/contributing/versioning-strategy) for how and when to cut the next
version.
