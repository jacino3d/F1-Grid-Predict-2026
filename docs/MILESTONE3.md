# Milestone 3 — functional emulator integration

## Local application

Use Node 24 and Java 21, then `npm ci`. On Windows this checkout has a portable JDK in `.tools/java/jdk-21.0.13.1+2`; set `JAVA_HOME` to that path and prepend its `bin` directory to PATH.

1. `npm run emulators` starts Auth and Firestore on localhost using **demo-f1-grid-predict**. It exports emulator state to `.emulator-data` on normal exit. To resume a previous export, append `-- --import .emulator-data`.
2. In a second terminal, set `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` and `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`, then run `npm run seed`. The three `dev-*` accounts are explicitly synthetic emulator users, not mappings to the real players' Google accounts.
3. With the same two environment settings, run `npm run preview`. Open http://127.0.0.1:4173. Predictions and administrative operations now persist in Firestore. Separate browser profiles can log in as the three synthetic players.
4. Google popup authentication is also wired to the Auth emulator. An arbitrary emulator Google account must be explicitly allowlisted before it can read competition data. No real Google account was inferred or provisioned.
5. `?demo=1` explicitly selects the old non-persistent demonstration. Connection failures never select demo mode automatically.

The server binds to loopback, verifies Firebase ID tokens and an unrevoked admin allowlist entry, checks same-origin requests, and refuses to initialize unless **both exact localhost emulator endpoints** are present. The synthetic login route exists only in this guarded local server. It must never be used in staging or production.

## Persistence and authorization

Seasons contain explicit participant UIDs. Client season queries use `array-contains` membership; unfiltered collection queries fail. Predictions live under each event. Roster IDs and driver descriptions are event snapshots, not a mutable season roster. Security rules independently check membership, ownership, unique eligible picks, allowed fields, server timestamps, event status, deadline, lock and active season status. Reading other predictions requires an event lock or the server deadline. Client clocks affect only presentation.

The local server owns season creation/transitions, calendar/result synchronization, locking and administrative overrides. All state changes use Firestore transactions. Audit records use `transaction.create`; no HTTP operation updates/deletes audit records and client rules deny all administrative writes. This is append-only at the application boundary. A compromised privileged SDK/IAM principal could still bypass client rules; do not describe Firestore client rules as protection against a malicious server administrator.

## Synchronization

`server/provider-sync.mjs` reads Jolpica calendars, event-specific drivers and results using the retry/cache/health HTTP client. The captured `review/jolpica-live-calendar.json` is an actual HTTP 200 response with source URL and fetch time. Synthetic fixtures, live provider data, and official evidence are separate source labels. Jolpica results remain provisional.

Provider circuit+season references map to permanent internal UUID event documents. Date and round changes retain that mapping. Repeated circuits are rejected for explicit mapping review. A circuit change creates a separate event while retaining the earlier one; absence never deletes or cancels. Explicit cancellation/postponement must come through a reviewed administrative calendar update. An API without cancellation evidence cannot supply it by omission.

Missing exact times or event-specific rosters are logged as unresolved; the engine does not guess eligibility from a season-wide list. This limits automatic pre-race ingestion when the provider has no confirmed event roster. Substitutions preserve predictions and add a review flag. After lock, the original eligible roster remains frozen. Before lock, the new roster governs edits; existing picks are retained and require a competition-rule decision if a removed driver was selected. There is no automatic point transfer.

Repeated identical results do not increment revisions, create another audit result change, or add points. Standings are recalculated from predictions and current classifications, never incremented. Admin overrides are skipped by provider updates. Conflicting result sources require review. Official final/amended records are never silently replaced by provisional API data. No production or legacy 2026 collection is connected.

`npm run worker -- --write --watch` runs a serialized 30-minute worker **only against the emulator**, and only for active, explicitly non-synthetic provider seasons. Without `--write`, it is a dry run; without `--watch`, it runs once. Use the admin provider dry run or a one-shot worker for manual recovery. The process must be supervised locally; scheduled production synchronization remains disabled. Health persists last success, error status and logs. Restarting the worker scans active seasons again rather than relying on a missed execution window.

## Backup, restore and migration

Stop emulator writers before `node scripts/typed-backup.mjs export backup.json`. The tool inventories every discovered collection/subcollection, reads documents in a read-only transaction snapshot, verifies collection inventory stability, and hashes canonical ordered records. A separate BigInt reader preserves int64 precision. Tagged encoding covers timestamps (nanoseconds), references, coordinates, bytes, maps (including literal `$type` keys), arrays, null/booleans/strings, special floating point values, int64, and vectors. Credentials are never exported.

Restore only into an empty, isolated demo database: `node scripts/typed-backup.mjs restore backup.json`. Hash validation precedes writes. Restore uses create-only batches and verifies the final hash and collection counts. If a restore is interrupted, discard that isolated database and repeat from the intact backup; it is not a production rollback mechanism.

The end-to-end test reconciles all documents and counts, preserved predictions/results, and exact player scoring after restoration. The existing legacy archive planner remains a no-write migration dry run and detects conflicts. For eventual production, establish a maintenance window or supported consistent managed snapshot, export the full inventory and deployed rules, preserve the original, restore into staging, and compare every original player's verified standings. Rollback changes the application reader back to untouched legacy paths. No production backup has been obtained or verified and no 2026 migration/closure is authorized.

## Repeatable checks

- `npm test`: original and domain/provider/migration/season/sync tests.
- `npm run test:security`: focused Firestore rule assertions and legacy fixture drill.
- `npm run test:e2e`: isolated Auth+Firestore, three Chrome sessions, persisted/reloaded picks, privacy/query attacks, deadline, results/revision/recalculation, cancellation/postponement/substitution, admin authorization and overrides, archival, typed backup restoration, desktop/mobile screenshots.
- `npm run build:staging -- config/staging.local.json`: staging browser bundle only; no deployment.

Chrome is required for browser checks (`channel: chrome`). Java 21 is required for Firestore emulator. Test data uses years 2098/2099, not real competition records. Tests intentionally emit PERMISSION_DENIED messages for rejected attacks.

## Staging preparation — approval required before deployment

1. Firebase Console → Add project. Use a distinct `f1-grid-predict-staging-<suffix>` project on Spark; leave billing unlinked. Do not select the existing production project.
2. Build → Authentication → Get started → Sign-in method → Google → Enable. Set the support email. Authentication → Settings → Authorized domains: add the staging hosting domain. Confirm the exact authorized domain before OAuth testing.
3. Build → Firestore Database → Create database → choose region → Production mode. Initial deny-all rules are appropriate until the reviewed rules and seed are ready.
4. Project settings → General → Your apps → Web app → copy the public web configuration into ignored `config/staging.local.json`, following `config/staging.example.json`. Do not put service account JSON or OAuth secrets in this file.
5. Run the staging build. It rejects production and demo project IDs, removes emulator synthetic login controls, and uses Google Auth. There is no silent emulator fallback. Administrative calls remain unavailable until a separately reviewed staging server is configured; never deploy the loopback emulator server.
6. After approval only: `firebase deploy --project YOUR_EXPLICIT_STAGING_ID --config firebase.staging.json --only hosting,firestore:rules,firestore:indexes`. There is no default project alias. No command has been run here.
7. Each real player signs in once to staging. Authentication → Users: verify the actual UID and account owner. Firestore → Data: create `approvedUsers/{verifiedUid}` with displayName, role and `revoked:false`; John is the intended admin. Create a staging season whose `players` array includes those exact UIDs. A registered Auth user without an allowlist entry gets no competition access.

## Independent server IAM review

Emulators do not implement production IAM. Real IAM bindings could not be inspected because no staging/production service principal has been provided. For future sync, use a dedicated principal with datastore get/list/create/update permissions; omit delete, project administration, rule deployment and Auth user-management permissions. Firestore IAM is broader than document-level client rules, so transaction validation and append-only audit operations remain necessary. Separate backup and restore credentials from the runtime synchronizer. Prefer short-lived workload identity federation for GitHub rather than committed keys. Do not grant Owner or Editor. Actual policy simulation and binding review remain staging gates.

## Remaining production blockers

Real account allowlist provisioning, staging OAuth validation, staging administrative hosting/IAM, unresolved roster/substitution decisions, unavailable official final-status evidence, residual dependency advisories, deployed legacy-rule inspection, complete production backup and exact historical reconciliation. See `review/DEPENDENCIES.md` for the package-by-package assessment. No paid infrastructure, production synchronization, merge, deployment, live rule/data write or 2026 closure has been activated.
