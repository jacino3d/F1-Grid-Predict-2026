# Cloud synchronization, cost and failure model

## Selected staging architecture

Firebase Hosting serves the static client. Google Authentication plus Firestore rules protect direct prediction reads/writes. Admins submit immutable `adminRequests` to Firestore. A GitHub standard runner uses short-lived Workload Identity Federation credentials to validate and execute those requests and synchronize active seasons. It uses no hosted HTTP server, Cloud Function, Cloud Run service or paid scheduling product.

This can fit Spark and public-repository free allowances, subject to actual project configuration, IAM/API availability, quotas and organization policy. It has not been cloud-validated because no staging project/config or WIF credentials have been supplied. [Firebase requires Blaze to deploy Cloud Functions](https://firebase.google.com/docs/functions/get-started); we did not assume that the previous loopback server could be deployed on Spark. A paid, always-on admin endpoint would be a different architecture and requires separate approval.

| Component | Expected added recurring cost | Verified requirement / trade-off |
|---|---|---|
| Static Hosting + Google sign-in | $0 target within allowances | Separate Spark project; no phone auth or paid functions. [Firebase plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) |
| Firestore database | $0 target | [Free quota](https://firebase.google.com/docs/firestore/pricing): 1 GiB, 50k reads/day, 20k writes/day, 10 GiB egress/month. Managed backup/PITR/restore are not included |
| Standard GitHub runner, public repository | $0 | [Published Actions billing](https://docs.github.com/en/actions/concepts/billing-and-usage). Private repository or larger runner changes the budget |
| Workload Identity Federation / IAM API | $0 IAM charge | [Google IAM pricing](https://cloud.google.com/iam/pricing). Identity setup and least-privilege bindings are required; not a service-account key in Git |
| Jolpica | $0 non-commercial access | 4 requests/sec, 500/hour current published limits; cache/retry and provider outages must be handled |
| OpenF1 secondary checks | $0 historical tier | Live access is excluded. Historical sessions only, with explicit identity mapping |

Illustrative budget, not measured production usage: one active 24-race season with three players has about 24 events, 24 results and at most 72 prediction documents. A 30-minute whole-season synchronization is on the order of several thousand reads/day and a few hundred small health/lease writes/day when classifications are unchanged, plus player/UI traffic. Roughly 49 provider requests/run at season end is about 98/hour before retries, below the currently published Jolpica sustained limit. More seasons, retries, repeated admin actions and listeners increase usage. Inspect Firebase Usage before enabling; no billing instrument has been activated.

## Execution safety

- `.github/workflows/staging-sync.yml` is inert unless the owner sets the repository enable variable. Manual mode defaults to dry run. Write mode requires a separate explicit staging-write flag. The runtime rejects production and emulator mixing before initializing ADC.
- Workflow concurrency prevents simultaneous GitHub jobs. A Firestore lease also protects against a concurrent operator process. Lease expiry is 25 minutes, beyond the job's and worker process's 20-minute timeout. A killed runner leaves a recoverable expiry rather than a permanent lock.
- Each queued mutation gets an atomic receipt in the same transaction as its state change/audit. A crash before queue acknowledgement can replay safely without duplicating the operation. Revoked/demoted admins are rejected again at execution time.
- Missed windows are recovered by scanning active seasons and all pending requests on the next run. No incremental pointer assumes every scheduled run happened. Completed/archived/2026 records are excluded.
- Errors preserve existing calendar, rosters, results and points. Provider health records preserve last success while recording failure. Workflow failure is visible in GitHub; lease health retains status, last success, next expected check and error. Admin queue failures are shown in the UI.
- Predictions use Firestore `request.time`; schedule delays cannot reopen or extend them. Postponement after lock/reveal retains the original deadline. Never infer cancellation from omission.

[GitHub scheduling documentation](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows) warns that jobs can be delayed, schedules run on the default branch, and public schedules can be disabled after inactivity. This feature branch has not been merged, so the workflow cannot currently provide scheduled service. No production scheduling is defined. Use the explicit operator one-shot recovery command in `STAGING-WIZARD.md` until an approved default-branch arrangement exists. If no job runs, the system cannot send a reliable failure notification by itself; the owner must monitor GitHub/last-success status.

## Alternatives if free cloud setup is blocked

1. Run the same worker manually on the owner's computer with short-lived impersonated ADC. No server bill, but synchronization depends on operator availability.
2. Keep roster/classification/calendar verification manual using the queue and an operator one-shot run. Direct player prediction writes still enforce privacy/deadlines without a worker.
3. A separately approved automation repository could host the workflow on its default branch. WIF must be restricted to that repository's actual numeric identity; no repository is created automatically.
4. A Functions/Run endpoint would improve administrative latency but requires separate billing/hosting review. It is not silently activated as a fallback.

## IAM and release boundary

The sync principal needs Firestore get/list/create/update and transaction permissions, not delete, IAM administration, Auth administration or rule deployment. Client rules do not constrain server credentials; a compromised principal remains a risk. Protect workflow changes, WIF conditions and environment approvals. Backups use a different read-only principal. Real IAM policy simulation, project quotas and Google-account validation remain external acceptance checks.
