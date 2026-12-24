# Security policy

Stok Atölye is a local-first browser application. Inventory data is stored unencrypted in browser local storage and JSON/CSV exports; protect your device and backups. The app is designed for a single tab on a trusted origin, not concurrent multi-user use. The restore operation validates the complete movement ledger before replacing it. No upload or account is required; hosting configurations prohibit external connections through Content Security Policy. CSV formula-like strings are prefixed with an apostrophe; review exports before opening or sharing them.

The supported workflow is the current main branch and latest experimental release. No independent security audit has been performed. Report suspected vulnerabilities privately through the GitHub Security tab when private reporting is enabled. Do not include real inventory records, credentials, or personal data in public issues.

## Reproduction

Use synthetic inventory records and include the version, browser, operating system, expected behavior, and minimal steps to reproduce.
