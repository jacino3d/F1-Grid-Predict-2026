# F1 Grid Predict 2.0 — assessment (2026-12-06)

## Current architecture

The repository at `32720a6` contains one 40 KB `index.html`, `package.json`, and one calendar test file. There is no build system or framework. The page imports Firebase JS SDK 10.12.0 from Google's CDN, initializes project `f1-grid-predict-2026`, reads the entire `predictions` and `results` collections, and subscribes to both. It writes `predictions/{raceId}_{player}` and `results/{raceId}` directly from the browser. `meta/seeded` controls a sample-data initializer. Players, drivers, calendar, 2026 points, and sample records are hardcoded. The UI includes identity selection, top-five picks, standings, results, and result entry.

Five repository commits were inspected. Recent commits adjusted the calendar and protected existing race IDs. The repository contains no Firebase rules, hosting config, CI workflow, backend, service account, or deployment instructions. The actual hosting platform, deployed rules, production document counts, and production authentication configuration are **unverified**. The repository sample data cannot establish production standings.

Baseline on this checkout: `npm test` passed 4/4 calendar tests before changes. The test suite does not cover scoring, permissions, deadlines, migration, result revisions, or responsive layouts. The branch now has 9/9 tests passing after the initial work.

## Security and data integrity assessment

1. Identity selection is cosmetic: `loginAs(player)` changes a JavaScript string and no Firebase Authentication is used. Browser code can choose any player and exposes an admin tab to every player. Whether arbitrary writes currently succeed depends on the **uninspected deployed Firestore rules**. This is a critical unresolved security risk, not a claim that the deployed database is open.
2. Prediction locking uses the device clock and a race start string without a timezone. This can disagree across client timezones and cannot defend a write without server-side rules. Result existence also locks picks only in local state.
3. The original startup initializer checks only `meta/seeded` and then calls `setDoc` on sample prediction/result IDs. A missing marker could overwrite real documents. The branch removes the automatic call; no data was changed.
4. The result editor accepts client-side result writes and clears by writing `result: null`. There is no stored source, lifecycle state, revision, actor, or audit trail. Standings recalculate from current results, so edits may silently change history.
5. Full collection listeners reveal all predictions immediately to anyone allowed to read them. Secrecy policy is not recorded. Every refresh also incurs reads; actual cost depends on use and rules.
6. Calendar IDs are numeric and intentionally kept stable, but race times are timezone-less and the static driver list includes names rather than permanent driver IDs. In-place edits can obscure historical calendar changes.
7. HTML templates interpolate dynamic Firestore data via `innerHTML`. A permissive write rule could therefore also create stored cross-site scripting risk.

## Recommended technical architecture

Stay with modular vanilla JavaScript. Use pure domain modules for scoring and championship analysis, then add small Firebase adapters. Model `seasons/{seasonId}` with a frozen scoring version and status (`upcoming`, `active`, `archived`); nested events keyed by an immutable event ID; season roster entries keyed by provider-stable driver IDs; results with source, fetched time, state, revision, and an append-only change log; predictions keyed by Firebase UID and event ID. Keep player identity under `players/{uid}` with season membership, mapping the three legacy names only after the owners verify them.

Use Firebase Authentication and Firestore rules with `request.auth.uid` and `request.time` for identity and deadlines. Prefer Google sign-in if all three players have suitable accounts; email/password is a simple alternative. Email-link sign-in has a current Spark limit of five link emails per day, so it should not be the default without confirming usage. Admin power should be an explicit claim or protected role, never a visible tab alone. A privileged synchronizer may use GitHub Actions with a dedicated service account after repository secret and IAM review. Server SDK access bypasses Firestore rules, so the service account must have minimal IAM permissions.

The new data model should coexist with legacy collections until a verified read-only reconciliation passes. A season selector can then read both schemas; avoid switching writes until Auth, rules, and migration tests pass. No 2027 roster or exact start times should be inferred from weekend dates.

## Data migration and backup strategy

See [DATA_MIGRATION.md](DATA_MIGRATION.md). Before any production change, obtain a complete timestamped export of `predictions`, `results`, `meta`, deployed rules, and relevant Auth UID mapping; record document counts and SHA-256; store the export outside Git. Restore that export into an isolated Firebase project or emulator and compare every document and computed standing. The live database must remain the source of truth during a dual-read transition. Copy documents to new season paths using deterministic IDs, create only when absent, and stop on conflicting data. No destructive rename/delete is required. A rollback switches readers to legacy paths; never delete the backup. This procedure is designed but **cannot be called verified for production** until console access, a real export, and a restore drill are completed.

## Data provider comparison

| Source | Verified coverage and limits | Suitable role | Limitation |
| --- | --- | --- | --- |
| [Jolpica](https://api.jolpi.ca/docs/) | Ergast-compatible schedules, drivers, constructors, results; [4 requests/s burst and 500/hour sustained unauthenticated](https://github.com/jolpica/jolpica-f1/blob/main/docs/rate_limits.md); [free non-commercial CC BY-NC-SA 4.0](https://github.com/jolpica/jolpica-f1/blob/main/TERMS.md) | Primary structured calendar and result candidate | Community service, no guarantee of uptime or FIA-final status. Verify its actual 2027 response and license fit before use. |
| [OpenF1](https://openf1.org/) | Historical sessions since 2023, [3 requests/s and 30/min free](https://openf1.org/); live window requires a €9.90/month supporter tier | Cross-check session times, cancellations, roster and classification | Independent, non-official; free historical data only outside its live window. Its [2026 race-session response](https://api.openf1.org/v1/sessions?year=2026&session_name=Race) includes UTC times and cancellation flags, but this alone does not verify FIA finality. |
| [FIA documents](https://www.fia.com/documents/official-regulations) | Publishes race classifications and decisions | Final-status verification and amendment evidence | No verified stable machine-readable API; manual review or carefully reviewed ingestion is required. |
| [Formula 1 calendar](https://www.formula1.com/en/racing/2027) | Official 2027 weekend calendar lists 24 rounds | Official calendar cross-check | Weekend dates do not provide every exact UTC session time or an open data license. |

Recommendation: cache Jolpica responses in a privileged scheduled job, validate against existing IDs and official calendar announcements, and leave results provisional until final evidence is recorded. Use OpenF1 as a cross-check, not a second source of truth. An API outage or absent event never deletes data. No API calls or synchronization have been activated in the app.

## Estimated ongoing infrastructure cost

For three players and a small cache, the target is **$0 additional recurring cost**, conditional on staying within quotas. [Firestore's free quota](https://firebase.google.com/docs/firestore/pricing) is 1 GiB stored, 50,000 reads/day, 20,000 writes/day, and 10 GiB outbound/month; paid managed backup/restore, PITR, and clone features are excluded. [Standard GitHub-hosted Actions runners are free for public repositories](https://docs.github.com/en/actions/concepts/billing-and-usage). [Scheduled workflows run on the default branch and may be delayed](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows); a feature-branch workflow cannot secretly start syncing production. Firebase Hosting and Authentication may fit their free limits, but actual plan, hosting, traffic, and auth settings are unverified. OpenF1 live access is €9.90/month if needed; this proposal does not require it. A cost estimate is not a bill guarantee.

## Initial UI and UX direction

Use graphite surfaces (`#17191c`, `#22252a`), restrained red (`#e10600`), off-white text, and one condensed display family with a readable body family. Place the next race, local start time, deadline and prediction state above standings. Use a season selector in the header and compact navigation for mobile. Keep each P1–P5 pick as a labeled native control with driver/team identity and duplicate prevention. Show provisional vs verified results clearly. History should be read-only and accessible without exposing admin controls. Preserve text contrast, focus states, reduced-motion behavior, and one-column layouts below tablet width.

## Decisions requiring owner input

1. Which existing player owns each future Firebase Auth account? This is necessary before binding John, Renan and Ronaldo to UIDs.
2. Should predictions stay private until race start, deadline, or result publication? Current code reads all picks immediately.
3. What is the prediction deadline relative to race start, and what happens if the start time changes after picks are submitted?
4. What tie breaker should decide equal season totals? The math engine reports unresolved ties until a rule is approved.
5. Which account is the administrator, and should result corrections require a second review?
6. Is this strictly a non-commercial fan competition? Jolpica's license and OpenF1's personal-use terms depend on this.
7. Which Firebase project and hosting site are staging? Production access is needed later for rules inspection, backup, and reconciliation, but no change is authorized yet.
8. Confirm the final 2026 classification and standings before approving archival. The final Abu Dhabi race is dated today in the current source, and the seed is incomplete.
