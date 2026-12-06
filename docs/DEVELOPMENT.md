# Development and release gates

This document records Milestone 2. The connected application, current tests, staging configuration and remaining gates are described in [MILESTONE3.md](MILESTONE3.md); its instructions supersede the prototype limitations below.

## Run locally

Use Node 24 and Java 21. Run `npm ci`, `npm test`, then `npm run test:security`. On this Windows checkout the portable Java runtime is under `.tools/java`; set `JAVA_HOME` to that JDK and prepend its `bin` directory to `PATH`. The JDK and emulator cache are not committed. `npm run preview` serves the fixture dashboard at http://127.0.0.1:4173. Preview has no Firebase connection. Captures can be regenerated with `node review/capture.mjs` with Chrome installed and preview running.

`src/firebase-dev.mjs` accepts only `demo-f1-grid-predict` and explicitly connects Auth and Firestore to localhost. Browser consumption requires an ES module bundler or import map for the npm Firebase package; the fixture preview deliberately does not import it. Security tests use authenticated emulator contexts, not fabricated production account mappings. The versioned rules deny all client administrative writes, including John: administrative corrections need a separately authorized server operation and audit trail before they can be enabled. The legacy production page is unchanged by the new configuration and retains its previously documented risks.

## Firebase Console actions required from the owner

1. Create a separate Spark project for eventual staging. Do not copy production rules or data until the backup gate is satisfied. The demo emulator itself needs no console project or billing.
2. In staging Authentication → Sign-in method, enable Google and select a project support email. Under Settings → Authorized domains, add the staging hosting domain and localhost only if required for local staging tests.
3. Have John, Renan, and Ronaldo sign in once on staging. Record each actual Firebase UID and verified account email from Authentication → Users. Do not assume Google UID, email, display name, or legacy player name is interchangeable.
4. Using privileged console access, create `approvedUsers/{actualUid}` for each verified account with `playerId` (the preserved legacy player identity), `displayName`, and role (`admin` for John, `player` for Renan and Ronaldo). Never grant allowlist write access to clients. No UID has been assigned in this repository.
5. Review the staging rules with the tested schema. Create active season, event deadline as a Firestore timestamp, event `locked` flag, and roster eligibility records through a reviewed privileged staging seed. Clients cannot create these records.
6. Inspect and export the existing production rules and full legacy document inventory. Complete the production backup, restore, count, and standings comparison before preparing a production rollout. Do not deploy these new deny-by-default rules over the legacy application: its current schema would stop working.

## Synchronization and scheduling

`npm run sync:dry-run -- 2027` reads the Jolpica calendar and prints it without database writes. The injectable HTTP client caches for a minute, retries three times with bounded exponential backoff, times out requests, and exposes health. The in-memory execution pipeline supports serialized atomic updates, stable externally assigned IDs, additive roster changes, provisional results, revision review, explicit postponement/cancellation, and override protection. IDs must be resolved explicitly before normalized provider rows enter that pipeline; round numbers must never become event identity. This pipeline is tested infrastructure, not an activated production service. Persistent Firestore sync transactions, source verification, roster assignment/substitution mapping, and credential provisioning remain pending.

The development GitHub Actions workflow runs tests on the feature branch, PRs, or manual dispatch; it has read-only repository permission, a timeout, and concurrency cancellation. There is no scheduled production job. Proposed future cadence: weekly off-season, daily ordinary weeks, every 30 minutes during weekends and after a race, daily revision checks for a week. Use a persisted last-success marker to recover missed windows, queue at most one writer, and do not depend on job timing for deadlines. GitHub schedules may be delayed, run only on the default branch, and can be disabled after public repository inactivity; provide manual dispatch and an overdue health warning. Prefer GitHub OIDC with narrowly scoped IAM over long-lived service-account keys when a persistent synchronizer is reviewed.

## Backup tooling

`node scripts/backup.mjs verify export.json` validates legacy archive shape, records counts, and prints SHA-256. `plan export.json plan.json` creates a no-write migration plan without overwriting an existing file. `scripts/emulator-backup.mjs` exports or restores JSON-native legacy fixtures only when the local emulator host is explicitly selected; restoring requires empty target collections and appropriate test rules. It is not a production export client, nor a replacement for a consistent production snapshot. Production count reconciliation, type-preserving export, actual original standings comparison, and a verified restore remain release blockers.

## Remaining gates

- Real Google sign-in allowlist provisioning, emulator Auth end-to-end UI, and Firebase-backed dashboard integration.
- Full season services, persistent event identity mapping, and audited privileged admin operations.
- Persistent sync, provider roster/substitution normalization, and official classification verification.
- Production security rules inspection and a complete type-preserving backup/reconciliation drill.
- No approval exists for merging, production rules/data changes, deployment, paid infrastructure, 2026 closure, or production synchronization.

## Cost and dependencies

The local emulator, static preview, and fixture tests incur no service cost. No paid services were activated. Keep standard public-repository GitHub runners and existing Firebase free quotas as the target architecture; actual production plan and traffic still need inspection. Firebase CLI brings transitive development dependencies; consult `npm audit` before release. Production `npm audit --omit=dev` currently reports zero vulnerabilities because the new packages are development tools and the preview uses no package runtime.

## GitHub access recovery

If draft PR creation remains rejected by the integration, no repository permissions should be changed automatically. Run `gh auth login --hostname github.com --web` and approve the intended account, then `gh auth status`. Open a draft using the feature branch, or visit https://github.com/jacino3d/F1-Grid-Predict-2026/compare/main...feature/2027-upgrade and choose **Create draft pull request**. Integration authorization is separate from CLI login.
