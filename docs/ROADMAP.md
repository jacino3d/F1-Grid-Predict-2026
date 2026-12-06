# Implementation roadmap

Status as of 2026-12-06. Work is confined to `feature/2027-upgrade`.

## Continuation milestone

- [x] Isolated emulator config and Firestore rules/indexes.
- [x] Emulator authorization tests and representative legacy restore drill.
- [x] Google allowlist adapter; no real user mappings guessed.
- [x] Season defaults and shared-championship summary.
- [x] Atomic in-memory sync executor, retry/cache/health, conflict detection and dry run.
- [x] Manual/development-only GitHub validation workflow.
- [x] Local Portuguese dashboard, synthetic dataset, desktop/mobile captures and browser smoke checks.
- [ ] Bundle and connect the dashboard to Firebase Auth and season services end to end.
- [ ] Persistent Firestore sync transactions and complete roster/substitution adapter.
- [ ] Type-preserving production backup and full historical reconciliation.
- [ ] Audited privileged admin corrections and actual official classification verification.

Exact owner setup and remaining integration work are recorded in `DEVELOPMENT.md`. Development defaults in the continuation brief supersede the earlier unanswered product questions; real UID mapping and production verification remain pending.

## A. Audit and baseline

- [x] Inspect repository and all five commits.
- [x] Run the original test suite: 4/4 passed.
- [x] Document client-side identity, data writes, legacy schema, test gaps, and cost assumptions.
- [ ] Inspect actual hosting, deployed Firestore rules, authentication configuration, and complete production document inventory when access is available.

## B. Data protection

- [x] Design a non-destructive, reversible migration and backup gate.
- [x] Remove automatic sample-data writes on page startup in the feature branch.
- [x] Add a no-write archive plan with idempotence and conflict tests.
- [ ] Export and restore a complete production snapshot; verify hashes and standings. **Requires production access.**

## C. Multi-season foundation

- [x] Add pure versioned scoring and championship calculations, with regression tests.
- [x] Add calendar comparison that does not interpret absence as cancellation.
- [ ] Implement season documents, stable driver mapping, dual reads, and a read-only historical UI after the production inventory is verified.
- [ ] Close 2026 only after verified classification and owner approval.

## D. Automated data

- [x] Compare providers, official cross-checks, limits, and licensing.
- [x] Add a read-only Jolpica adapter and result-update planner with fixture tests.
- [ ] Add HTTP caching, rate limiting, retries, logs, and persisted revision-safe sync in staging.
- [ ] Activate scheduling only after credentials, staging, and provider policy are reviewed.

## E. Identity and security

- [ ] Bind John, Renan, and Ronaldo to verified Firebase UIDs without changing legacy records.
- [ ] Build and test Firestore rules for ownership, server-time deadlines, admin writes, archived data, and prediction visibility in an emulator.
- [ ] Review and deploy production rules only with a rehearsed migration and approval.

## F. Interface

- [ ] Implement the season-aware dashboard and accessible responsive prediction flow.
- [ ] Add results, history, standings, and status displays.

## G. Analysis

- [ ] Finish tie-breaker treatment after owner decision; add race and player statistics using verified records.

## H. Administration and notifications

- [ ] Add auditable admin operations, then assess PWA and opt-in reminders.

## I. Integration and staging

- [ ] Run migration, security, API outage, duplicate sync, revision, and layout tests in staging.
- [ ] Compare every migrated 2026 standing with the approved original.

## J. Release

- [ ] Production migration, 2026 archival, paid service activation, and deployment require separate explicit approval.

## Current blockers and decisions

Production rules, hosting, actual document inventory, and owner-to-UID mapping are unavailable in the repository. The owner must decide prediction reveal and deadline policy, the season tie breaker, admin identity, and whether the provider's non-commercial terms apply. See `ASSESSMENT.md` for the full decision list.
