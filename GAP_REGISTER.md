# Active Gap Register — source/real-world reconciliation 24 November 2026

This register reflects the current implementation branch, not an unsupported "all resolved" report.

| ID | Priority | Gap | Status |
|---|---|---|---|
| GAP-P0-001 | Critical | Previously public master signing key must be rotated; old leases invalidated | OWNER ACTION |
| GAP-P0-002 | Critical | HTTP real Docker execution integrated and tested; production images/provenance and deployment verification remain | PARTIAL — REAL DOCKER CI VERIFIED |
| GAP-P0-003 | Critical | Remote GitHub merge verifier pins registered PR/head; 15-minute admin proof grant handles expired worker lease. Live target GitHub merged-PR acceptance not run | PARTIAL — MOCKED API CI VERIFIED |
| GAP-P0-004 | Critical | Docker-tested rollback branch, draft PR and exact reviewed merged-tree verification; read-only rollback crash reconciliation with SQLite fencing added. Live target GitHub acceptance and HA recovery operation testing pending | PARTIAL — LOCAL GIT/DOCKER & MOCKED REST CI VERIFIED |
| GAP-P0-005 | High | Multiple worker identities and per-ticket lease enforcement across all operations | PARTIAL |
| GAP-P0-006 | High | Direct-main push disabled; guarded worker push with SQLite reservation and read-only crash reconciliation, draft PR/merge receipts integrated; live GitHub delivery and scheduled distributed queue pending | PARTIAL — RECOVERY CI VERIFIED |
| GAP-P1-001 | High | Node/Python shared-state and leader failover consistency | PARTIAL |
| GAP-P1-002 | High | Forward patch and rollback reverse-tree Docker/Git tests pass; GitHub reviewed PR and merge are mocked REST fixtures only | PARTIAL — LOCAL GIT/DOCKER VERIFIED |
| GAP-P1-003 | High | Production demo seed and fictional worker metrics remain | PENDING |
| GAP-P1-004 | High | Runtime sandbox isolation security review | PENDING |
| GAP-P1-005 | Medium | Root/Desktop npm locks and Python dependency baseline | PARTIAL — committed npm locks with CI integrity; Python audit/review and production approval pending |
| GAP-P1-006 | Medium | CI results and production HTTPS browser smoke test | VERIFY PER COMMIT |

## Additional v7 target-architecture gaps (partial alpha source; production acceptance open)

| ID | Priority | New gap / conflict to resolve | Status |
|---|---|---|---|
| V7-GAP-01 | P0 | Hostinger Business deployed stateless HTTPS React/Express + MySQL schema, migration, backup/restore | PARTIAL — Central bundle, backup/restore and v8 staging CI; real Hostinger staging/deployment/restore NOT_RUN |
| V7-GAP-02 | P0 | Persistent node identity vs separate agent identity; 60s heartbeat, 180s suspicion, secure enrollment | PARTIAL — signed API and enrollment code/CI; physical Windows DPAPI/restart NOT_RUN |
| V7-GAP-03 | P0 | Initial post-08:00 election, retention across days, two ranked backups, fenced multi-PC failover | PARTIAL — MySQL election/concurrency/fencing CI; physical 2/3/8–10-PC NOT_RUN |
| V7-GAP-04 | P0 | Master hybrid developer duty + backup worker preemption, durable takeover context | PARTIAL — durable leadership/worker recovery source, physical hybrid duty acceptance open |
| V7-GAP-05 | P0 | Master deduplicated project selection/creation, parallel-safe task DAG and explicit QA contract | PARTIAL — declared review groups/waves, fair sampling and compact context CI verified at 8e897c8; actual decomposition, AST analysis, remote/upstream proof and combined QA OPEN |
| V7-GAP-06 | P0 | Electron isolation, browser provider compatibility, permitted chat continuation and project mapping | PARTIAL — OS-vault/Electron and scoped Owner-declared unverified workspace bindings in CI; durable MySQL registry, browser/provider permission and physical acceptance OPEN |
| V7-GAP-07 | P0 | Trusted local patch/Git operator, MySQL path and semantic contract reservations, no unverified DONE | PARTIAL — local Git/scope reservations/QA guards CI; live protected GitHub acceptance OPEN |
| V7-GAP-08 | P0 | Independent QA, combined integration tree, live GitHub draft PR/merge acceptance, release evidence | PARTIAL — signed QA/source CI; real independent reviewer/device and live protected merge NOT_RUN |
| V7-GAP-09 | P0 | Centralized checkpoint/event history with idempotent crash/network recovery | PARTIAL — MySQL ledgers, grant-revocation and independent snapshot validation in CI; fresh-checkpoint submission guard coded/CI pending; hardware crash/partition proof NOT_RUN |
| V7-GAP-10 | P0 | Website and Telegram single Owner Command Service, default-deny core change authorization | PARTIAL — shared web/private Telegram STATUS/PAUSE/RESUME service and replay tests added; real Telegram delivery, wider command parity and Owner authorization OPEN |
| V7-GAP-11 | P1 | Context minimization, retry budgets, provider quota and transparent partial results | PARTIAL — compact context CI verified; immutable Owner-attested closed-attempt token readings and unknown-aware totals CODED / CI PENDING; actual provider telemetry/quota/cost, correction and retention OPEN |
| V7-GAP-12 | P0 | Retire or disable production access to duplicate SQLite/in-memory/demo/legacy election and Git paths | PARTIAL — Central-only bundle and MySQL authority; legacy source remains and production route isolation NOT ACCEPTED |

**V7 authoritative target docs:** [Blueprint](docs/SUTRADHAR_ARCHITECTURE_BLUEPRINT_V7.md), [Contracts](docs/AGENT_TASK_QA_RECOVERY_CONTRACT_V7.md), [Acceptance matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md). Legacy issues above remain open until independently verified.

Full acceptance requirements: [docs/IMPLEMENTATION_TRACKER.md](docs/IMPLEMENTATION_TRACKER.md).  
Action history: [docs/IMPLEMENTATION_LOG_2026-11-06.md](docs/IMPLEMENTATION_LOG_2026-11-06.md).  
Runtime: [docs/SANDBOX_EXECUTION.md](docs/SANDBOX_EXECUTION.md).  
Git delivery: [docs/GITHUB_MERGE_VERIFICATION.md](docs/GITHUB_MERGE_VERIFICATION.md).
Rollback: [docs/VERIFIED_ROLLBACK_PIPELINE.md](docs/VERIFIED_ROLLBACK_PIPELINE.md).
Crash recovery: [docs/IMPLEMENTATION_LOG_2026-11-11.md](docs/IMPLEMENTATION_LOG_2026-11-11.md).


## Exact-HEAD evidence rule (23 November 2026)

`PARTIAL` means source exists on the **unmerged Draft PR**, not that production
works. Mark a gap `ACCEPTED` only after an independent reviewer examines the
required real-system evidence for the exact release SHA; see
[71-case matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) and
[Owner production issue](https://github.com/r8898278453-coder/SUTRADHAR/issues/2).
Known release blockers include an unprotected `main` reported by GitHub branch
metadata, absent Hostinger staging/off-host restore, no Owner-certified Windows
signer, no witnessed real 2/3/8–10-PC behavior and no G0–G7 approval.
Even if npm CI passes, do **not** merge, publish signed packages or deploy to
live customers. The physical/credential/Owner gates cannot be closed by CI.

## 24 November 2026 — audited source-level fixes vs still open

The [targeted deep repository audit](docs/REPOSITORY_DEEP_AUDIT_2026-11-24.md)
inventories the Git tree and distinguishes source defects repaired on
unmerged Draft PR #1 from environmental/Owner prerequisites. Code-level
fixes cover four developer CLI journal race paths; malformed GitHub review
records; bounded GitHub provenance; G0 protected-branch prerequisites;
future-dated Backup candidates; installer diagnostic evidence reads; and
nested Git/npm/secret-file escapes under broad worker scopes. These are
**pending exact-current-HEAD CI plus independent acceptance**, not
self-certified production fixes.

The known `main protected:false` G0 gap, Hostinger staging, MySQL
backup→restore, trusted Windows signer, physical 2/3/8–10-PC election and
update/rollback evidence, and G7 Owner approval remain OPEN. The
historical public Master signing key rotation is still OWNER ACTION.


## 24 November — current verified source baseline

At `3465af4`, both [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45441985550) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45441985559) passed. This supersedes earlier source-CI-pending notes for that exact baseline only. New fresh-checkpoint submission changes `ee2e62f` / `8684dfe` are coded, not yet CI verified at this update. No gap is closed on the basis of source CI alone. See [consolidated implementation tracker](docs/IMPLEMENTATION_TRACKER.md) and [incremental requirements evidence](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md). G0–G7 HOLD.


## Shared-contract admission follow-up

Verified previous baseline `93993a0`: [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45449700768) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45449700737) both SUCCESS, including the fresh-checkpoint change. The new shared-contract implementation and regressions are CODED / CI PENDING at this update.

V7-GAP-05/V7-GAP-07: explicit declared contract keys, Owner review, conservative same-repository claim exclusion and Desktop context fidelity are implemented in source. This does not independently infer missing declarations or prove combined integration; target ledger lookup performance and live QA remain open. V7-GAP-09 fresh-checkpoint guard is now CI verified at 93993a0. No gap promoted to ACCEPTED; G0–G7 HOLD. See [tracker](docs/IMPLEMENTATION_TRACKER.md) and [matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md).


## Provider registry follow-up

Last fully green application + dependency baseline: `93993a0`. Previous shared-contract HEAD `01ff1ce`: [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45451459381) SUCCESS; [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45451459160) CANCELLED after subsequent branch development. Shared-contract and new registry source still require exact-head application CI.

V7-GAP-06 / V7-GAP-11: durable versioned Owner replacement of non-secret provider declarations, exact active grant checks, canonical digest, explicit clear without legacy fallback, and Desktop local provenance are CODED / CI PENDING. See [Owner registry guide](docs/PROVIDER_WORKSPACE_DECLARATIONS_V7.md). Registry uses existing MySQL events; dedicated indexed storage/performance, retention and restore evidence, non-developer editor, provider-permitted account/workspace verification, interruption and actual token/quota measurement remain OPEN. G0–G7 HOLD; no gap accepted solely on source evidence.


## Owner provider registry editor follow-up

Verified baseline `215e5ee`: [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45453116654) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45453116645) both SUCCESS. This includes the shared-contract and durable provider registry source/regressions. The new dashboard editor is CODED / CI PENDING at this update.

V7-GAP-06 / V7-GAP-11: previous explicit semantic reservation and durable registry source now CI verified at 215e5ee. The non-developer dashboard editor is coded with explicit current load, local draft, full replacement confirmation, expected version, one-shot mutation and exact readback, with stale-session and uncertain-result holds. New source awaits CI; real browser/Hostinger usability, dedicated indexed registry or measured ledger performance, retention/restore, actual provider permission, interruption recovery and token accounting remain OPEN. See [Owner guide](docs/PROVIDER_WORKSPACE_DECLARATIONS_V7.md), [tracker](docs/IMPLEMENTATION_TRACKER.md) and [matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md). No G0–G7 gate promoted.


## Provider interruption follow-up

Verified previous baseline `e935cef`: [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45455765773) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45455765743) both SUCCESS, including the Owner registry dashboard. Manual provider attempt source is CODED / CI PENDING at this update.

V7-GAP-06 / V7-GAP-09 / V7-GAP-11: non-developer registry dashboard is CI verified at e935cef. Manual attempt lifecycle, current lease/registry/checkpoint binding, unresolved submit/requeue/preview holds and Owner closure are CODED / CI PENDING. This is opt-in local evidence, not provider login/session recovery or automatic continuation. Packaged Desktop write controls, Owner review UI, real provider verification, actual context/token accounting, target storage performance and retention/restore remain OPEN. See [tracker](docs/IMPLEMENTATION_TRACKER.md) and [provider guide](docs/PROVIDER_WORKSPACE_DECLARATIONS_V7.md). G0–G7 HOLD.


## Provider recovery CI correction / Owner closure follow-up

At `82e2a8c`, [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45457188656) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45457188901) FAILED because both Linux typecheck paths reported TS18049 nullable registry/prior state in central.ts. Disposable MySQL integration, unsigned Windows installer smoke, Python/shell/state jobs, Windows lock check and advisory review passed. Explicit return guards in `4d05bde` address the reported compiler diagnostics; its workflows were cancelled by subsequent commits, not verified green. Last fully green combined baseline `e935cef`. New Owner recovery UI and regression changes are CODED / EXACT-HEAD CI PENDING.

V7-GAP-06 / V7-GAP-09 / V7-GAP-11: strict-null compiler correction and Owner eligibility/closure dashboard coded, with independent review attestations and exact current-state readback. Provider attempt MySQL fixture passed at failed HEAD 82e2a8c; combined baseline is NOT green. New tests await exact-head CI. Packaged Desktop mutation, actual permitted provider recovery, context/token proof, live browser acceptance, ledger retention/restore and performance remain OPEN. G0–G7 HOLD. See [tracker](docs/IMPLEMENTATION_TRACKER.md).



## Consolidated Desktop provider attempt and context integrity follow-up

Verified exact baseline `1193b3b`: [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45459215514) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45459215696) both SUCCESS, including the previous strict-null correction and Owner interruption review dashboard. New packaged Desktop attempt controls and task-version admission are CODED / EXACT-HEAD CI PENDING.

V7-GAP-06 / V7-GAP-09 / V7-GAP-11: packaged Desktop manual attempt controls, main-only signing boundary, reviewed digest recomputation, exact task-version BEGIN admission, separate context field and local fixture coverage are coded. Actual physical OS-vault/browser/provider operation, transmitted-byte proof, provider-permitted continuation, token accounting, ledger retention/restore/performance and independent acceptance remain OPEN. No gap promoted to LIVE_ACCEPTED. See [tracker](docs/IMPLEMENTATION_TRACKER.md) and [operator guide](docs/PROVIDER_WORKSPACE_DECLARATIONS_V7.md). G0–G7 HOLD.


Additional safeguards `5432a9a`, `2651e1e`, `7768fb2`: main retains only the reviewed preview's in-memory task/origin/digest/registry-version/binding-digest metadata; a changed registry revision or binding blocks BEGIN even when compact context bytes match. Recovery refuses a missing original worktree rather than recreating it. These safeguards and regression fixtures also await exact-head CI.


## Master planning batch and previous Desktop CI reconciliation

Previous exact HEAD `8145c64`: [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45461963696) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45461963719) were cancelled. Before cancellation the real MySQL and Python/shell/state jobs passed, while the TypeScript/unit/build job failed at Desktop security validation: obsolete static regex expected a ternary that had been replaced by the reviewed-context guard. Test correction `b4ec4ae` preserves the security assertions. Last fully green combined baseline `1193b3b`. New planner and correction are CODED / EXACT-HEAD CI PENDING.

V7-GAP-05: bounded deterministic DAG, explicit declared conflict ordering, shared single/batch validation, preview hash and all-or-nothing durable admission coded. V7-GAP-07/08: actual baseline suitability and combined independent QA remain OPEN; DONE upstream does not change immutable downstream baseline. V7-GAP-06/09/11: previous packaged Desktop provider controls not fully CI verified; correction is pending exact-head CI. Actual provider authentication, transmitted context, measured usage, physical acceptance and ledger restore still OPEN. See [tracker](docs/IMPLEMENTATION_TRACKER.md) and [Master planning guide](docs/MASTER_TASK_BATCH_PLANNING_V7.md). G0–G7 HOLD.


## Desktop Master planner and receipt recovery follow-up

Exact baseline `804726e` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45463312420) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45463312581), including previous Desktop correction and Master batch admission. New Desktop Master planner and receipt lookup are CODED / EXACT-HEAD CI PENDING.

V7-GAP-05/09: Desktop form and reviewed admission, signed original-actor historical receipt lookup and maintenance/identity fences coded. Durable local draft, physical usability and successor/Owner reconciliation if original signer unavailable remain OPEN. V7-GAP-07/08: actual Git baseline and combined QA remain OPEN. No provider/token feature added. No live acceptance promotion. G0–G7 HOLD.


## Reviewed Master admission journal and project catalog follow-up

Exact baseline `0fc7c7a` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45478325287) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45478325508), including the previous Desktop Master planner and historical receipt lookup. New project catalog and admission journal changes are CODED / EXACT-HEAD CI PENDING.

V7-GAP-05/09: current-Master signed project picker and encrypted original reviewed admission intent/receipt, one unresolved admission per PC, exact original-actor restart inspection coded. Unconfirmed drafts, Owner resolution for missing receipt/unavailable signer, journal retention and physical DPAPI/power-cut acceptance OPEN. V7-GAP-07/08: actual baseline and combined QA OPEN. V7-GAP-11: actual provider token/quota usage OPEN. No LIVE_ACCEPTED promotion. G0–G7 HOLD.


## Owner Master admission reconciliation follow-up

Exact baseline `85ae5a8` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45480705079) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45480705150), including encrypted Master admission journal and signed project catalog. New Owner reconciliation batch is CODED / EXACT-HEAD CI PENDING.

V7-GAP-05/09: exact Owner read-only observation, permanent original request-key denial and Desktop encrypted cancellation closure coded. Cancellation is a permanent deny marker for the exact original actor/request key, not proof of historical non-admission after database loss/restore. Owner must independently compare original local journal, ordered IDs, preview digest, database history and uncertain effects; server checks the current durable ledger and listed ticket IDs, not the full original task manifest. A wrong cancellation declaration is not automatically corrected. No existing tickets are deleted, no replacement work authorized, and an unavailable/revoked original signer cannot automatically release its local journal. Retention and physical DPAPI/power-cut acceptance remain open. V7-GAP-07/08: actual baseline proof and combined QA OPEN. V7-GAP-11: actual provider token/quota usage OPEN. No LIVE_ACCEPTED promotion. G0–G7 HOLD.

## Local Git baseline preflight follow-up

Exact baseline `a77d3a8` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45483558734) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45483558666), including previous Owner admission reconciliation. New local baseline and exact project lookup changes are CODED / EXACT-HEAD CI PENDING.

V7-GAP-05/07/08: exact signed project lookup, local tracking-ref/commit/tree observation and Desktop baseline rechecks coded. Local verification observes the configured repository origin, local remote-tracking ref, commit and tree only. It is not live GitHub freshness, an independent remote attestation, source-level semantic analysis, or proof that upstream changes are included. Desktop batches now require every task to use the same inspected tracking-ref SHA; if a dependent task needs not-yet-merged code, plan it separately after upstream merge and review. Central and CLI planning contracts remain unchanged except for the additional signed project lookup; no baseline evidence is persisted in Central or the admission journal beyond the task's existing baseline SHA. Physical Windows and combined QA remain open. V7-GAP-09: unavailable-signer recovery, unconfirmed drafts and retention open. V7-GAP-11: actual provider usage open. G0–G7 HOLD.

## Unconfirmed draft and source dependency hint follow-up

Exact baseline `6c996cb` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45485717874) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45485717690), including the Desktop Git baseline preflight. New encrypted unconfirmed draft and bounded source-hint changes are CODED / EXACT-HEAD CI PENDING.

V7-GAP-05/07/08: scoped immutable local source import hints coded; complete semantic/contract discovery, live baseline/upstream proof and independent combined QA open. V7-GAP-09: explicit encrypted unconfirmed draft snapshot/restore coded; autosave, interrupted/corrupt snapshot reconciliation, unavailable-signer recovery and retention open. V7-GAP-11: source contents are not returned or sent; measured provider usage and quota accounting remain open. Explicit save only; no autosave. The latest saved unconfirmed snapshot per node/Central/agent is encrypted, CAS-revisioned, and bounded to 60,000 UTF-8 JSON bytes and 65,536 encrypted bytes. A pending admission journal blocks draft save/restore. Restoring an unconfirmed snapshot never restores baseline observation, reviewed preview, Owner consent, or admission/execution authority. An interrupted/corrupt draft write remains a local Owner-review hold. Saved task content may contain sensitive material; do not enter credentials or provider secrets. Physical Windows DPAPI/power-cut and retention/recovery of corrupt snapshots remain open. Source hints are lexical, not an AST or complete dependency graph: inspect immutable Git tree/blob objects for scoped JS/TS-family regular files, at most 12 files, 16 KiB per blob, 1 MiB tree listing and 40 hints. Relative static/literal imports only; comments/strings may cause false positives, package aliases, generated code, other languages, dynamic paths and unscanned files may cause false negatives. Only paths, task IDs, counts and commit/tree IDs are returned; no source content, provider send, automatic dependency insertion, task creation or Git mutation. The report does not prove semantic independence, upstream inclusion or remote freshness; no measured provider token reduction is claimed. G0–G7 HOLD.

## Advisory planning graph and compact context follow-up

Exact baseline `babd15b` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45489449293) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45489449341). Encrypted unconfirmed draft storage and lexical source hints are source-CI verified. New advisory graph, fair sampling and compact context changes are CODED / EXACT-HEAD CI PENDING.

V7-GAP-05/07/08: declared graph review, conflict classification and fair lexical source sampling coded; actual decomposition, complete semantic analysis, remote/upstream proof and combined QA OPEN. V7-GAP-11: exact local byte accounting coded, provider token and quota measurements OPEN. Declared dependency waves are a topological view of internal declared edges only, not dispatch waves. External dependencies remain unverified, unordered path/contract conflicts require review, and connected review groups are not a safe parallel execution guarantee. Source hints remain bounded lexical evidence, not AST or semantic proof; round-robin sampling improves task coverage but does not guarantee complete coverage. No task decomposition, automatic edge insertion, claim, Git mutation or provider action is authorized. Explicit local compact planning preview hoists one shared baseline SHA and retains all exact task strings, order, scope, risk, contracts, dependencies and criteria. It reports exact UTF-8 bytes, difference versus expanded compact JSON and SHA-256; cap 16,384 bytes, fail closed rather than truncate. No token count or actual provider savings verified, no secret scan, no automatic transmission. Independent secret review is required before any manual sharing. Draft/review changes invalidate the displayed preview. Existing signed Central admission, approval, dependency and worker reservations remain authoritative. G0–G7 HOLD.

## Owner-attested provider usage follow-up

Exact baseline `8e897c8` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45492514727) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45492514610). Advisory planning graph, fair source sampling and compact context are source-CI verified. New Owner-attested provider usage history is CODED / EXACT-HEAD CI PENDING.

V7-GAP-11: exact per-attempt manually observed input/output/cached input readings, unknown-aware totals and immutable Owner receipt coded. Actual provider-verified tokens, quota and costs remain OPEN. V7-GAP-06/09: ledger correction, retention, provider permissions and physical acceptance remain OPEN. V7-GAP-05/07/08: AST/decomposition/remote baseline/upstream proof/combined QA remain OPEN. Only independently observed, exact per-attempt provider display counts are accepted. Input/output must be explicit integer readings (0–1,000,000,000 each); cached input is optional/unknown and, when known, is a subset of input, never additional. No guesses based on bytes, prompts, responses, credentials, billing, provider session IDs or estimates accepted. Record binds the original closed attempt/context/agent/provider/registry/binding/epoch; duplicate different requests cannot overwrite, while same Owner request can replay its durable receipt. A mistaken permanent reading requires a separate future Owner correction protocol, not edits. Unknown readings are not zero usage. No provider API measurement or quota enforcement, no cost claims, no execution/reassignment permission. Bounded ticket history (100 attempts/100 records/300 transitions) fails closed on invalid/overflow history; DB retention, correction, performance and restore acceptance remain open. G0–G7 HOLD.


## 25 November 2026 — developer AST hint inspection

Starting exact HEAD `d1daa265` independently passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45495746438) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45495746128). The Owner-attested usage ledger is source-CI verified on that HEAD.

- `4e08d02`, `261e10b`: developer-only TypeScript AST parser, conservative relative module resolution, immutable Git object inspection, strict bounded inputs, path and encoding checks, explicit missing/ambiguous/unsupported statuses. No provider transmission, source-content export, worktree mutation, task dispatch or remote freshness proof.
- `27426f2`: 161 regression scenarios (syntax forms, comment/string decoys, unsupported references, path/extension ambiguity, bounds and real local Git snapshot). These are test cases, not 161 completed implementation tasks.
- `537f10c`: integrated regression suite into `npm run test:v7`; added `npm run ops:master-ast-hints`.

**CODED / EXACT-HEAD CI PENDING** until an independently observed successful run on the final source. Developer-only: relies on locked TypeScript dev dependency, not installed Electron runtime; existing Desktop lexical hints are unchanged. This is syntactic evidence, not type-checker resolution, scope binding, contract inference or semantic independence. V7-GAP-05/07/08 remain PARTIAL/OPEN; autonomous task decomposition, integrated Desktop AST, upstream proof, combined QA remain open. No production gate promoted. See [AST operator instructions](docs/MASTER_AST_HINTS_V7.md). G0–G7 HOLD.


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
Operator guide: [Bulk Master backlog review](docs/MASTER_BULK_REVIEW_V7.md).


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

Operator guide: [Desktop and CLI bulk backlog review](docs/MASTER_BULK_REVIEW_V7.md).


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

Operator guide: [Bounded AST source inspection](docs/MASTER_AST_HINTS_V7.md).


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

Operator guide: [Master worker capacity and matching review](docs/MASTER_WORKER_CAPACITY_V7.md).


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

Operator guide: [Master requirements-to-task compiler](docs/MASTER_REQUIREMENTS_COMPILER_V7.md).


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

Operator guide: [Contract hints and remote baseline](docs/MASTER_CONTRACT_REMOTE_BASELINE_V7.md).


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

Operator guide: [Admitted scheduling and recovery review](docs/MASTER_ADMITTED_SCHEDULE_V7.md).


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

Operator guide: [Owner-authorized worker assignment](docs/MASTER_OWNER_ASSIGNMENT_V7.md).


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

Operator guide: [Upstream and combined QA preparation](docs/MASTER_INTEGRATION_QA_PREPARATION_V7.md).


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

Operator guide: [Isolated combined Git tree and archive](docs/MASTER_COMBINED_TREE_V7.md).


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

Operator guide: [Combined QA authorization intent and signed start reservation](docs/MASTER_COMBINED_QA_GRANT_V7.md).
