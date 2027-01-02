# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed
- Updated `stellar-cli` installation logic to use a stable versioned URL instead of `/latest/` to avoid 404 errors.

## [0.1.0] - 2025-05-15

- Stellar CLI binary source: https://github.com/stellar/stellar-cli/releases/latest/download/stellar-cli-linux-amd64.tar.gz
- Initial documentation structure and core examples.
- `examples/pull-payment`: Implementation of pull-based payment pattern.
- `examples/storage-ttl`: Demonstration of Soroban TTL management.
- `examples/constant-product-amm`: Constant product AMM implementation.
- CI pipeline for testing examples and linting documentation.

### Fixed
- Resolved documentation build issues with custom theme components.
- Improved accessibility in breadcrumbs and search components.
