# SUTRADHAR v7 — Master task batch planning (staging alpha)

## Status and operating boundary

CODED / exact-head CI pending. The Master manually prepares a manifest; this is deterministic validation, not autonomous task decomposition, source-code analysis, semantic completeness proof or execution. Central remains the authority. No new schema, provider calls, Git mutation, task claims, production deployment or release approval. G0–G7 HOLD.

## Prepare one project batch

Use an already approved current Master on a trusted developer CLI machine. Build Central and CLI from the same reviewed source. Independently review the project ID, repository, actual baseline commit(s), complete write paths, shared contracts, dependencies and acceptance criteria. Save a private UTF-8 JSON file (do not put credentials or private provider content in the file). Retain the exact request ID and file until the outcome is reconciled.

Example manifest (replace all illustrative IDs, paths, baselines and descriptions):

```json
{
  "request_id": "batch_example_001",
  "project_id": "project_example",
  "expected_master_epoch": 7,
  "tasks": [
    {
      "ticket_id": "ticket_example_a",
      "baseline_sha": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      "branch_name": "ai/example_a",
      "title": "Add inventory interface",
      "description": "Review and implement the scoped inventory contract.",
      "risk": "MEDIUM",
      "write_scopes": ["src/inventory.ts"],
      "acceptance_criteria": ["Inventory contract tests pass"],
      "dependencies": [],
      "contract_keys": ["api:inventory"]
    },
    {
      "ticket_id": "ticket_example_b",
      "baseline_sha": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      "branch_name": "ai/example_b",
      "title": "Add inventory tests",
      "description": "Verify the exact inventory contract and negative cases.",
      "risk": "LOW",
      "write_scopes": ["tests/inventory.test.ts"],
      "acceptance_criteria": ["Missing inventory records are rejected"],
      "dependencies": ["ticket_example_a"],
      "contract_keys": ["api:inventory"]
    }
  ]
}
```

The example SHA is not a real verified baseline. A dependency becoming DONE does not update another ticket's immutable baseline or prove the baseline contains the upstream change. Independently determine whether dependent work is valid at its chosen baseline; if not, plan the downstream ticket separately after upstream merge and review. Never automatically rebase or expand write scopes.

## Preview and commit

1. On the trusted developer CLI with its existing enrolled identity, run `npm run edge:worker -- plan-batch-preview AGENT_ID MANIFEST_FILE`. Inspect the complete original manifest and the returned ordered tickets, path/contract declarations, approval requirements, and preview SHA-256. The preview is read-only with respect to tickets/approvals; signed authentication still records its nonce.
2. If the preview is rejected, correct the manifest before any commit. A batch has 2–10 tasks and a 64 KiB serialized tasks ceiling; CLI file ceiling is 70,000 bytes. Each task has exact fields and must explicitly declare dependencies and contract_keys (empty lists mean the planner declared none). The batch rejects duplicate or case-aliased IDs/branches, duplicate intent, internal cycles, nonexistent or cross-project/case-aliased existing dependencies, cancelled dependencies, and overlapping path/contract pairs without a transitive in-batch dependency. It never silently invents a dependency.
3. After independently reviewing every field and digest, run `npm run edge:worker -- plan-batch-commit AGENT_ID MANIFEST_FILE PREVIEW_SHA256 CONFIRM_PLAN`. The same exact manifest/request ID and current Master epoch must be retained. Central revalidates all rules, branch/project state, approvals and dependencies transactionally. Either every ticket, approval, dependency, event and command receipt is persisted or all roll back. The final DB-clock Master lease check happens before receipt finalization.
4. If the response is uncertain, preserve the manifest, request ID and digest; inspect Central first. Only an identical signed retry on still-current authority can retrieve the same receipt. Do not create a fresh request ID or alter the payload to bypass a possible prior admission. The preview does not reserve resources.
5. WAITING_AUTHORIZATION requires the existing separate Owner approval. READY is a lifecycle state, not an execution grant: dependencies must reach DONE, exact live worker lease and reservation checks must pass, and independent QA/Git controls remain mandatory. Parallel-safe here means declared conflicts have explicit dependency order, not proof of source-level independence.

## API and acceptance

Signed current-Master POST /v7/tasks/plan-batch/preview accepts agent_id, request_id, project_id, expected_master_epoch, tasks. POST /v7/tasks/plan-batch requires those exact fields plus preview_sha256. Preview and commit use identical normalized content binding; changing meaningful task fields or Master/project/request identity invalidates the digest. A preview is not a durable approval, resource reservation or independently verified baseline.

Unit tests: tests/v7_rules.test.ts. Disposable MySQL tests: tests/v7_mysql_integration.test.ts. They cover deterministic topology, conflict reachability, malformed declarations, exact identity, stale preview, concurrent receipt replay, blocked dependent claim and complete rollback on late branch collision. Real Master/operator UI, autonomous decomposition and semantic discovery, independently verified baseline and combined QA, physical failover and live acceptance are still open. No production change.


## Packaged Desktop Master planner (manual staging alpha)

Exact baseline `804726e` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45463312420) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45463312581), including previous Desktop correction and Master batch admission. New Desktop Master planner and receipt lookup are CODED / EXACT-HEAD CI PENDING.

1. On the current approved Master PC with a healthy signed Central heartbeat and no maintenance hold, select its local agent. Open **Master task batch planner** under My development tasks.
2. Enter the exact existing project ID and unique batch request ID. Fill task fields and click **Add task to local draft** for each of 2–10 tasks. List scopes, criteria, dependencies and contract keys one per line. Review the entire read-only draft; remove the last draft task if it needs correction. Do not put secrets in task text. Baseline commits must be independently verified by the operator; the UI does not verify Git.
3. Click **Validate and preview exact batch**. Electron main obtains the current signed cluster observation; Central independently checks Master authority and all planning rules. Review ordered tickets and Owner-approval requirements along with all draft fields. Retain exact project, original agent, request ID, draft and digest privately. The preview is not a reservation.
4. Check the independent-review box and click **Confirm exact reviewed batch**. Native confirmation is required. Main submits the stored reviewed payload, not a replacement renderer payload; selection/draft changes invalidate renderer review. Central rechecks current authority and admits atomically. No claims, provider actions, execution or Git operations occur.
5. If admission is uncertain or after a restart, enter the same original agent, exact project, request ID and preview digest and click **Inspect historical admission receipt (no mutation)**. This is a signed read-only observation of the original durable command receipt. It does not require the original Master still to be Master, but the original agent and PC must remain approved and not drained. A missing/mismatched receipt is not permission to create a replacement batch. Consult Owner if the original signer is unavailable. The receipt is historical, not current ticket state or execution permission.

The local draft/review is in memory; there is no durable Desktop draft journal or automatic retry. Retain the original draft and identifiers before committing. Server and Desktop must be rebuilt together. Existing CLI manifest path remains available. New receipt endpoint POST /v7/tasks/plan-batch/receipt requires exact agent_id, project_id, request_id and preview_sha256; it verifies original actor and durable batch receipt. Signature nonces are still recorded. No source-level semantic discovery, autonomous planning, verified baseline or production acceptance. G0–G7 HOLD.


## Restart-safe reviewed admission and current-Master project picker

Exact baseline `0fc7c7a` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45478325287) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45478325508), including the previous Desktop Master planner and historical receipt lookup. New project catalog and admission journal changes are CODED / EXACT-HEAD CI PENDING.

1. Select the approved current Master agent, click **Load active projects (current Master only)** and choose the exact project by name, repository, base branch and immutable ID. The signed catalog returns at most 100 ACTIVE projects, sorted by ID. A truncated catalog is labelled; exact ID entry remains available. No Owner key, grant or provider mapping is returned. The catalog does not verify a baseline or grant execution permission.
2. Prepare and preview 2–10 tasks, independently review the Git baseline, dependencies, shared contracts and criteria, then confirm natively. Before any admission POST, main encrypts and fsyncs the exact reviewed task body and preview receipt in the per-PC `node/master-batch-journal` using OS safeStorage. It reads the original intent back. Only one unresolved intent is permitted on this PC. A successful exact receipt is stored as a separate encrypted, append-only record. No automatic deletion or automatic retry.
3. After crash/restart or an uncertain response, select the original approved agent on the original Central and click **Recover pending reviewed batch after restart**. The original project, request, draft, epoch and digest are restored for inspection, not submission. Click **Inspect historical admission receipt**. The exact verified historical receipt closes the local hold. A missing receipt is not proof of non-admission; preserve the journal and escalate to Owner. A revoked/unavailable original signer or corrupt/incomplete evidence also requires Owner review. No automatic replacement admission, journal deletion, or bypass.
4. Unconfirmed form edits and preview-only drafts are not durable. The native confirmation is the durability boundary. If a local evidence write fails, no admission is sent from that invocation; an incomplete intent may require manual Owner reconciliation. Each encrypted record is capped at 65,536 bytes; an oversized reviewed batch must be reduced before admission. The directory inventory is capped at 256 entries; retention/archive policy and physical Windows power-cut/DPAPI verification are not yet accepted. The local filesystem remains a trusted boundary, not a tamper-proof proof of remote state.

Server endpoint POST /v7/tasks/plan-batch/projects accepts exactly agent_id and expected_master_epoch; current approved READY Master, live epoch and maintenance gates are independently checked. All previous transaction, approval, dependency, claim and QA controls remain mandatory. Baseline and semantic completeness are unverified. G0–G7 HOLD.


## Owner reconciliation of unresolved Master admission

Exact baseline `85ae5a8` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45480705079) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45480705150), including encrypted Master admission journal and signed project catalog. New Owner reconciliation batch is CODED / EXACT-HEAD CI PENDING.

1. On the original approved Desktop, recover the pending reviewed draft. Copy the displayed original agent, exact project, request ID, preview SHA-256 and ordered ticket IDs (one per line) into the Central Owner dashboard's **Interrupted Master admission — Owner reconciliation** panel. Preserve the encrypted local evidence.
2. Click **Inspect historical admission**. ADMITTED means an existing historical receipt; do not cancel or duplicate. HOLD_TICKET_CONFLICT means at least one listed ticket ID exists; do not cancel. NO_RECEIPT means the current database contains neither the request receipt nor the listed ticket IDs. This is not proof of non-admission. ADMISSION_CANCELLED identifies a permanent recorded cancellation.
3. Only after independently reviewing the exact journal, current database and restore history, and uncertain effects, select both review confirmations and confirm **Record permanent admission cancellation ONLY**. The web-only Owner command `CANCEL_MASTER_BATCH_ADMISSION` acquires the same leader lock as batch admission, rechecks original identity/key and listed tickets, then atomically inserts a denial marker in the original actor/request namespace and an audit event. Existing admission or another occupied key cannot be overwritten. Concurrent identical Owner command replay returns the original receipt; a delayed original admission or reused preview is refused.
4. On the original still-approved Desktop, use **Inspect historical admission receipt**. The signed lookup returns a distinct cancellation resolution rather than an admitted ticket receipt. Main validates exact original agent/project/request/digest/order and stores a separate encrypted closure record. No task is created, deleted, claimed or automatically retried. A missing/mismatched/uncertain result remains HOLD; inspect again or escalate, never delete evidence.

Cancellation is a permanent deny marker for the exact original actor/request key, not proof of historical non-admission after database loss/restore. Owner must independently compare original local journal, ordered IDs, preview digest, database history and uncertain effects; server checks the current durable ledger and listed ticket IDs, not the full original task manifest. A wrong cancellation declaration is not automatically corrected. No existing tickets are deleted, no replacement work authorized, and an unavailable/revoked original signer cannot automatically release its local journal. Retention and physical DPAPI/power-cut acceptance remain open.

POST /v7/owner/master-batch/inspect is an authenticated read-only observation with exact agent_id, project_id, request_id, preview_sha256 and plan_order. Owner command requires those fields plus evidence_reviewed and no_retry_confirmed true. Original signed receipt endpoint remains unchanged for historical admitted receipts; cancelled requests return resolution instead. Rebuild Central/Desktop together. G0–G7 HOLD.

## Local Git baseline preflight (Desktop)

Exact baseline `a77d3a8` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45483558734) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45483558666), including previous Owner admission reconciliation. New local baseline and exact project lookup changes are CODED / EXACT-HEAD CI PENDING.

1. Select the approved current Master and exact active project ID. Click **Inspect trusted local Git checkout (no network)**. Electron main obtains a signed exact project lookup, independent of the 100-project catalog limit; choose the already-trusted local Git repository root in the native folder picker.
2. Inspect the displayed configured repository, base tracking ref, commit SHA and tree SHA. The local origin URL must match the signed project repository. No fetch, checkout, reset, worktree creation, project command, provider action or publication is performed. A missing tracking ref, non-commit, invalid tree, wrong root/origin or changed ref blocks observation. Independently check remote freshness using approved Git operations outside this tool.
3. Use the exact displayed baseline SHA for every task in this Desktop batch. Preview rechecks the signed project, Master epoch, local ref and task baseline equality; changed evidence requires reinspection. Review all task scopes, dependencies and criteria. Internal dependency edges are displayed as order-only evidence; future upstream code inclusion is explicitly unverified.
4. Native confirmation and commit recheck the same signed project, epoch, local checkout and SHA before the encrypted admission intent and POST. Existing approval, dependency, claim, QA and Git controls still apply. No checkout path is sent to Central or returned to the renderer. On uncertain admission follow the existing encrypted journal / Owner reconciliation flow, not a retry.

Local verification observes the configured repository origin, local remote-tracking ref, commit and tree only. It is not live GitHub freshness, an independent remote attestation, source-level semantic analysis, or proof that upstream changes are included. Desktop batches now require every task to use the same inspected tracking-ref SHA; if a dependent task needs not-yet-merged code, plan it separately after upstream merge and review. Central and CLI planning contracts remain unchanged except for the additional signed project lookup; no baseline evidence is persisted in Central or the admission journal beyond the task's existing baseline SHA.

Unconfirmed drafts remain in memory. Rebuild Central/Desktop together. G0–G7 HOLD.

## Encrypted unconfirmed drafts and local source dependency hints

Exact baseline `6c996cb` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45485717874) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45485717690), including the Desktop Git baseline preflight. New encrypted unconfirmed draft and bounded source-hint changes are CODED / EXACT-HEAD CI PENDING.

1. Enter exact project/request identifiers, add tasks, and leave unfinished task fields as needed. Click **Save unconfirmed local draft**. Desktop main saves the added tasks and unfinished editor fields only; no preview/digest authority or checkout path is stored. On a revision conflict, load the existing snapshot before replacing it. No silent overwrite of an unknown revision.
2. After restart, select the same approved local agent and Central, then **Load saved unconfirmed draft**. Confirm replacement of current unsaved fields. Reinspect the trusted local Git baseline and obtain a fresh Central preview before admission. Do not reuse an already admitted/cancelled request key. A pending confirmed admission takes priority: use the separate pending admission recovery procedure first.
3. After the current draft uses the same inspected local tracking-ref SHA, click **Inspect local relative-import hints (no AI or network Git)**. Review cross-task import and shared-import path hints. Decide whether scopes, shared contracts, dependencies or downstream planning should change. The system does not change the draft or authorize work. Reinspect when the draft/baseline changes.

Explicit save only; no autosave. The latest saved unconfirmed snapshot per node/Central/agent is encrypted, CAS-revisioned, and bounded to 60,000 UTF-8 JSON bytes and 65,536 encrypted bytes. A pending admission journal blocks draft save/restore. Restoring an unconfirmed snapshot never restores baseline observation, reviewed preview, Owner consent, or admission/execution authority. An interrupted/corrupt draft write remains a local Owner-review hold. Saved task content may contain sensitive material; do not enter credentials or provider secrets. Physical Windows DPAPI/power-cut and retention/recovery of corrupt snapshots remain open.

Source hints are lexical, not an AST or complete dependency graph: inspect immutable Git tree/blob objects for scoped JS/TS-family regular files, at most 12 files, 16 KiB per blob, 1 MiB tree listing and 40 hints. Relative static/literal imports only; comments/strings may cause false positives, package aliases, generated code, other languages, dynamic paths and unscanned files may cause false negatives. Only paths, task IDs, counts and commit/tree IDs are returned; no source content, provider send, automatic dependency insertion, task creation or Git mutation. The report does not prove semantic independence, upstream inclusion or remote freshness; no measured provider token reduction is claimed.

This supersedes earlier in-memory-only statements for explicitly saved unconfirmed drafts. Unsaved edits remain in memory. No Central schema change or release. G0–G7 HOLD.

## Declared dependency review and compact planning context

Exact baseline `babd15b` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45489449293) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45489449341). Encrypted unconfirmed draft storage and lexical source hints are source-CI verified. New advisory graph, fair sampling and compact context changes are CODED / EXACT-HEAD CI PENDING.

After inspecting the local baseline and adding 2–10 complete tasks, click **Inspect local relative-import hints**. Review per-task scanned/scoped counts (the 12-file global cap is unchanged), potential source relationships, declared dependency waves, connected review groups, unordered case-insensitive path overlaps and hierarchical shared-contract overlaps. Resolve conflicts by independently changing declarations or deferring downstream tasks. External dependencies must be checked in Central; cycles and case aliases are rejected. Empty hints never prove independence.

Click **Prepare compact planning context (local preview only)** to produce a bounded exact JSON handoff. Each task inherits the top-level baseline_sha. Copy manually only after reviewing for sensitive data and verifying provider permission; no automatic upload. If the byte budget is exceeded, split and independently review the draft. Explicit local compact planning preview hoists one shared baseline SHA and retains all exact task strings, order, scope, risk, contracts, dependencies and criteria. It reports exact UTF-8 bytes, difference versus expanded compact JSON and SHA-256; cap 16,384 bytes, fail closed rather than truncate. No token count or actual provider savings verified, no secret scan, no automatic transmission. Independent secret review is required before any manual sharing. Draft/review changes invalidate the displayed preview. Existing signed Central admission, approval, dependency and worker reservations remain authoritative.

Declared dependency waves are a topological view of internal declared edges only, not dispatch waves. External dependencies remain unverified, unordered path/contract conflicts require review, and connected review groups are not a safe parallel execution guarantee. Source hints remain bounded lexical evidence, not AST or semantic proof; round-robin sampling improves task coverage but does not guarantee complete coverage. No task decomposition, automatic edge insertion, claim, Git mutation or provider action is authorized. G0–G7 HOLD.

## Planning context versus observed provider usage

Exact baseline `8e897c8` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45492514727) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45492514610). Advisory planning graph, fair source sampling and compact context are source-CI verified. New Owner-attested provider usage history is CODED / EXACT-HEAD CI PENDING.

Compact planning context bytes are not token counts. For tracked closed worker provider attempts, use the separate [Owner usage observation workflow](PROVIDER_WORKSPACE_DECLARATIONS_V7.md#independently-observed-per-attempt-usage-owner-web). No provider token estimate is inferred from context size. Untracked or unavailable readings remain unknown. G0–G7 HOLD.


## 25 November 2026 — developer AST hint inspection

Starting exact HEAD `d1daa265` independently passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45495746438) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45495746128). The Owner-attested usage ledger is source-CI verified on that HEAD.

- `4e08d02`, `261e10b`: developer-only TypeScript AST parser, conservative relative module resolution, immutable Git object inspection, strict bounded inputs, path and encoding checks, explicit missing/ambiguous/unsupported statuses. No provider transmission, source-content export, worktree mutation, task dispatch or remote freshness proof.
- `27426f2`: 161 regression scenarios (syntax forms, comment/string decoys, unsupported references, path/extension ambiguity, bounds and real local Git snapshot). These are test cases, not 161 completed implementation tasks.
- `537f10c`: integrated regression suite into `npm run test:v7`; added `npm run ops:master-ast-hints`.

**CODED / EXACT-HEAD CI PENDING** until an independently observed successful run on the final source. Developer-only: relies on locked TypeScript dev dependency, not installed Electron runtime; existing Desktop lexical hints are unchanged. This is syntactic evidence, not type-checker resolution, scope binding, contract inference or semantic independence. V7-GAP-05/07/08 remain PARTIAL/OPEN; autonomous task decomposition, integrated Desktop AST, upstream proof, combined QA remain open. No production gate promoted. See [AST operator instructions](MASTER_AST_HINTS_V7.md). G0–G7 HOLD.


## 25 November 2026 — bulk advisory backlog review and exact group extraction

Previous exact HEAD `574f2f4` independently verified [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45498263195) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45498263106) SUCCESS, including developer AST inspection. New bulk review changes are CODED / EXACT-HEAD CI PENDING.

| Workstream | Source commits | Status |
|---|---|---|
| Global declared DAG, 2–100 tasks, shared baseline, deterministic review groups, cross-group dependencies and full conflict pairs | f446be1, 5a3be59 | CODED / CI PENDING |
| Strict bounded offline JSON command and CI integration | e65c5d0, 5af6c05 | CODED / CI PENDING |
| Exact digest-bound group selection and local export, preserving fields and related conflicts | c2d9394, 0718f05 | CODED / CI PENDING |
| 86 regression scenarios including 50/100 tasks, 4950 conflicts, stale digest and CLI subprocesses | 13c0a56, 056d5ec | CODED / CI PENDING |

Advisory only: existing Desktop/Central admission cap of 2–10 tasks remains unchanged. Same-wave groups are bounded to 10 and 65536 serialized manifest bytes; protected risk and directly declared external dependencies isolated, unresolved conflicts remain visible, singletons are not multi-task admission batches. No remote freshness, verified worker capacity, semantic independence, source inspection, provider send, automatic task creation, admission or execution. Default report excludes task descriptions and criteria; explicit group extraction emits sensitive exact declared content and requires separate secret review. Digest detects changed declarations, not a signed authorization. Fresh Central preview and separate upstream baseline review remain mandatory. Test cases are not completed feature tasks; the 50–100 development-task completion target is not achieved in this slice.

V7-GAP-05/07/08 remain PARTIAL/OPEN: actual automatic decomposition, Desktop AST integration, semantic/contract inference, upstream proof and combined QA; V7-GAP-06/09/11 remain open for provider permissions, recovery, retention and measured token/quota accounting. Hostinger staging, signing, branch protection and physical PC acceptance remain independent release gates. G0–G7 HOLD.
Operator guide: [Bulk Master backlog review](MASTER_BULK_REVIEW_V7.md).


## 25 November 2026 — Desktop bulk backlog review and local draft import

Previous exact HEAD `370672751cc3ae57623fab3bf8345bd28f397c27` independently passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45500418291) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45500418320), including the offline 100-task bulk planner. The following new Desktop integration is CODED / EXACT-HEAD CI PENDING.

| Workstream | Source commits | Evidence status |
|---|---|---|
| Bounded native file read, exact UTF-8 manifest, local baseline equality, raw file and canonical manifest digests, import eligibility blockers | ad5eec9 | CODED / CI PENDING |
| Signed project/epoch recheck, native file picker, fixed main-process IPC and one-shot selection, competing action fence | afb65aa, 22f9557 | CODED / CI PENDING |
| Preload allowlist and ASAR package closure inclusion | 41b1b8d, ca41c4e | CODED / CI PENDING |
| Local review report, explicit group selection and replacement consent, request/preview reset, selection/availability fences, blocker detail | f9adbc9, 984dbb0, fdb6359, a3ebffe, b51652a | CODED / CI PENDING |
| 79 named regression scenarios (including POSIX symlink case and renderer DOM-model tests), CI registration | 2dafdfb, 89c6aa5, 11aee17 | CODED / CI PENDING |

Desktop now accepts a native-selected trusted local JSON file of 2–100 declared tasks (512 KiB raw cap), bound to a current signed Master/project/epoch and local Git tracking-ref observation. Only an eligible 2–10-task group can be loaded into the local unconfirmed draft, after explicit confirmation and exact reread of both digests. Protected/isolated, unresolved conflict, external or upstream-dependent and singleton groups require separate review. A fresh request ID, Central preview, independent review and existing admission approval remain necessary. No automatic task generation, admission, dispatch, execution, provider request or Git mutation. No new schema, dependency, remote freshness proof, semantic independence, capacity proof or durable bulk backlog storage. Existing 2–10 Central admission cap unchanged. The selected file is operator-owned sensitive input; no secret scan or physical locality guarantee. UI and packaged Windows real-environment acceptance remain open. Test case count is not a completed feature-task count; the 50–100 development-task target was not achieved in this slice.

V7-GAP-05/07/08 remain PARTIAL/OPEN for actual task decomposition, AST integration in Desktop, semantic/type/contract inference, independent remote baseline and combined QA. V7-GAP-06/09/11 remain open for provider permissions, recovery, retention and measured token/quota accounting. Hostinger staging, branch protection, owner signing and physical 8–10-PC acceptance remain separate gates. G0–G7 HOLD.

Operator guide: [Desktop and CLI bulk backlog review](MASTER_BULK_REVIEW_V7.md).


## 25 November 2026 — Desktop bounded AST source inspection and dependency-order review

Prior Desktop bulk integration HEAD `4024ed872bbc19095354edae242b97359ae9a02a`: [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45579140265) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45579140289) were observed CANCELLED after the branch advanced. Do not infer a pass or failure. Last verified successful baseline remains `370672751cc3ae57623fab3bf8345bd28f397c27` (both workflows). New exact-head CI must cover the accumulated changes.

| Workstream | Evidence commits | Status |
|---|---|---|
| Shared bounded AST parser, unchanged developer CLI interface, immutable Desktop scoped blob inspection and explicit unknown counts | 2feb45f, d2e0899, 97dbfc6 | CODED / CI PENDING |
| Locked TypeScript runtime and upstream license/notice staging, fixed package resources, closed build inventory, package verification and protected signing preflight | a2b85d1, e3cee8e, b56e1b1, e116ce0, cda264b, 65f5b96 | CODED / CI PENDING |
| Signed-project/epoch-gated existing IPC, fixed installed parser, no silent lexical fallback, updated Desktop controls | 0cb6a19, 7b9338e, 8d3a0f6, 318a64e, fef9489 | CODED / CI PENDING |
| Advisory comparison of syntactic cross-task references with declared dependency DAG, direct/transitive/reverse/missing order and shared dependency review | 3cffc9d, 318a64e | CODED / CI PENDING |
| 49 new Desktop AST regression scenarios and three packaged-resource regressions, CI registration | bf71f40, 9d9ebae, 618a8f0 | CODED / CI PENDING |

The existing 2–10-task Desktop draft is inspected using the same bounded syntax parser as the developer CLI. Scope-based round-robin samples at most 12 files, 16 KiB per blob, 1 MiB tree listing, 128 reference occurrences per file, 40 output hints. Syntax errors and reference overflow discard partial per-file evidence; unknown resolution remains explicit. The application returns hints and review questions, not source text or unresolved import strings. No declared edges changed, no automatic task creation/admission/dispatch, no provider request, no remote Git operation, no semantic/type resolution or verified upstream freshness. The existing lexical helper is retained only for source callers and legacy tests, marked LEXICAL_LEGACY; packaged UI requires AST_SYNTAX. Existing locked TypeScript 5.9.3 resource is shipped with license/notice and build/packaging digests; full parser increases package size. Package-byte verification is not runtime tamper resistance or physical installation acceptance. No new npm dependency, schema or release gate promotion. The 52 new tests are not 52 completed development tasks; the requested 50–100 feature-task target is not achieved in this slice.

V7-GAP-05/07/08 remain PARTIAL/OPEN for actual automatic task decomposition, full semantic/type/contract discovery, remote baseline proof, worker availability, and combined integration QA. V7-GAP-06/09/11 remain open for provider permissions, durable recovery/retention and measured token/quota accounting. Hostinger staging, owner signing, branch protection and physical 8–10-PC acceptance remain independent gates. G0–G7 HOLD.

Operator guide: [Bounded AST source inspection](MASTER_AST_HINTS_V7.md).


## 25 November 2026 — project worker capacity observation

Prior b0a4466 application CI failed Windows descriptor identity fixture; Linux build/desktop, MySQL backup/restore and Python/Docker jobs passed; dependency CI passed. 3df96bc corrects the synthetic inode fixture, not the production guard. 87547d2/e479a63 implement current Master signed project capacity snapshot. 4aef19d/5c5adc6/61af4a3/c2be159/b68f09a/f04ed14 implement fixed signing, strict response validation, bounded read, MAIN IPC, preload and package inclusion. 1829d09/b6943e6 register the capacity regression suite. CODED / CI PENDING. Visible UI and new real MySQL route acceptance remain pending due connector write failures. The snapshot covers project access, node and agent state/heartbeat, maintenance, live leases, active tasks, unreconciled Git and reserved leadership roles. Counts are bounded observations, not hardware/provider slots or claim authority. No automatic assignment/dispatch, schema change, release approval or deployment. G0–G7 HOLD. Tests not counted as completed features; 50–100 development-task target not achieved.


## 1 December 2026 — worker capacity UI, signed MySQL acceptance coverage and advisory matching

Previous exact HEAD `6fd525e8b3ee78e62127bbdbb05baa4ba03bf952` independently passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45650810835) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45650810815), including Windows regression correction, Desktop packaging and capacity backend/unit suite.

| Workstream | Evidence | Status |
|---|---|---|
| Visible Desktop project capacity review, exact report and candidate/node counts | 5d774d1, 56c47ab | CODED / CI PENDING |
| Signed capacity endpoint disposable MySQL tests (empty/granted report, stale/foreign Master, project alias/missing, extra authority input, no task/lease/event changes) | 03951f2, 2c10a6d | CODED / CI PENDING |
| Advisory matching over fresh Central preview and capacity, validated draft/baseline/epoch; one suggestion per observed node; defer protected/dependent/conflicted/truncated work | 9df7383, f2fc220 | CODED / CI PENDING |
| Fixed IPC/preload and Desktop matching controls, no admission consent or stored preview authority | e2b45d1, e837080, 2e8ea20 | CODED / CI PENDING |
| Expiry, Master/epoch/phase/heartbeat and stale response invalidation | e41d453, d6f4311 | CODED / CI PENDING |
| 57 additional named pure and DOM-model regression cases plus expanded MySQL acceptance assertions | ab885b1, df62413, 03951f2, 2c10a6d | CODED / CI PENDING |

Capacity and matching reports are advisory, not verified available worker slots. Matching excludes nodes with observed reserved role members but cannot prove complete leadership-node isolation. Snapshot cap 100 project-linked agents; truncated snapshot yields no suggestions. Existing 2–10-task admission limit and 60-second heartbeat interval unchanged. No automatic assignment, admission, dispatch, lease, provider action, Git write, schema change or new npm dependency. Full semantic analysis, remote baseline proof, actual intelligent decomposition, measured hardware/provider capacity, safe authorized scheduling, combined QA, durable recovery and physical/staging acceptance remain open. 50–100 completed feature-task target not achieved; tests not features. G0–G7 HOLD.

Operator guide: [Master worker capacity and matching review](MASTER_WORKER_CAPACITY_V7.md).


## 1 December 2026 — deterministic requirements compiler and Desktop native import

Prior exact HEAD `1c1db1d0b701b3aa3c517094440e3563746c252b` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46520151463) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46520151432), including Windows unsigned installer smoke, capacity UI/matching, signed MySQL capacity-route acceptance and prior regression suites.

| Workstream | Evidence | Status |
|---|---|---|
| Structured requirements compiler: 2–100 explicit work units, stable ticket and branch IDs, exact acceptance links, requirement-to-unit prerequisite expansion, existing graph and review grouping | d953789, 6e60447 | CODED / CI PENDING |
| Developer CLI: bounded local stdin, metadata review and exact digest-gated manifest emission | 6eb89e3, 4ec92dd, f20a685 | CODED / CI PENDING |
| Shared strict JSON decoder; decoded duplicate-key and excessive-nesting rejection for requirements and existing bulk readers | 3b05f1f, f20a685, ff6ffe0, c48e8c0 | CODED / CI PENDING |
| Desktop native requirements-file review and exact file/manifest/trace digest-bound local group import; explicit consent and existing baseline/project/epoch barriers | c48e8c0, 196831f, 52cfacb, f11dde7, 7b838a5 | CODED / CI PENDING |
| 85 additional named compiler/CLI/native/renderer regression scenarios, including 50/100-unit backlogs, malformed inputs, coverage, cycles, stale digest and no admission | 48ebaf9, 6b2a526, 4ec92dd | CODED / CI PENDING |
| Illustrative requirements template and operator guide | 7713ab7, c3f1cdf | CODED / CI PENDING |

One human-authored work unit becomes one draft task; every declared criterion must be linked, but quality and semantic completeness are NOT verified. Stable namespace-derived IDs are not permission to reuse admitted tickets. Explicit requirement prerequisites expand to all prerequisite units and refuse over 30 dependencies; no truncation or invented ordering. Both input and emitted manifest are bounded; existing 2–10-task and 64 KiB admission limits unchanged. Downstream, isolated, conflicted and other blocked groups require separate review. Raw file change blocks selection. No task creation/admission, Git write, provider request, new npm dependency, schema change or release approval. No secret scan or remote freshness claim.

Autonomous decomposition of unstructured requirements, full semantic/contract discovery, remote Git baseline proof, authorized scheduling, combined integration QA, measured provider/hardware capacity, persistent encrypted backlog and durable recovery remain open. Hostinger staging, production signing and physical 8–10 PC acceptance remain external release prerequisites. 85 new tests are not 85 completed development features; previous 50–100 development-task target not achieved. G0–G7 HOLD.

Operator guide: [Master requirements-to-task compiler](MASTER_REQUIREMENTS_COMPILER_V7.md).


## 1 December 2026 — bounded source contract hints and independent remote baseline observation

Prior exact HEAD `e52f4720b9717f1c56c27b9bdfe940c308426b96` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46521752758) and [dependency integrity CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46521751817), including the structured requirements compiler, native Desktop import and Windows unsigned installer smoke.

| Workstream | Evidence | Status |
|---|---|---|
| Bounded AST contract hints: API paths, simple SQL tables, event names, type declarations/references; cross-task fingerprint, roles and source paths; unknowns/truncation | 92201f7, f2241f0, eec0c79 | CODED / CI PENDING |
| Packaged immutable source inspection and Desktop contract review presentation | 8e2565a, 04a756e, 02e5a59 | CODED / CI PENDING |
| Independent exact GitHub ref/commit/tree/ref read; Central current-Master signed endpoint, project/version and epoch rechecks outside network transaction | 5417f1b, 38f2b7d | CODED / CI PENDING |
| Separate Owner read-only credential configuration; fixed OS-vault signing and bounded Desktop client | 8edc8a0, 26724cf, d719169 | CODED / CI PENDING |
| Native baseline recheck before/after remote observation, IPC/preload/package, explicit UI read with stale-result/epoch/expiry barriers | 77cc271, 7be755c, 503d5cb, 641d881, a2f1c5d | CODED / CI PENDING |
| New contract, remote baseline, signed no-credential disposable MySQL, immutable Git and renderer regression coverage | 5ce6de8, 5fa7b1c, b838677, 17dd2f6, 8eb4c8f, 263af7c | CODED / CI PENDING |

Contract fingerprints are syntax-only review questions, not anonymization, exact semantic identities or generated contract keys. No declared edges changed. Full type/symbol/runtime binding remains unverified. Independent remote baseline is an explicit point-in-time check; not continuous freshness, upstream-change proof or a new admission gate. Central requires separate Owner-provisioned SUTRADHAR_GITHUB_BASELINE_READ_TOKEN; no fallback to publish/PR tokens. No live target request, production credentials, task admission, automatic scheduling, provider call, Git mutation, schema migration, new npm dependency or deployment performed. New tests not yet run at exact HEAD, and test counts do not count as completed development tasks. G0–G7 HOLD.

Remaining priorities: deeper project-aware semantic/contract discovery, autonomous requirement decomposition, safe authorized task scheduling, combined integration QA, durable recovery, provider token/quota measurement, encrypted persistent backlog, Hostinger staging and production signing, physical multi-PC acceptance. Live remote-baseline acceptance depends on Owner configuration.

Operator guide: [Contract hints and remote baseline](MASTER_CONTRACT_REMOTE_BASELINE_V7.md).


## 1 December 2026 — admitted-ticket scheduling and recovery review

Prior exact HEAD `2859809017737d0a873404aeda2984df6ed39868` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46524163710) and [dependency integrity CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46524163500), including bounded source contract hints and independent remote-baseline fixtures. Live target observation still needs the separate Owner read credential.

| Workstream | Evidence | Status |
|---|---|---|
| Admitted-ticket dependency, lease, provider, Git, candidate and QA blockers; conservative recovery classification | ed70cdc | CODED / CI PENDING |
| Signed current-Master Central scheduling snapshot, bounded durable ledger reads, whole leadership-node and cross-project active sibling evidence, repository reservations | 39965fa | CODED / CI PENDING |
| Deterministic nonoverlapping candidate review wave, one suggestion per observed eligible PC, no suggestions when truncated | ed70cdc, 39965fa | CODED / CI PENDING |
| Narrow vault operation, exact bounded signed Desktop response, IPC/preload/packaging | 2ce17a0, fa90719, 754a980, 53b6d60, 0f04a6c | CODED / CI PENDING |
| Desktop schedule/recovery view, explicit refresh, selection/epoch/expiry invalidation | 5fb0876, 875be31 | CODED / CI PENDING |
| Policy/strict response/renderer/disposable MySQL tests: up to 100 tasks, overlapping scopes/contracts, recovery, read-only ledger evidence | 515ee49, ba26c01, afafc09, 9680fdb | CODED / CI PENDING |

Advisory snapshot only: no durable assignment, claim, lease, task admission, mutation, provider execution, QA execution, automatic recovery, Git write, migration or new dependency. Existing signed worker claim and Owner reconciliation remain separate. No claimability or remote/semantic/provider/hardware capacity proof. Upstream-baseline review required even for DONE dependencies. Existing current Master READY requirement means the new report is unavailable in RECOVERING/paused phases; existing recovery manifest and Owner controls remain necessary. Whole-node checks use registered durable evidence only; unknown activity is not excluded. Limits: 100 unfinished tickets, 100 project-linked agents, 3000 reservations, 301 unique declaration IDs; output >60000 bytes refused. Truncated reports cannot suggest candidates. No physical/staging/production release acceptance. G0–G7 HOLD.

Remaining: durable authorized assignment protocol and claim-time revalidation, combined independent QA and integration baseline proof, takeover recovery, encrypted backlog persistence, full semantic resolution, autonomous decomposition, provider quota/hardware measurements, staging and signed installer, physical 8–10 PC acceptance. The earlier 50–100 completed development-feature target has not been reached; tests are not feature count.

Operator guide: [Admitted scheduling and recovery review](MASTER_ADMITTED_SCHEDULE_V7.md).


## 1 December 2026 — durable Owner-authorized worker assignment

Prior exact HEAD `3c4bb3977d0f56b27b1397f05d61046a7e8a66ec` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46527355420) and [dependency integrity CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46527355382), including admitted-task scheduling and recovery classification.

| Workstream | Evidence | Status |
|---|---|---|
| Exact assignment record, Central five-minute TTL, stale and terminal transition policy | a3646b6 | CODED / CI PENDING |
| Owner-only durable authorize/cancel/read, fresh targeted scheduling verification, exact signed worker claim and atomic consumption | 84e7fc3, 20c8ed4, 4ba478d | CODED / CI PENDING |
| Assignment ledger validation, available-task filtering and existing-hold scheduling blocker | a054f96, 3bb0d9a, c942aed | CODED / CI PENDING |
| Owner dashboard explicit evidence review, exact confirmation, receipt/readback and session/lost-response handling | 4f626f3, be59cb3 | CODED / CI PENDING |
| Disposable MySQL assignment/claim/cancel/replay, policy, dashboard VM and schedule regression coverage | f91854e, c62daca, 87364fa, a4b59b1, faeacba | CODED / CI PENDING |

The assignment is a ticket-scoped Owner permission to perform one ordinary signed claim; not a lease, exclusive capacity reservation, automatic dispatch or execution permission. An expired/stale AUTHORIZED record blocks ordinary claims until exact Owner cancellation. Consumed grant is terminal and cannot revoke an existing lease. No global assignment-required mode; unassigned ordinary claims remain supported. Targeted fresh verification excludes all declared dependencies (even DONE pending baseline proof), unknown contract declarations, maintenance/leadership/busy PC and ledger conflicts. No automatic retries or reassignment. Capacity reservations, atomic multi-ticket wave assignment and full integration/remote proof remain open. No production assignment, live credential use, provider/QA execution, database migration, new dependency, Git mutation of target projects, staging or signing. G0–G7 HOLD. New CI not verified; regression cases are not completed feature counts, and the 50–100-feature target remains unfulfilled.

Next priorities: combined independent integration QA and integrated baseline proof, encrypted durable backlog, takeover recovery and bounded assignment/claim evidence, full semantic resolution, provider/hardware measurement, staging, signed installer and physical 8–10 PC acceptance.

Operator guide: [Owner-authorized worker assignment](MASTER_OWNER_ASSIGNMENT_V7.md).


## 1 December 2026 — Desktop critical dependency repair and integration QA preparation

Previous exact HEAD `b333eee632f0daa271970f2b0959066a2d3bea30` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46613227894) including actual MySQL and unsigned Windows smoke. [Dependency audit](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46613227854) failed on new critical cross-spawn Windows advisory GHSA-ghv9-86vm-4v8m, with six moderate minimatch-chain findings. Root audits and both lock integrity jobs passed. Isolated [lock repair rehearsal](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46613966517) resolved only Desktop cross-spawn 7.0.6 → 7.1.2 with npm integrity metadata; commit e236725d applied that exact delta. [Second rehearsal](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46614097071) passed unchanged high audit threshold with zero further lock delta. Normalized reviewed Desktop lock SHA-256: 63d2f5e571036c8d8d997063dceed974215ccf6f6f9149ebdaccc17c10969c27. Six moderate minimatch/Electron builder chain findings remain; no force downgrade or audit relaxation.

| Workstream | Evidence | Status |
|---|---|---|
| Compatible lock-only security repair and read-only CI rehearsal | 1bec444, e236725, b10b0ae, b006cf0, f3f638f | HIGH-THRESHOLD REHEARSAL PASSED; EXACT-HEAD CI PENDING |
| Exact historical dependency QA/Git/merge evidence, bounded GitHub ref/commit/ancestry/ref read | 903d24e, a7698e5 | CODED / CI PENDING |
| Owner upstream ancestry view, stale session/selection checks | 0ec7b45, 690063e | CODED / CI PENDING |
| Combined QA preparation for 2–10 individually reviewed candidates; exact QA receipt and approved evidence, common baseline, declared conflicts, contributing developer PCs excluded, deterministic manifest digest | 9d2aa4e, 1ec6550 | CODED / CI PENDING |
| Owner combined QA preparation view without execution/publish/merge controls | 53edc98, 57dc8c2 | CODED / CI PENDING |
| Pure policy, mocked GitHub, Owner UI and disposable MySQL read-only/HOLD regression tests | b4537b3, 422da14, b1ab0f2, d0905e1, 2dc66d7, 6a794e6, 483f896, 3b5f8d7 | CODED / CI PENDING |

Upstream ancestry is point-in-time, not proof of unchanged upstream content, full transitive dependency closure, local Git or integration compatibility. Requires separate Owner read credential for live observation; no live credentials used. Combined QA preparation is read-only and does not construct or test the actual combined tree, select/authorize a new QA device, record a combined receipt, prove remote freshness or authorize any merge. Existing individual admission, QA, assignment and publication gates unchanged. No actual provider or QA execution, target Git write, deployment, signing, new database migration or new dependency added. One existing Desktop build-time dependency version changed. G0–G7 HOLD. Regression cases are not completed feature counts; 50–100 completed feature target remains unmet.

Remaining priorities: actual immutable combined tree and offline integration QA, integrated upstream content proof, atomic multi-ticket assignment and exclusive capacity reservations, durable encrypted backlog, Master takeover and failed-task recovery, full semantic analysis, measured provider/hardware capacity, compatible moderate dependency remediation, staging, signed installer and physical 8–10 PC acceptance.

Operator guide: [Upstream and combined QA preparation](MASTER_INTEGRATION_QA_PREPARATION_V7.md).


## 1 December 2026 — isolated combined Git tree and deterministic archive

Previous exact HEAD `c8e287a46e22af80c23d08f3b180d0fd1e35826e` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46615871210) and [dependency integrity CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46615871271). Critical cross-spawn remediation is full-CI verified; six moderate minimatch-chain findings remain open.

| Workstream | Evidence | Status |
|---|---|---|
| Exact original individual QA bundle/archive/image digests bound to combined preparation | c6beec0, 370cc10, 73c81fb, 00a6305, adf3844 | CODED / CI PENDING |
| Local isolated bare Git tree construction, original bundle/manifest/scope binding, bounded linear history and raw blob/mode union | 668452f, 370cc10 | CODED / CI PENDING |
| Explicit operator source CLI, deterministic local tree evidence and proof digest | 78cfaaf, 4442553 | CODED / CI PENDING |
| Optional exact raw Git blob USTAR archive, digest, path/mode restrictions and exclusive publication | d9fc767, bdd64c3, b8ef2eb, ce6d705, 1f28ebc | CODED / CI PENDING |
| Real Git 2/3/10 candidate fixture tests and archive regression, Central/Owner UI digest binding | c9b32d7, 4442553, 17d59d2, adf3844, 00a6305 | CODED / CI PENDING |

Local disposable Git 2.47.3 plumbing check passed bundle unbundle, fsck, index update and expected tree identity; this is not the complete repository test suite. New exact HEAD CI pending. The operator must regenerate earlier manifests with the new QA fields and retain exact original tested candidate bundles/sidecars. The offline CLI uses independently reviewed digest and exact baseline HEAD-only full bundle. Local tree SHA verifies a bounded regular-file union, not Central/remote freshness or semantic compatibility. Strict ASCII/Windows-safe paths refuse spaces, non-ASCII and symlinks, potentially including existing repositories. Optional private archive contains source, not secret-scanned content; no overwrite or automatic export. No live checkout/target ref mutation or merge commit; explicit archive destination must be outside source checkout. Compressed history unpacking is not an OS resource sandbox; crash cleanup remains open. Source CLI only, not native installer wizard. No actual combined sandbox execution, combined QA signature/receipt, execution grant, remote proof, automatic assignment, publication, migration, new dependency, deployment or signing. G0–G7 HOLD. Regression tests are not completed features; 50–100 completed feature target remains unmet.

Remaining: signed current-Central combined QA grant and independent device verification, durable one-shot combined sandbox execution and signed evidence/Owner receipt, upstream content verification, atomic assignment and exclusive PC reservations, encrypted backlog, Master takeover and safe recovery, semantic resolution, quota/hardware measurement, moderate dependency remediation, Hostinger staging, signed installer, physical 8–10 PC acceptance.

Operator guide: [Isolated combined Git tree and archive](MASTER_COMBINED_TREE_V7.md).


## 1 December 2026 — combined QA authorization intent and signed one-time start reservation

Previous exact HEAD `f43a822f85d5fda9037072beadaf7f04c69b21ef` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46622653142) and [dependency integrity CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46622653585), including the isolated combined tree and deterministic archive. Six moderate dependency-chain findings remain open.

| Workstream | Evidence | Status |
|---|---|---|
| Exact local tree/archive proof validation, fresh manifest binding, five-minute grant policy and one-shot state machine | 8968fdf | CODED / CI PENDING |
| Durable cluster-wide grant ledger, exact Owner authorize/cancel/close, independent QA device and whole-PC evidence, signed check and single start reservation | 3191541 | CODED / CI PENDING |
| Owner dashboard confirmation, receipt/readback, lost-response hold, reconciled close and explicit JSON export | 7ce4df6, 6bf5b43, 8d687ef, 183bc5f | CODED / CI PENDING |
| Packaged Windows native grant file selection, exact bounded signed read-only check, local enrollment/maintenance/journal guards, no start signer | 08e0ee9, 21fb6c4, 5543728, a712e7b, c7e68d8, efe01dc, 613f848, 3d4d2d1 | CODED / CI PENDING |
| Pure policy/device, disposable MySQL synthetic candidate ledger, concurrent reserve, Desktop/Owner UI and narrow vault signing regression tests | 65fd4e8, 3da0b04, 439307f, 39c9966, 11e8cc2 | CODED / CI PENDING |

One active intent cluster-wide; expired AUTHORIZED remains held until explicit cancellation, START_RESERVED cannot be replayed/cancelled and requires Owner reconciliation/closure. Common image digest must match every candidate's individual approved image. Current project QA grant, approved node/agent, boot/key, fresh heartbeat, idle whole-PC durable evidence, no leadership/contributing developer PC and current READY Master required. Signed reserve-start records intent only; no manual/automatic execution authority, packaged vault permits check only. Local proof is unsigned; Central checks metadata/digest, not actual source/archive bytes. No exclusive PC lock, global task/maintenance/Git fence, actual sandbox runner, signed combined evidence/QA receipt or merge. Existing individual QA/assignment/Git controls unchanged. No live Owner credentials, Docker execution, AI calls, schema migration, new dependency, deployment or signing. G0–G7 HOLD. Exact-head CI pending; tests and commits are not completed features. 50–100 completed development-feature target remains unmet.

Next: actual native archive verification/reconstruction, durable local one-shot execution journal, guarded start signing and pinned offline combined sandbox, signed combined result and independent Owner review/receipt, integrated upstream content proof, atomic multi-ticket assignment/exclusive PC capacity, encrypted backlog, Master takeover/recovery, provider/hardware measurement, moderate security remediation, staging, production-signed installer and physical 8–10 PC acceptance.

Operator guide: [Combined QA authorization intent and signed start reservation](MASTER_COMBINED_QA_GRANT_V7.md).
