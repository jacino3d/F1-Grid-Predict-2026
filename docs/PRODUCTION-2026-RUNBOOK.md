# 2026 preservation and release gate

**Status: preparation only.** No authorized production access, verified production export, final standings or final-race evidence has been provided. No production read/write/deployment is performed by development tests. All application/worker 2026 mutations are disabled.

## Gate 1 — inventory and independent reference

- Obtain explicit read-only production inspection/export approval and identify the exact project/database and current deployment commit. Inspect deployed rules and Auth configuration only after that approval.
- Inventory every collection/subcollection and document count, including unexpected collections; do not limit the export to repository seed data.
- Record the legacy race-ID mapping, historical calendar including cancellations, original predictions/results, and scoring `[10,7,5,3,1]`.
- Independently verify original standings using the current production app and a separate calculation. Prepare an owner-approved reference file with `scoringVersion:'exact-top-five-v1'`, original player names, `calendarRaceIds`, `canceledRaceIds`, and exact `totals`. Do not generate the reference by copying the migration's own computed output.
- Verify the last race's FIA final classification, subsequent decisions and any amendments. A result existing in Jolpica or a repository seed is insufficient. Final classification verification does not itself authorize season closure.

## Gate 2 — type-preserving consistent export

Use a dedicated principal with only `datastore.databases.get`, `datastore.databases.getMetadata`, `datastore.entities.get`, and `datastore.entities.list`. No write/delete/restore/deploy permissions. Review ADC/IAM separately from client rules. Do not use the synchronization principal for backups.

Arrange an owner-approved maintenance window with writers stopped. The prepared exporter reads the complete discovered inventory in a read-only Firestore transaction snapshot, preserves types and checks collection-inventory stability. If inventory changes or the transaction fails, abort and retry; never deliver a partial export as verified. Check estimated reads/available Spark quota first. Managed Firestore exports/backups/restore may require billing and are not activated here.

After explicit export approval only, in a terminal with no emulator variables and approved read-only ADC:

```powershell
$env:F1_READONLY_EXPORT_APPROVED='f1-grid-predict-2026'
node scripts/export-authorized-readonly.mjs f1-grid-predict-2026 PATH_OUTSIDE_GIT\2026-original.json
Remove-Item Env:F1_READONLY_EXPORT_APPROVED
```

The approval variable is an operator safety interlock, not proof that approval was given; do not set it without that approval. The exporter cannot overwrite an existing file and performs no mutations. Preserve the manifest/hash, UTC capture window, operator identity and original deployed-rules copy. Store the file encrypted or in an appropriately protected owner-controlled location, outside public Git. No service-account key or production prediction export is committed.

Backup format v2 preserves nanosecond timestamps, int64, bytes, coordinates, arrays/maps, null, references including project/database identity, vectors and special numeric values. Cross-project reference values are preserved as references; restoring a reference does not fetch the referenced document. No production export has been run to validate this against the actual database.

## Gate 3 — isolated restore and reconciliation

Start empty local Auth/Firestore emulators under `demo-f1-grid-predict`. Do not point restore tools at any cloud project. With both exact emulator environment variables set:

```powershell
node scripts/typed-backup.mjs restore PATH_OUTSIDE_GIT\2026-original.json f1-grid-predict-2026
node scripts/typed-backup.mjs export PATH_OUTSIDE_GIT\2026-restored.json
node scripts/reconcile-2026.mjs PATH_OUTSIDE_GIT\2026-original.json PATH_OUTSIDE_GIT\2026-restored.json PATH_OUTSIDE_GIT\2026-owner-verified-reference.json
```

Restore validates integrity first, requires an empty isolated target, uses create-only batches and compares hashes/counts afterwards. Reconciliation requires every original encoded document to remain identical, verifies predictions/results and every original player's exact total against the independent reference. Review collection counts and all unexpected records, not just the displayed league total. If a restore is interrupted, discard that isolated emulator and start from the intact original; never resume into a partly restored target as though it were verified.

## Gate 4 — migration rehearsal and approval

- Generate the deterministic legacy archive plan using the existing no-write migration planner against the verified export adapted in memory to its legacy document envelope. Preserve numeric race IDs, original field values and original player names. Do not infer real UID mappings.
- Rehearse create-only target writes **in the isolated emulator only**. Identical existing targets are skipped; conflicts stop the plan. Keep original collections intact. Record target counts separately from original counts.
- Export the rehearsed state and run reconciliation against the untouched original and independent standings reference. Test calendar changes without reassigning original IDs.
- Owner verifies real UID bindings, final standings, champion/shared champions and FIA evidence. Obtain separate explicit production migration/deployment approval and, later, explicit 2026 closure approval. No prepared worker can bypass these gates.

## Rollback rehearsal

The migration design never deletes or overwrites original legacy collections. During rehearsal, save a reader/configuration checkpoint pointing to legacy paths, switch only the isolated reader to the new season paths, then switch it back. Verify original prediction/result document hashes and all standings again. This proves the rollback path without a production write. If a release later fails, stop the new writer/scheduler and revert the approved reader/deployment to the recorded original commit/configuration; do not delete historical records or attempt an unreviewed reverse migration. Any production rollback deployment also requires the owner's authorization.

## Release checklist — all must be satisfied

- [ ] Actual production collection/rules inventory inspected with authorized access.
- [ ] Complete type-preserving export, protected original and verified integrity hash.
- [ ] Successful empty-target isolated restore, exact document counts and encoded document equality.
- [ ] Predictions, results, canceled events and all original player totals reconciled independently.
- [ ] Exact legacy-ID preservation and verified real UID ownership.
- [ ] Final race classification and subsequent amendments verified from FIA documents.
- [ ] Proposed 2027 policies approved for 2027 only; no retroactive 2026 policy/scoring change.
- [ ] Staging real-account, queue, WIF/IAM, browser/mobile and dependency review accepted.
- [ ] Migration and rollback rehearsals accepted.
- [ ] Explicit approval for production migration/deployment.
- [ ] Separate explicit approval for final 2026 closure.

All boxes remain production gates. Local synthetic tests do not satisfy production-access or owner-approval requirements.
