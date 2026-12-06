# Data protection and migration design

## Legacy data observed in source

- `predictions/{raceId}_{player}`: `{raceId: number, player: string, picks: string[5], updatedAt: number}`.
- `results/{raceId}`: `{raceId: number, result: string[5] | null, updatedAt: number}`.
- `meta/seeded`: `{at: number}`.
- Calendar IDs and sample data in `index.html` are not a complete production database. The sample contains results for only four races.

## Backup gate before migration

1. Obtain read-only access to the production project, exported deployed rules, Auth users, and its actual hosting configuration. Record project ID and UTC snapshot time.
2. Export every document in `predictions`, `results`, and `meta`, including IDs and exact field types, with a least-privilege service account. Save encrypted files outside the repository. Never commit personal predictions or service credentials.
3. Record counts and SHA-256 hashes. Re-read all collections and compare counts; if writes occurred during the export window, pause and repeat using a consistent snapshot method or a controlled maintenance window.
4. Restore to a separate project or emulator. Verify document-by-document equality, all stored race IDs, all three players, canceled events, the scoring version, and computed standings against the owner-approved original. A successful export alone is not a verified backup.
5. Keep the verified archive immutable and test restoring it before any new schema is written. Managed Firestore backup/restore has additional cost; obtain cost approval if selected.

No production export, restore, or migration has been run by this branch. The gate above remains open.

## Reversible target schema

| Path | Key fields |
| --- | --- |
| `players/{uid}` | `displayName`, `legacyName`, `createdAtUtc`, protected `role` |
| `seasons/{year}` | `status`, `rulesVersion`, `pointsByPosition`, `tieBreaker`, `closedAtUtc` |
| `seasons/{year}/events/{eventId}` | immutable `eventId`, provider IDs, `round`, circuit, UTC times, status, `calendarHistory` |
| `seasons/{year}/predictions/{eventId}_{uid}` | `eventId`, `uid`, five stable driver IDs, `submittedAtUtc`, revision |
| `seasons/{year}/results/{eventId}` | classification, source, lifecycle status, source document link, revision, fetched time, override flag |
| `seasons/{year}/audit/{changeId}` | actor, UTC time, old/new hashes, reason and source |

The branch includes `planLegacyArchive` as a dry-run, no-write helper. It copies each exported legacy document unchanged into `seasons/2026/legacyPredictions` or `legacyResults`, adds a stable legacy event reference, skips identical target documents on rerun, and stops on conflicts. This is a staging step; it does not assert that the export is complete and it does not bind player names to UIDs.

For 2026, map each legacy numeric race ID to a permanent `2026-legacy-{id}` event ID. Preserve the old ID in `legacyRaceId`. Preserve original driver strings until each can be reconciled to a stable provider driver ID; never guess a substitution from similar names. Preserve original documents in place. Create target documents only if absent, and compare any existing target byte-for-byte before treating a rerun as idempotent. Do not calculate and write historical points before checking the complete production set and the approved rules.

## Season closure

Generate a dry-run summary from the verified snapshot: per-event points, canceled events, standings, champion or unresolved tie, and source references. Require confirmed final classification and owner approval. Then set the season to archived, store the summary and rules version, and enforce read-only access in rules. Corrections must be an explicit admin action with reason, previous value, new value, and recalculation audit record. Never overwrite an admin override during provider sync.
