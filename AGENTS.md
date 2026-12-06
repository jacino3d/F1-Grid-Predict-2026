# Repository working rules

- Work on `feature/2027-upgrade`. Never deploy or write to the production Firestore project from development scripts.
- Treat `index.html` seed predictions and results as incomplete examples, not a production snapshot or an official classification.
- Preserve legacy Firestore document IDs and the 2026 scoring rule `[10, 7, 5, 3, 1]` until a verified export, reconciliation, and approved migration exist.
- Store new event times as UTC ISO 8601 strings and display them with the browser's local timezone.
- Do not infer cancellation from an absent provider event. Do not call a result FIA-final without a verified FIA source.
- Use Brazilian Portuguese for user-facing text. Keep domain logic independent of Firebase and test it with `npm test`.
- Do not add scheduled jobs, paid services, production rules, migrations, or season closure without the approvals specified in `docs/ROADMAP.md`.
- Update `CHANGELOG.md` and the roadmap checklist with each logical change.
- Development defaults: John is admin; Google sign-in requires a UID allowlist; equal points share the championship. Never invent account UIDs.
- Use project `demo-f1-grid-predict` for emulator tests. Never use the legacy production config in tests. New browser code must not receive privileged credentials.
- `docs/MILESTONE3.md` is the current integration guide. Runtime/admin processes must fail closed unless both exact localhost emulators are configured. Synthetic login routes must never enter a staging deployment.
- Run `npm test`, `npm run test:security` and `npm run test:e2e` after changes to persistence or authorization. Staging build commands prepare files only; deployment still requires approval.
