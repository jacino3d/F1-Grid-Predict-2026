# Changelog

## Unreleased — feature/2027-upgrade

- Added an isolated Firebase emulator configuration, deny-by-default rules, explicit Google allowlist adapter and authorization tests.
- Added configurable season services, atomic in-memory synchronization execution, cache/retry/health logic, and development validation workflow.
- Added a Portuguese responsive fixture dashboard with local prediction simulation, results, history, and synchronization dry run.
- Added local legacy backup verification/planning tools and a synthetic emulator restore drill.
- Production configuration, persistent sync, real UID mapping and migration remain gated. See `docs/DEVELOPMENT.md`.

- Audited the current 2026 application and recorded migration, security, provider, cost, and UI decisions.
- Added pure, versioned exact-position scoring, standings, championship bounds, and calendar change detection with tests.
- Stopped automatic sample-data writes during application startup; the sample constants remain in the legacy file for audit only.
- Added a no-write 2026 legacy archive planner that preserves source documents and detects conflicting reruns.
- Added a read-only Jolpica adapter and result-update planner; provider results remain provisional and admin overrides are protected.
- Kept all production data, deployment configuration, and the `main` branch untouched.
