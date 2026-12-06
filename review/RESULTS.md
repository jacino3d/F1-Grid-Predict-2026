# Development verification — 2026-12-06

- Original baseline: 4 tests passed.
- Current domain/provider/migration/season/sync suite: 20 tests passed.
- Firestore emulator: 15 authorization assertions passed using `demo-f1-grid-predict` and Java 21.
- Representative legacy fixture export/restore: exact documents, counts and 26-point score reconciled in the emulator.
- Headless Chrome: no JavaScript errors; local prediction save and read-only history passed; 390px layout has no page overflow.
- Captured and visually reviewed `desktop.png`, `mobile.png`; also captured `mobile-predictions.png`. PNGs remain local review artifacts, excluded from Git.
- Full development dependency audit after compatible fixes: 20 vulnerabilities (14 moderate, 6 high). Remaining advisories include Firebase/CLI transitive packages. No forced breaking downgrades were applied. `npm audit --omit=dev` reports zero, but the full tooling audit is unresolved.
- No production data, rules, credentials, synchronization, deployments, or 2026 closure were exercised.
- Local GitHub CLI token remains invalid. No repository permission changes were made.

The UI is a fixture prototype. It is not yet connected to Google sign-in or Firestore. The sync executor is atomic in its in-memory adapter; persistent Firestore execution and official-source verification remain incomplete. The fixture restore drill does not verify the production backup.
