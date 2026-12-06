# Implementation roadmap

Status as of 2026-12-06. Work is confined to `feature/2027-upgrade`.

## Milestone 4 staging hardening

- [x] Verified source capability matrix, real historical OpenF1 responses and modular secondary corroboration/conflict records.
- [x] Safe candidate-roster fallback with document-backed admin confirmation before prediction eligibility.
- [x] Proposed season policy snapshots and regressions for substitutions before/after deadline, postponements before/after reveal, canceled/shortened races, amendments, outages and shared points.
- [x] Staging request queue, transaction-time admin authorization, replay receipts, database lease and inert scheduled/manual WIF workflow.
- [x] Static staging artifact exclusion checks and separate least-privilege/IAM setup instructions.
- [x] UI quality pass and updated real-emulator browser captures.
- [x] Production preservation/export/reconciliation/rollback preparation; production 2026 write guard.
- [x] Compatible dependency remediation rechecked; remaining CLI advisory documented rather than forced across major versions.
- [ ] Owner creates/provides isolated staging project, public configuration and verified Google UIDs.
- [ ] Owner approves deployment and credential/IAM/WIF setup; real-account, real-IAM and free-quota validation then become possible.
- [ ] Owner approves proposed 2027 policies and resolves residual tooling risk before production activation.
- [ ] Default-branch workflow prerequisite and permitted WIF branch condition reviewed before any approved staging scheduling.
- [ ] Production inventory/export/restore/reconciliation/final classification and separate migration/release/closure approvals.

Current guides: `STAGING-WIZARD.md`, `CLOUD-ARCHITECTURE.md`, `MILESTONE4-SOURCES.md`, and `PRODUCTION-2026-RUNBOOK.md`. Earlier milestone sections below are historical progress snapshots.

## Milestone 3 integration

- [x] Firebase-backed application with isolated Auth, allowlist, per-season membership, event rosters, prediction persistence/privacy, results and history.
- [x] Persistent Firestore administrative and synchronization transactions; stable event IDs and recalculated standings.
- [x] Event snapshot/substitution handling, preserved predictions and explicit unresolved-policy flags.
- [x] Privileged HTTP authorization and append-only audit boundary; independent IAM design review documented (actual cloud IAM remains inaccessible).
- [x] Typed backup/restore inventory/hash/count/prediction/result/score reconciliation in the emulator.
- [x] Three-player browser workflow, adversarial rule/query checks, revised classifications, idempotence, cancellation/postponement and synthetic archival.
- [x] Live Jolpica response evidence and provider execution path; exact event-roster availability remains an explicit dependency.
- [x] Dependency assessment and compatible gRPC remediation; remaining advisories block release review.
- [x] Staging-only configuration and successful browser build using fake build-check settings; no deployment.

See `MILESTONE3.md` for current commands, verification boundaries, staging steps and production blockers. Earlier milestone checklists below are historical snapshots.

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
