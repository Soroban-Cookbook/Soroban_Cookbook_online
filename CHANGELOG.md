# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed
- Updated Stellar CLI installation script to use the correct binary source, resolving 404 errors in CI pipeline.
- Updated Stellar CLI installation script to use the correct binary source, resolving 404 errors in CI pipeline.
- Fixed broken download URL in CI configuration for `stellar-cli` installation.
- Stellar CLI binary source: https://github.com/stellar/stellar-cli/releases/download/v0.2.0/stellar-cli-linux-amd64.tar.gz
- Updated Stellar CLI installation script to use the correct binary source, resolving 404 errors in CI pipeline.
- Fixed broken download URL in CI configuration for `stellar-cli` installation.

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
