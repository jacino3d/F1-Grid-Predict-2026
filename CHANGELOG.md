# Changelog

## Unreleased — feature/2027-upgrade

### Milestone 4

- Added document-backed roster/calendar/classification review and a closed-until-confirmed roster gate.
- Added structured OpenF1 secondary verification with explicit mappings, attribution/conflict status and no automatic FIA-final claims.
- Added season-specific proposed 2027 policy snapshots, frozen prediction eligibility, separate classification participants, and edge-case regression tests.
- Prepared an inert staging-only WIF workflow, privileged admin request queue, replay receipts and overlapping-run lease; no cloud activation.
- Split emulator authentication at build time and verified it/local server routes are absent from staging artifacts.
- Polished mobile prediction selection, team accents, shared ranks, points/history displays, review forms and Portuguese error states.
- Added 2026 read-only export preparation, v2 reference identity preservation, independent standings reconciliation and production/rollback runbook; no production access.
- Rechecked the remaining development-only tar advisory: no compatible same-major upstream fix; runtime audit remains clean.

### Milestone 3

- Connected the dashboard to Firebase Auth/Firestore emulators with persistent predictions, event rosters, season membership, results, standings and explicit demo mode.
- Added authenticated local administrative transactions, permanent event mappings, override protection, roster substitution review and append-only application audit records.
- Added Jolpica event-specific ingestion and an emulator-only persistent worker; captured a real provider response without changing competition data.
- Added adversarial browser/emulator workflow and typed int64/timestamp/vector backup/restore reconciliation.
- Patched gRPC through a compatible override; reduced dependency findings from six high package entries to one. Remaining CLI/runtime advisories are documented.
- Prepared an explicit staging bundle/configuration and instructions without deployment.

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
