# Milestone 3 verification

Commands run against `demo-f1-grid-predict`, never production:

- `npm test`: 22 domain/provider/migration tests, including the actual captured Jolpica calendar and missing-event-roster behavior.
- `npm run test:security`: 15 authorization assertions plus a legacy fixture backup/restore drill.
- `npm run test:e2e`: three independent Chrome profiles authenticate via the Auth emulator, save distinct picks to Firestore, reload them, and verify unrevealed read/query denial. The workflow checks server deadlines despite a browser clock set to the past, locked-event reopening rejection, malformed payloads, invalid/duplicate drivers, revoked access, cross-season membership, admin HTTP token/role rejection, provisional results, revised standings, repeated-result idempotence, override protection, future postponement/cancellation, substitution record preservation, and synthetic archival protection.
- Typed backup restore: all documents and collection counts/hash match; timestamps with nanoseconds, bytes, references, coordinates, literal map tags, arrays, special numbers, int64 and vectors survive restoration. Original predictions/results and player scoring reconcile.
- Staging build: successful with explicit fake build-check config; invalid example/production-style settings rejected; no deployment.
- Desktop 1440×1000 and mobile 390×844 captures: `m3-desktop.png`, `m3-mobile.png`. PNGs remain local review artifacts.
- Dependency audit: before 20 package findings (6 high); after compatible gRPC patch 15 (1 high, 14 moderate), all remaining in development tooling. `npm audit --omit=dev` reports zero with Firebase and firebase-admin now classified as runtime dependencies. Raw reports and exact dependency chains are retained.
- Real Jolpica request: HTTP 200, response URL/time/body in `jolpica-live-calendar.json`. It was not written into historical competition collections.

The browser workflow uses explicitly synthetic emulator identities and data. It does not verify real Google OAuth, real UID ownership, cloud IAM or the production database. Firestore emulator IAM is not a production IAM simulation. Provider event rosters may be unavailable before races; these remain unresolved, rather than guessed. No official final classifications are inferred from Jolpica.

The captured Jolpica data is attributed to Jolpica-F1, supplied under its [CC BY-NC-SA 4.0 terms](https://github.com/jolpica/jolpica-f1/blob/main/TERMS.md). It is not FIA final-classification evidence.
