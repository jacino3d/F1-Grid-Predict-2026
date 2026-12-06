# Staging setup — owner checklist

No staging project, credentials, real-account mappings, cloud IAM or deployment approval has been supplied. Everything below is preparation; no cloud resource or workflow has been enabled.

## 1. Create the isolated Spark project

- Firebase Console → Add project → choose `f1-grid-predict-staging-<suffix>`. Keep Spark, no linked billing account. Do not select production `f1-grid-predict-2026`.
- Build → Authentication → Get started → Sign-in method → Google → Enable; choose support email.
- Authentication → Settings → Authorized domains → add the actual staging Hosting domain.
- Build → Firestore Database → Create database → Standard / Native mode → choose region → Production mode (deny-all until reviewed rules deployment).
- Project settings → General → Your apps → Add web app → copy its public configuration into ignored `config/staging.local.json`, following `config/staging.example.json`. No service-account key belongs in browser config.

## 2. Build and review before approving deployment

```powershell
npm ci
npm test
npm run build:staging -- config/staging.local.json
npm run verify:staging
```

The minified artifact excludes synthetic identities, synthetic login routes, loopback APIs, privileged SDK/server code and development tools. Only Google Auth and Firestore client access are shipped. A missing/invalid staging project fails closed. Production project IDs are rejected. Runtime dependency audit is separate from build-content verification.

After explicit staging deployment approval only:

```powershell
firebase deploy --project YOUR_EXACT_STAGING_ID --config firebase.staging.json --only hosting,firestore:rules,firestore:indexes
```

No default project alias exists. This command must never target the production project.

## 3. Link verified real identities

- Each player visits staging and clicks **Entrar com Google** once. An unapproved account is denied competition access but is visible in Authentication → Users.
- Verify each real account owner and UID with John, Renan and Ronaldo. Firestore → Data → create `approvedUsers/{actualUid}` with `displayName`, `role` (`admin` only for John), `revoked:false`.
- Bootstrap a staging-only season in Firestore Data with status `upcoming` or `active`, `synthetic:false`, exact `players` UID array, `playerNames` UID→display-name map, rules `{id:'exact-top-five-v1',pointsByPosition:[10,7,5,3,1],tieBreaker:'shared'}`, and the proposed policy snapshot from `src/policies.mjs`. Keep `productionApproved:false`. The new worker never creates/mutates 2026.
- No account mapping has been invented by the agent. Emulator `dev-*` accounts are not real identities and are absent from staging builds.

## 4. Choose how to process administrative requests

The static staging app writes an authenticated admin-only request queue. Firestore rules reject non-admin, impersonated and modified requests. Worker transactions recheck admin status and season participation, validate the command/evidence, create immutable application audit records and an atomic request receipt. A retry after a crash cannot apply the command twice. Pending/completed/failed states are shown to the admin. No web server or Cloud Function is necessary, but a request waits for a worker execution.

Initially run a supervised, one-shot worker from an approved operator terminal. After service-account/ADC setup below:

```powershell
$env:F1_ENV='staging'
$env:F1_PROJECT_ID='YOUR_EXACT_STAGING_ID'
node scripts/cloud-sync.mjs
# Only after separate staging-write approval:
$env:F1_STAGING_WRITES_APPROVED='true'
node scripts/cloud-sync.mjs --write
```

Remove emulator environment variables before cloud execution. Cloud workers reject emulator mixing and production settings. Dry run reads/reports pending work and provider data; it does not acquire a write lease, alter requests, results or health. Write mode performs explicit reviewed commands and scans active seasons to recover missed synchronization windows.

## 5. Prepare least-privilege cloud authentication

Google Cloud Console → select staging project → IAM & Admin → Service Accounts → Create `f1-staging-sync`. Do not download a key. IAM & Admin → Roles → Create custom role with only:

`datastore.databases.get`, `datastore.databases.getMetadata`, `datastore.entities.get`, `datastore.entities.list`, `datastore.entities.create`, `datastore.entities.update`.

Grant that role to the service account on staging only. No deletes, rule deployment, Auth administration, Owner or Editor. [Firestore Native IAM documents transaction/get/list/write permissions](https://cloud.google.com/firestore/native/docs/security/iam). IAM is not document-scoped client security: a compromised worker principal can still update arbitrary staging documents. Audit immutability is enforced by application operations and client rules, not a claim that IAM makes a malicious server powerless. A separate read-only backup principal must not receive write permissions.

For local manual validation, an authorized owner can use `gcloud auth application-default login --impersonate-service-account=SERVICE_ACCOUNT_EMAIL` with the required impersonation grant. No ADC operation has been performed here. If organization policy or API setup prompts for billing, stop; do not link a billing account as part of this checklist.

## 6. Prepare GitHub short-lived identity (after owner approval)

Verified repository identity: `repository_id=1249756402`, `repository_owner_id=37091809`. Recheck these before setup. Google Cloud Console → IAM & Admin → Workload Identity Federation → Create pool `f1-staging` → add OIDC provider `github`, issuer `https://token.actions.githubusercontent.com/`.

Map `google.subject=assertion.sub`, `attribute.repository_id=assertion.repository_id`, `attribute.repository_owner_id=assertion.repository_owner_id`, `attribute.ref=assertion.ref`. Provider condition:

```text
assertion.repository_id=='1249756402' && assertion.repository_owner_id=='37091809' && assertion.ref=='refs/heads/feature/2027-upgrade' && assertion.sub=='repo:jacino3d/F1-Grid-Predict-2026:environment:f1-staging'
```

Grant `roles/iam.workloadIdentityUser` **on the staging service account**, to:

```text
principalSet://iam.googleapis.com/projects/STAGING_PROJECT_NUMBER/locations/global/workloadIdentityPools/f1-staging/attribute.repository_id/1249756402
```

Restrict pool/provider management to the owner. The provider's numeric IDs, branch and environment restrictions prevent another repository or an untrusted PR from borrowing this identity. Review future approved release-branch changes explicitly. Follow [Google's deployment-pipeline federation guide](https://cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines); GitHub uses the verified `google-github-actions/auth@v3` action with short-lived credentials. Generated credential files are ignored by Git and cleaned by the action.

GitHub → repository Settings → Environments → create `f1-staging`; set permitted deployment branches and reviewer protection where the account supports it. Then Settings → Secrets and variables → Actions → Variables: add these **repository-level variables**. The job enable condition is evaluated before environment-level variables are available; do not place the enable switch only in the environment.

| Variable | Initial value |
|---|---|
| `F1_STAGING_PROJECT_ID` | Actual staging project ID |
| `F1_STAGING_WIF_PROVIDER` | `projects/NUMBER/locations/global/workloadIdentityPools/f1-staging/providers/github` |
| `F1_STAGING_SERVICE_ACCOUNT` | Actual staging sync service-account email |
| `F1_STAGING_AUTOMATION` | Leave unset until approved; `enabled` activates this staging job |
| `F1_STAGING_WRITES_APPROVED` | Leave unset/false until separately approved |

The workflow uses read-only repository permission plus `id-token:write`, a 20-minute timeout, non-canceling concurrency, and a 25-minute database lease. It is inert without the enable variable. Manual dispatch defaults to dry run. Scheduled staging writes also require the separate write flag. No production settings are supported.

**GitHub prerequisite:** scheduled and manually dispatchable workflow files must exist on the repository's default branch. We have not merged into `main`, so the prepared feature-branch workflow cannot currently supply scheduled execution. Until a separately approved merge or separately approved automation repository exists, use the one-shot operator command above. This limitation is not solved by secretly changing the default branch.

## Real-account validation gate

Once the owner provides the actual project/config and approves staging deployment: verify Google popup flow on phone and desktop; deny a fourth/unapproved Google account; approve each verified UID; confirm membership, private predictions, deadlines, and queued admin review. Then verify WIF/IAM with a dry run and a denied out-of-scope principal. Those cloud/account checks remain blocked by external setup, not simulated as completed emulator tests.
