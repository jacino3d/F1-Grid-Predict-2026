# Milestone 4 local verification and external gates

## Local evidence

- Domain/provider/migration/policy/reconciliation suite: **27/27 passed**.
- Focused Firestore suite: **15 authorization assertions passed**, plus legacy fixture restore/count/score reconciliation.
- Three-player Auth/Firestore browser workflow: passed persistent/reloaded predictions, privacy and collection-query rejection, browser-clock manipulation, locked writes, revised results, recalculated standings, idempotent sync, overrides, substitution/cancellation/postponement and archived protection.
- New integration regressions: unconfirmed roster blocks predictions; confirmed document-backed roster opens eligibility; before-deadline substitutions permit edits; after-deadline substitutions retain picks and award no transferred points; actual classification participants remain separate from prediction eligibility; shortened classification/amendment/cancellation scoring; provider outage preservation; admin request creation/impersonation rejection, transaction-time role checks and crash replay receipt; overlapping-job lease.
- Browser admin form: document-backed roster confirmation persisted and audited; only fields for the selected review type are shown.
- Backup v2 drill: exact document/count/hash equality after restore, including int64, timestamp nanoseconds, bytes, coordinates, vectors and references retaining their original project/database identities. Production export preparation has not been executed.
- Staging build and artifact verification passed with explicit fake build-check settings. Emulator identities/routes, loopback admin API and privileged server imports are excluded.
- Real OpenF1 historical drivers/session_result requests: HTTP 200, 20 rows each. Raw attributed source URLs, fetch timestamps and bodies retained. No competition records changed.
- Current dependency reports: **15 development findings (one high, 14 moderate)**; **zero runtime findings**. Same-major tar remediation unavailable at the current CLI dependency requirement; no forced breaking fix.
- Desktop 1440×1000 and mobile 390×844 captures use Portuguese/São Paulo browser settings: `m4-desktop.png`, `m4-mobile.png`, `m4-mobile-predictions.png`, `m4-mobile-review.png`. Captures are local review artifacts excluded from Git.

## Cloud/staging checks not represented as completed

No real staging project/configuration, actual player UIDs, WIF credentials or deployment approval was supplied. Real Google OAuth, cloud IAM denial tests, quota usage and cloud workflow execution remain owner setup/validation gates. The prepared workflow is inert, and its default-branch prerequisite is documented. The emulator does not emulate Google IAM.

## Production preservation

No production data/rules inspection or mutation, deployment, 2026 closure, paid infrastructure or production scheduling occurred. New 2026 application/worker writes are explicitly disabled. The production runbook requires complete inventory, independent verified standings, type-preserving export, isolated restore, exact reconciliation, FIA evidence, rollback rehearsal and separate explicit approvals.

## Owner decisions

1. Provide/create the isolated Spark staging project and public web config, then approve staging deployment when ready.
2. Verify and approve each actual Google UID; confirm John as admin without reusing emulator identities.
3. Approve the proposed 2027 policy snapshot for production activation; current snapshots remain unapproved for production.
4. Choose supervised manual staging runs initially, or approve WIF/IAM and a default-branch workflow arrangement later. Neither cloud credentials nor enable switches were configured here.
5. Review the residual development CLI advisory before release tooling is used against cloud resources.
6. Supply authorized production read-only access, verified historical reference and final FIA evidence before any production migration/closure decision.

Current setup/cost/source/release guides: `docs/STAGING-WIZARD.md`, `docs/CLOUD-ARCHITECTURE.md`, `docs/MILESTONE4-SOURCES.md`, `docs/PRODUCTION-2026-RUNBOOK.md`.
