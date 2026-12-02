# SUTRADHAR — Architecture Blueprint v7.0

**Date:** 2026-11-11  
**Status:** TARGET DESIGN BASELINE / PARTIAL ALPHA SOURCE IMPLEMENTED / NOT PRODUCTION READY  
**Scope:** The owner's consolidated requirements from the architecture discussions. This document supersedes v6.0 **as a target design**, not as a claim that the existing code works accordingly. The legacy root file **Project Blue Print.txt** remains preserved for historical context.  
**Companion contracts:** [Agent, Task, QA and Recovery Contract](./AGENT_TASK_QA_RECOVERY_CONTRACT_V7.md) and [Acceptance / Traceability Matrix](./V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md).  
**Original 11 November code status:** legacy SQLite, in-memory/demo views and partial Git/LLM flows. The current v7 alpha uses MySQL as the sole authority for new Central routes and separate Central/Desktop builds; legacy code remains isolated from the intended deployment. See the current source progress below.

## 1. Non-negotiable product requirements

- Deploy the **central web dashboard, HTTPS control API, and Telegram webhook** on the owner's *existing Hostinger Business shared web hosting*, using the owner's **Hostinger MySQL**. **No VPS or new paid always-on service is a dependency.**
- Deploy Electron-based SUTRADHAR agents on **8–10 owner-controlled computers**; each computer may host multiple logically distinct agents, subject to measured capacity. The PCs perform actual AI work, local Git, and Docker; Hostinger never executes agent coding tasks.
- All nodes join one logically shared cluster, register persistent **node IDs**, and declare owner-provided **machine name and general location**. Every agent has a separate **agent ID**; a machine is not an agent.
- All eligible agents send **one 60-second heartbeat** (may be consolidated by node). Server-authoritative state distinguishes online/offline machine, agent, task, engine, and leadership health.
- **One Active Master + up to two ranked Backup Masters.** Initially, **after 08:00 Asia/Kolkata**, the first *server-accepted eligible* candidate wins; second/third eligible candidates become backups in arrival order, preferably on distinct physical nodes. Healthy existing Master remains Master over day boundaries: **no daily re-election at 08:00**.
- Failover occurs on the expiry of a server-verifiable lease, including outside the 08:00 initial bootstrap window. Never allow two accepted Masters to issue mutations; strictly fence stale epochs. If no eligible agents exist, display **NO_MASTER**, not a fabricated leader. Ranking is persisted and can fill vacancies.
- The Master plans, prioritizes projects, creates conflict-aware implementation tickets, manages review/integration, and **also acts as a Developer when no other worker is available**. Backups can work as Developers while on standby, then safely checkpoint and assume leadership if needed.
- Master and every agent write all *material, versioned* decisions and checkpoints to the central service; a successor Master recovers project, ticket, Git, test, and next-step context from MySQL. A live Electron/browser session is **not** transferable by copying database rows.
- Owner manages the same cluster from **authenticated website and Telegram controls**; both call **one command service** and consult one MySQL source of truth. Telegram is never election authority.
- AI Workers are **browser-first** via Electron-controlled authorized ChatGPT Web/Projects and Google AI Studio web workspaces, **without requiring model APIs**. Providers are not assumed to support programmatic output extraction or embedded login. Unsupported workflows fail closed to a documented, user-authorized assisted path; never bypass provider login, account, rate-limit, or automation restrictions.
- Workers discover provider-side projects using **central project ID + account ID + verified provider workspace reference**, never just a matching display name. They create new provider workspaces only if permitted, authorized, and a duplicate search confirms absence; record the mapping before use.
- Workers receive scoped tasks, prepare minimal-context prompts, work in isolated local Git trees, run actual tests, and submit tested branches. AI webpage output never receives native filesystem, shell, Git credentials or privileged Electron APIs.
- On chat exhaustion, crash or context overflow, save a short verified checkpoint and **handoff inside the same authorized provider project** when permitted. Never misrepresent chat creation as bypassing service limits; block/reassign/require assistance if limits remain.
- **No arbitrary code changes.** Document proposed changes and notify relevant agents *before* out-of-scope or shared-contract changes; documentation is **not authorization**. Protected core/security/schema changes require **Owner approval** before work and independent review before merge.
- Source code and approved project documentation belong in Git; MySQL owns **live cluster, authoritative tickets, leases, permissions, progress and audit state**. Git is not a heartbeat or election database. Central SUTRADHAR deployment may use Hostinger ZIP/release upload without a dependency on GitHub Actions.
- Token/context minimization: narrow context, reusable prompt templates, per-task handoffs, hash-based deduplication, low-cost deterministic checks, bounded retries and provider quota caps. This reduces redundant context, **not** guaranteed account limits or cost.

## 2. Deployment and trust boundaries

    OWNER (Web dashboard / Telegram)
                   |
            HTTPS Command API
                   |
    HOSTINGER BUSINESS WEB HOSTING
      - React UI + supported Node.js/Express request handlers
      - Telegram HTTPS webhook (validated and idempotent)
      - Authentication/authorization, registration, election, task API
      - Hostinger MySQL (authoritative InnoDB transactions)
                   ^
                   | HTTPS polling + authenticated commands ONLY
                   |
     PC-01 ... PC-10 (Electron node runtime)
      - 0..N isolated agent identities and role capabilities
      - Master planner (when elected), backups, developer, QA
      - Browser UI workspace or allowed external system browser
      - Unprivileged repo worktree + restricted Git operator
      - Local Docker QA runner + durable local checkpoint/outbox
                   |
            Project Git repositories
          scoped branches / protected main

**Shared-hosting constraints:** design the server as **stateless, short HTTP requests**; never require a permanent background scheduler, inbound WebSockets, Redis, Docker or Python on Hostinger. Worker-initiated polling and short supported cron tasks may trigger timeouts/sweeps. A web process restart must not lose authority or active work. Hosting plan configuration, Node runtime availability, MySQL access/TLS and cron quotas must be proven by deployment acceptance, not assumed from the diagram.

**Source-of-truth separation:**
1. MySQL: IDs, authorizations, elections, queue, actor/epoch/ticket versions, project registry, provider workspace mapping, checkpoints, audits, receipts.
2. Git remote: project source commits, branch/PR/review/merge evidence, approved documentation snapshots.
3. Local PC: private session credentials, ephemeral caches, isolated Git trees, pending outbox; local state is **recoverable but not authoritative**.
4. Provider web workspace: working conversation context only, never proof that code has been saved, tested, pushed or merged.

**No secrets** in Git, docs, prompts, browser logs, Telegram, checkpoint JSON, or unencrypted local backups. Never send the owner's MySQL password to worker PCs. Owner shares production secrets only using protected deployment secret configuration.

## 3. Identity, enrollment and agent isolation

- At first launch, generate a persistent random node ID and independent node signing key in the local OS credential store. Ask owner for display name and general location; server validates an owner-approved enrollment request. Store only public key and appropriate minimal metadata centrally. Reinstall/migration needs explicit recovery or re-enrollment; a clone cannot silently reuse an identity.
- Each machine registers unique agent IDs, role eligibility (MASTER, BACKUP, DEVELOPER, QA), engine capability, capacity, software/protocol version, resource budget, and current state. Multiple agents on the same machine are separate logical workers but **do not count as two independent failover hosts**.
- The control API checks node/agent identity, ticket scope, leadership epoch, valid lease, role and request idempotency; role names supplied by a browser are never trusted. Revoke a compromised node/agent without revoking the entire cluster.
- Heartbeat cadence is **60 seconds**; configured suspected-offline threshold defaults to about **180 seconds since last accepted heartbeat**. Use MySQL server timestamps and transactional lease checks, not client clocks, Telegram message age, or exact cron wakeups. Offline status is evidence of no recent accepted heartbeat, not proof that a machine is physically powered down.
- A consolidated machine heartbeat may report all local agent statuses with monotonically increasing sequence numbers. Status is not a substitute for progress receipts, task leases or branch provenance.

## 4. Master election, retention and failover

1. Before initial bootstrapping: no Active Master, no fictitious backups. Initial first-eligible election opens at **08:00 Asia/Kolkata**. After cluster bootstrap, failover/recovery can elect an eligible candidate **at any time**, including overnight. Owner emergency election is a separately audited, authorized action.
2. Election transaction reads and locks the one authoritative leader row. It compares *server* time, current lease, candidate eligibility/health, and current epoch. If no unexpired leader, it increments the monotonic epoch, selects the first accepted eligible candidate deterministically (server arrival sequence and stable ID tie-break), and commits one leader record.
3. Next two healthy and eligible *distinct-machine when possible* candidates rank as Backup 1 and Backup 2 by persisted accepted registration order. Refill empty backup slots on arrival. Backups get read access to approved shared context and work as Developers until promoted.
4. Renew leader lease only upon **authenticated heartbeat + epoch fencing**. Every privileged ticket-generation, reallocation, authorization, integration, and release mutation checks current epoch in the same database transaction; a stale Master cannot keep operating after partition/reconnect.
5. On lease expiry, promote healthy Backup 1, otherwise Backup 2, otherwise next eligible candidate. Promotion increments epoch and writes a durable election event. A backup with an active developer task checkpoints it and yields or reassigns it before performing privileged Master duties; no silent task loss.
6. A returning former Master becomes an eligible worker/standby, not the current leader by default. A healthy leader **is never replaced just because 08:00 arrives**.
7. Track **elected_at, current tenure, cumulative leadership duration, previous holder, promotion reason, epoch, last accepted heartbeat**. No bogus tenure reset at midnight.
8. If the central API or MySQL is unreachable, no node may self-promote or publish/merge shared code. Local verified progress can be preserved as a pending outbox. New claims, lease renewals and privileged writes are blocked until authoritative service recovery.

## 5. Projects, Master planning, task creation and parallelism

- **Project intake:** owner request from Telegram/web -> project identity lookup -> select existing or propose new -> retrieve trusted Git repo, latest main SHA, architecture, backlog, previous decisions, interfaces, release constraints. Project display names may collide; use immutable project ID.
- **New project:** requires explicit project authorization, repo ownership/visibility, template/stack decision, baseline CI, secret policy, initial architecture, tests and Git branch protections. Provision via a scoped and auditable authorized operation, not a generic AI web instruction.
- **Task Creator:** analyse requirement ambiguity, duplicate functionality/tickets/PRs, repo state, boundary changes, and risk level; create architecture plan, dependency DAG, non-overlapping file write scopes, API/schema contracts, *test contracts* and acceptance criteria before enabling work.
- **Atomic dispatch:** reserve both file paths and shared semantic resources (API contracts, migrations, package config, generated code) in MySQL; an overlapping reservation queues or requires an explicit integration plan. Different files do **not** guarantee safe integration.
- **Scheduling:** dependency-ready tasks, priority, worker capability, current provider availability, quotas, machine resources, fairness, one claim/lease per ticket and bounded attempts. Master may claim an ordinary developer ticket with exactly the same worker restrictions as everyone else.
- **Completing work:** a worker can only **SUBMIT_FOR_REVIEW** with proven Git SHA and test receipt. **DONE** means independently verified integrated/merged evidence and completion acceptance; never mark done because the browser said it completed.

## 6. Electron developer and provider workflow

1. Authenticated Electron agent polls for an eligible scoped task and receives ticket version, lease, project/repo ID, baseline SHA, allowed read/write paths, contract hashes, test commands, stop conditions and minimum necessary prompt context.
2. Verify correct provider account/project mapping; on absence request authorized creation then persist provider workspace identity. A similarly named project must not be silently reused.
3. Prepare context-minimal, versioned prompts (scope, relevant code, interfaces, acceptance/test criteria, prior concise checkpoint); do not insert provider credentials, secrets or entire unneeded repository.
4. Open a provider-permitted browser workspace. Electron remote content must have **nodeIntegration off, contextIsolation on, sandbox on**, restricted navigation/IPC and separate session partitions. Some Google logins may reject embedded webviews: support a user-authorized system-browser path rather than weakening security.
5. Use only provider-supported/permitted interactions; where programmatic scraping/output extraction is not permitted or demonstrated, transition to **PROVIDER_ASSISTED_HANDOFF** or BLOCKED_PROVIDER rather than promise unattended development or evade service limits.
6. Trusted local operator validates AI-supplied patch/output as **untrusted input**, applies only to isolated project worktree/approved paths, runs build/tests in local sandbox, and records actual test evidence.
7. Record checkpoint on meaningful progress, chat end, worker stop, preemption, provider blockage, and before Git publication. New chat may continue under same mapped project when provider permits; load compact verified handoff and re-check Git SHA, never paste complete prior conversation by default.
8. Push a **new, restricted branch** without force, with exact tested tree provenance. External Git ref operations use durable reservation/idempotent recovery before retry. Submit a review request; never directly mutate protected main.

**Operational feasibility gate:** ChatGPT Web unattended automated output collection may be restricted by provider terms; a web subscription is not an automation API. Google embedded login may be unsupported. Workflows must be verified provider by provider, with lawful supported or human-assisted fallback. Browser-first is a product preference, **not an assertion that 100% unattended browser automation is possible**.

## 7. Git, QA, independence and release

- Source code changes only inside per-ticket worktrees/branches; never arbitrary shell commands from website content, never automatic force push, never staging unrelated files.
- Protect baseline HEAD/tree, allowed file/mode scope, API/schema ownership, security files, test command config, output receipts and reviewer eligibility. Changes outside scope are **documented as proposals**, not auto-applied.
- Local QA: syntax/type/lint, unit tests, sandbox execution, allowed-file diff, secret scan, expected API/schema behavior. Integration QA: combine current reviewed heads against latest protected base and rerun dependency, regression, security, UI and deployment smoke suites as appropriate.
- The authoring worker or hybrid Master cannot substitute its own assertion for independent protected-change review. Independent GitHub review or Owner gate remains mandatory for high-risk/core changes; GitHub checks and protected branch rules are an additional remote safety boundary.
- Current implementation's verified tested-branch and rollback pipeline is *partially* reusable; live target GitHub PR/merge/rollback acceptance has **not** been performed. Do not weaken existing default-off push/PR/rollback gates to make the new architecture appear functional.
- Release is distinct from branch push or merge: record artifact/version, target environment, deployment proof, monitoring and rollback readiness. A rollback request is not evidence of completed rollback.

## 8. Checkpoint / memory / token minimization

**Central authoritative checkpoint:** project ID, ticket ID/version, agent ID, Master epoch, provider and account mapping reference (non-secret), provider chat reference if permitted, latest independently verified Git commit/tree/base, changed-file manifest, test evidence, completed steps, blockers, pending approvals, next deterministic action, checkpoint generation and server timestamp.

- Persist task decisions as immutable events; use idempotent event IDs and optimistic version compare-and-swap. Keep per-ticket handoff docs (e.g. .sutradhar/tasks/TASK-ID/) in **scoped project branches**; do not have 10 workers edit a single global progress file. Materialize approved summaries in a controlled single-writer step.
- Store compact architecture summary + changed-function/contract excerpts + latest checkpoint; deduplicate by content hash. Use local deterministic git/test information before asking AI to reason. Maintain bounded retry and per-task token/chat budget counters without attempting provider-account circumvention.
- After chat exhaustion, **checkpoint first**, then allowed new chat in the same mapped project; if limits persist, pause or change to an authorized alternate engine/assisted workflow. Human review and provider compatibility gates are not optional.

## 9. Unified owner operations and safety policy

- Web and Telegram both call the same **Owner Command Service**; authorization, command ID deduplication, audit and project ACLs are shared.
- Minimum commands: status, nodes, agents, master tenure and election history, projects, project details, ticket and QA receipts, priority, create/select project, pause/resume, clarification answer, approve/deny proposal, deliberate failover, retry/reconcile, logs, budgets and emergency stop.
- A request to modify SUTRADHAR core code/security/database schema, delete an environment, expose a secret, expand the allowlist, change repository identity, or merge to protected main must be an explicit **change proposal -> owner authorization -> scope reservation -> tested implementation -> independent review**.
- Record append-only event and audit trails: actor, role, node, epoch, project/ticket version, reason summary, command correlation ID, before/after references, Git SHA, test receipt and authorization. Keep credentials and private user information out of logs.
- Strong node/user authentication, HTTPS, CSRF defenses for website, Telegram webhook secret and authorized user/chat IDs, per-action RBAC, revocation, rate limiting, key rotation and backup/restore drills are required. Previously exposed master signer must be owner-rotated before deployment.

## 10. Canonical responsibility registry (eliminates duplicated systems)

| Responsibility | Exactly one authority | Allowed mirrors / adapters |
|---|---|---|
| Cluster health, nodes, agents, leader epoch | MySQL + Control API | Electron read view; web/Telegram display |
| Owner commands and authorization | Central Command Service | Web handler; Telegram webhook |
| Elections and promotions | Central Election Service / MySQL | Election UI; client heartbeat |
| Tickets, leases, reservations, checkpoints | Central Task Service / MySQL | Local outbox, per-task docs |
| Project code and remote integration evidence | Protected project Git remote | Local independent worktrees |
| Browser account/project working session | Provider-controlled authorized workspace | Central non-secret reference only |
| Code execution and tests | Restricted local Worker/QA runtime | Signed/attested test receipts centrally |
| LLM/provider behavior | Explicit versioned provider adapter | No second implicit model router authority |
| Release/rollback authorization | Owner-gated verified release state machine | GitHub PR proof and audit snapshots |

Retire or disable production access to **legacy in-memory demo cluster state**, duplicate Node/Python election owners, fake metrics and any direct-main legacy Git path; migrate existing SQLite data with integrity verification. Legacy blueprint references to Telegram pinned messages or Gemini pinned ticket generation are historical defaults, **not** authority over the owner-approved v7 browser-first design.

## 11. Remaining feasibility gates and implementation phases

**P0 still open:** Hostinger deployed HTTPS/Node/MySQL smoke test; schema migrations and backups; 2-PC cryptographic enrollment; single-master and real failover; Electron sandboxed workstation; provider-permission proof and project mapping; audited checkpoint/handoff; independent QA; cross-machine file/contract locks; live GitHub protected PR/merge and rollback acceptance; historic signer rotation. These are **not** represented as completed.

**Suggested implementation order:**
- M1: Hostinger-compatible stateless control API + MySQL schema/migrations/backups + truthful web/Telegram source of truth.
- M2: Electron 2-node enrollment, heartbeat, primary/backup election, fencing, crash/network partition tests.
- M3: Project registry and Master Task Creator + dependency/contracts, duplicate detection and owner review.
- M4: Provider-compatible browser-first worker proof-of-concept + local trusted Git operator + checkpoint/new-chat recovery; block unsupported provider flow.
- M5: Parallel two-worker Git integration, independent QA, remote protected PR and rollback acceptance.
- M6: Web/Telegram parity, 8–10 PC stress, recovery and rollout.

**Release policy:** Documentation alone is not verification. Every gate needs a reproducible acceptance test and owner-approved deployment evidence. See [V7 Requirements / Acceptance Matrix](./V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md). Existing draft PR #1 remains **unmerged**, and main is unchanged.


## 12. Current implementation reconciliation — 24 November 2026

Verified source baseline: `3465af4`, [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45441985550) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45441985559) both passed. This is not production acceptance. The subsequent fresh-checkpoint change (`ee2e62f`, tests `8684dfe`) is coded, CI not yet verified at this documentation update.

| Target area | Current source status | Remaining proof/work |
|---|---|---|
| Central + Desktop split | Separate staging builds; MySQL authority and unsigned Windows QA packaging in CI | Real Hostinger HTTPS, off-host restore and signed installer |
| Retained Master + two independent backups | Signed heartbeat, lease/epoch fencing and shared recovery snapshot verification | Actual 2/3/8–10-PC failover, hybrid duty and load |
| Master task creator | Exact project IDs, branch uniqueness, deterministic task fingerprint, valid acceptance criteria, dependencies and repository-wide path reservation | Autonomous decomposition, semantic API/schema contract reservation and clarification |
| Provider workspace selection | Owner-declared non-secret configuration aliases, exact project/agent binding and conflict checks | Durable versioned MySQL registry, verified real account/workspace, revocation and permitted adapter |
| Token minimization | Deterministic compact JSON, deduplicated scope/criteria, 8 KiB cap, checkpoint digest; mapping metadata outside prompt | Actual tokenizer/quota accounting, safe context reuse, secret review and provider-permitted continuation |
| Worker recovery | Project revocation fences unfinished leases and preserves evidence; stale receipts rejected; new claim needs fresh checkpoint before submit (new CI pending) | Physical crash recovery, independent worktree verification, provider interruption and tested release |
| Owner control | Shared web/private Telegram STATUS/PAUSE/RESUME | Real bot delivery and remaining safe command parity |

Requirements in sections 1–11 are unchanged. See [implementation tracker](IMPLEMENTATION_TRACKER.md), [gap register](../GAP_REGISTER.md), [acceptance matrix](V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) and [provider declaration guide](PROVIDER_WORKSPACE_DECLARATIONS_V7.md). G0–G7 remain HOLD; main unchanged; no production rollout.


## 13. Shared-contract admission — incremental source reconciliation

Verified previous baseline `93993a0`: [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45449700768) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45449700737) both SUCCESS, including the fresh-checkpoint change. The new shared-contract implementation and regressions are CODED / CI PENDING at this update.

Master may declare canonical exclusive API, database, interface and event keys in `contract_keys` when planning a task. Nonempty declarations require fresh Owner authorization regardless of LOW risk. Central persists the declaration in the durable TASK_PLANNED ledger and, under the existing repository-wide reservation lock, rejects overlapping declared keys across distinct files/base branches. An unclassified legacy task and a nonempty declared task cannot hold reservations concurrently in the same repository. Path scopes remain separate; a contract key never grants filesystem permission. Reconciliation retains the hold until ordinary reservations are explicitly released. Desktop retains the declaration in bounded manual context.

This is an initial explicit declaration mechanism, not automatic semantic dependency discovery. An explicitly empty declaration is not independently proven conflict-free. Different resource namespaces, external repos, incorrectly declared contracts and combined integration behavior still need review. No schema migration was introduced; event lookup cost on real Hostinger remains to be measured. G0–G7 remain HOLD.


## 14. Durable Owner provider declarations — incremental implementation

Last fully green source baseline `93993a0`; shared-contract HEAD `01ff1ce` dependency CI succeeded but application CI was cancelled. New provider-registry source is CODED / CI PENDING; verify the latest exact-head workflow results.

Central now persists bounded canonical full registry snapshots in its authoritative MySQL event ledger. Owner-authenticated read and expected-version replacement require exact active project, approved agent/node and development grants. First stored snapshot supersedes the legacy environment; explicit empty replacement revokes all declarations without fallback. Desktop displays source and revision separately from the prompt. Neither alias nor digest proves provider login or consent. This design uses the existing schema rather than unreviewed DDL; indexed lookup, retention/restore proof, non-developer dashboard editor, actual provider account/workspace verification, permitted recovery and measured quota remain open. See [registry guide](PROVIDER_WORKSPACE_DECLARATIONS_V7.md) and [tracker](IMPLEMENTATION_TRACKER.md). G0–G7 HOLD.


## 15. Non-developer Owner registry editor — incremental implementation

Verified previous source baseline `215e5ee`: [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45453116654) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45453116645) both SUCCESS. New Owner registry editor is CODED / CI PENDING at this update.

The existing authenticated Central dashboard now includes a provider registry panel for current version inspection, alias entry, local remove/add and reviewed full-list replacement. Owner must explicitly load current state; draft edits never write. Initial version 0 does not expose environment bindings and requires deliberate supersession of all legacy declarations. Save requires full-list consent, no unadded form data and explicit confirmation. One expected-version POST followed by exact current-state readback guards concurrent changes and lost responses. Unknown outcomes require fresh explicit load; no automatic retry. Session changes clear local metadata and ignore late responses. No separate deployment, credential store, provider authentication or automatic execution; real browser and Hostinger acceptance remain open. See [Owner registry guide](PROVIDER_WORKSPACE_DECLARATIONS_V7.md). G0–G7 HOLD.


## 16. Manual provider interruption and attempt history — incremental implementation

Verified previous baseline `e935cef`: [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45455765773) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45455765743) both SUCCESS. New manual attempt source is CODED / CI PENDING at this update.

Central records one outstanding manual attempt per ticket, using the existing MySQL event ledger and signed worker commands. BEGIN binds current worker lease, Master epoch, durable registry revision, exact declaration digest, fresh checkpoint and operator-supplied context digest. OPEN/INTERRUPTED blocks new attempt, candidate submission, normal requeue and new compact Desktop handoff. Same-lease closure requires a newer checkpoint and manual external-session/worktree review. On revoked lease, separate Owner review closes only the attempt record while ticket/reservation reconciliation remains required. Trusted developer CLI supports explicit recording and readback, never automatic retry or provider transmission. This is opt-in local metadata, not proof of actual remote activity or permission. Packaged Desktop mutation controls, Owner resolution UI, live provider integration, actual transmitted bytes and quota, physical interruption and target ledger retention/performance remain open. G0–G7 HOLD.


## 17. Owner provider interruption review — incremental implementation

Previous HEAD `82e2a8c` failed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45457188656) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45457188901) on TS18049 strict-null diagnostics; disposable MySQL integration and unsigned Windows smoke passed. Explicit return guards (`4d05bde`) correct the reported paths; combined CI verification of the fix and new UI remains pending. Last fully green baseline `e935cef`.

The existing Central Owner dashboard now includes a ticket-specific interrupted-attempt review panel. Current authoritative observation includes closure eligibility only for an unresolved attempt bound to a revoked original lease and ticket already RECONCILIATION_REQUIRED. Owner retypes the exact attempt ID, independently reviews external session/worktree and confirms no automatic retry. The authenticated command rechecks the same state transactionally; current exact closure readback is required before displaying success. Late responses after session change are ignored. This closure does not release reservations, requeue or perform external provider activity. Packaged Desktop attempt mutation, actual authorized provider continuation and physical/browser/Hostinger acceptance remain open. No schema changes; G0–G7 HOLD.


## 18. Consolidated Desktop provider recovery and reviewed context admission

Verified exact baseline `1193b3b`: [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45459215514) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45459215696) both SUCCESS. New consolidated Desktop/provider admission batch is CODED / EXACT-HEAD CI PENDING.

The packaged Windows Desktop now exposes explicit manual BEGIN / INTERRUPT / CLOSE controls. Electron main uses the original sealed receipt, signed live lease observation, original trusted Git worktree, exact current task and OS-vault allowlisted signing. Renderer cannot submit arbitrary signed request bodies. Compact context is displayed separately from local registry metadata; main recomputes its SHA-256 and matches the reviewed context, task identity, registry revision and binding digest. Central BEGIN requires exact expected_task_version, registry revision, binding digest and checkpoint generation under transaction. Coordinated Central, Desktop and CLI builds are required because BEGIN now has a required version field. No remote provider request, automatic retry or reassignment; ambiguous replies require current signed inspection. Additional safeguards `5432a9a`, `2651e1e`, `7768fb2`: main retains only the reviewed preview's in-memory task/origin/digest/registry-version/binding-digest metadata; a changed registry revision or binding blocks BEGIN even when compact context bytes match. Recovery refuses a missing original worktree rather than recreating it. These safeguards and regression fixtures also await exact-head CI. Actual provider authentication, transmitted bytes, actual token/quota measurement, physical/Hostinger acceptance and target ledger performance/restore remain OPEN. G0–G7 HOLD.


## 19. Consolidated Master task DAG and atomic planning admission

Previous exact HEAD `8145c64`: [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45461963696) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45461963719) were cancelled. Before cancellation the real MySQL and Python/shell/state jobs passed, while the TypeScript/unit/build job failed at Desktop security validation: obsolete static regex expected a ternary that had been replaced by the reviewed-context guard. Test correction `b4ec4ae` preserves the security assertions. Last fully green combined baseline `1193b3b`. New planner and correction are CODED / EXACT-HEAD CI PENDING.

A live approved READY Master can preview a bounded single-project batch of 2–10 explicitly declared tasks. Deterministic topological sorting rejects cycles, case aliases, duplicate intents/branches and declared path or shared-contract conflicts lacking explicit transitive order. Existing dependencies must be exact same-project non-cancelled tickets. Preview validates current MySQL state and binds normalized batch content, Master epoch, project and request ID in a SHA-256; it does not reserve work. Commit revalidates under the existing leader/repository locks, creates tickets, approvals, edges, task events, batch event and idempotent receipt in one transaction, and rechecks database-clock Master authority before receipt finalization. Any failure rolls back the entire batch. Existing claim dependency, reservation, approval and QA/Git barriers remain intact. Trusted CLI provides reviewed manifest preview/commit. See [Master planning guide](MASTER_TASK_BATCH_PLANNING_V7.md). No automated task generation, code-level dependency discovery, baseline verification, worker execution or provider integration. An upstream DONE state does not change downstream immutable baseline. Real operator/physical and combined QA acceptance remain open. G0–G7 HOLD.


## 20. Non-developer Desktop Master planning and historical receipt recovery

Exact baseline `804726e` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45463312420) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45463312581), including previous Desktop correction and Master batch admission. New Desktop Master planner and receipt lookup are CODED / EXACT-HEAD CI PENDING.

The approved local Master can prepare 2–10 explicitly declared tasks in a no-code form. Main-only OS-vault signing uses exact planning preview/commit/receipt request shapes. Main obtains current signed cluster observation, validates the returned order/declarations and pins the reviewed payload in memory; a separate native confirmation commits only that payload. Central rechecks exact Master identity, eligibility, maintenance and epoch under the existing transaction. Historical receipt lookup is restricted to the original approved actor and exact project/request/digest, and returns historical admission metadata only. The original Master need not remain elected to inspect its own receipt; revoked/drained original signers require separate Owner reconciliation. No durable local draft, automatic retry, verified baseline, source-semantic completeness or autonomous generation. See [Master planning guide](MASTER_TASK_BATCH_PLANNING_V7.md). G0–G7 HOLD.


## 21. Restart-safe reviewed Master admission and project selection

Exact baseline `0fc7c7a` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45478325287) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45478325508), including the previous Desktop Master planner and historical receipt lookup. New project catalog and admission journal changes are CODED / EXACT-HEAD CI PENDING.

Signed current-Master catalog returns minimal active project identity/name/repository/base branch (maximum 100; explicit truncation), never Owner key or provider/grant configuration. Main persists exact confirmed reviewed admission in an encrypted append-only per-PC journal before POST and reads it back; one unresolved intent blocks new previews/admissions on that PC. Exact verified historical receipt closes the hold with separate encrypted evidence. Recovery restores original reviewed draft and identifiers only for the original approved agent/Central, not current authority or automatic execution. Unconfirmed local edits are still in memory. Existing idempotent MySQL command ledger is authoritative; absence of receipt cannot authorize replacement work. Bounded file/inventory policy, Owner/successor resolution, retention and physical Windows DPAPI/power-cut acceptance remain open. Actual Git baseline, autonomous source discovery, independent combined QA and production acceptance remain separate. No new schema. G0–G7 HOLD.


## 22. Owner-controlled interrupted Master admission reconciliation

Exact baseline `85ae5a8` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45480705079) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45480705150), including encrypted Master admission journal and signed project catalog. New Owner reconciliation batch is CODED / EXACT-HEAD CI PENDING.

The web Owner can inspect the exact original actor, project, request, preview digest and ordered ticket IDs. Existing admitted receipt or conflicting listed tickets deny cancellation. For absent receipt and listed tickets, independent Owner review permits a permanent denial marker in the existing v7_commands actor/request namespace, serialized by the same leader lock as admission; marker and audit event commit atomically. Preview and delayed admission reject reuse. The original approved Desktop reads the distinct resolution and closes its encrypted journal only on exact matching identifiers and order. Historical admission receipts remain unchanged. Cancellation is a permanent deny marker for the exact original actor/request key, not proof of historical non-admission after database loss/restore. Owner must independently compare original local journal, ordered IDs, preview digest, database history and uncertain effects; server checks the current durable ledger and listed ticket IDs, not the full original task manifest. A wrong cancellation declaration is not automatically corrected. No existing tickets are deleted, no replacement work authorized, and an unavailable/revoked original signer cannot automatically release its local journal. Retention and physical DPAPI/power-cut acceptance remain open. No new schema or production change. G0–G7 HOLD.

## 23. Desktop local Git baseline preflight

Exact baseline `a77d3a8` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45483558734) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45483558666), including previous Owner admission reconciliation. New local baseline and exact project lookup changes are CODED / EXACT-HEAD CI PENDING.

A current Master may obtain exact signed project identity independent of the capped catalog. Native checkout selection binds the local repository root, configured origin, base tracking ref, commit and tree to project/agent/Central/epoch in Electron main. Preview and pre-admission recheck the same local observation and require all task baselines to match. No network Git operation or worktree mutation; no path exposed to renderer or Central. Internal dependencies are reported as ordering edges, not future source inclusion. Local verification observes the configured repository origin, local remote-tracking ref, commit and tree only. It is not live GitHub freshness, an independent remote attestation, source-level semantic analysis, or proof that upstream changes are included. Desktop batches now require every task to use the same inspected tracking-ref SHA; if a dependent task needs not-yet-merged code, plan it separately after upstream merge and review. Central and CLI planning contracts remain unchanged except for the additional signed project lookup; no baseline evidence is persisted in Central or the admission journal beyond the task's existing baseline SHA. G0–G7 HOLD.

## 24. Explicit encrypted unconfirmed drafts and bounded local dependency hints

Exact baseline `6c996cb` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45485717874) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45485717690), including the Desktop Git baseline preflight. New encrypted unconfirmed draft and bounded source-hint changes are CODED / EXACT-HEAD CI PENDING.

Desktop main isolates one latest encrypted editable snapshot per node/Central/agent from the append-only confirmed admission journal. Snapshot uses CAS against the loaded digest and stable private file/atomic write checks; it contains task/editor data only, never authority or provider credentials. A pending admission takes priority. Local immutable-source inspection binds exact signed project and current inspected local tracking ref to existing draft scopes and returns possible cross-task/shared relative imports without returning source or creating dependencies. Explicit save only; no autosave. The latest saved unconfirmed snapshot per node/Central/agent is encrypted, CAS-revisioned, and bounded to 60,000 UTF-8 JSON bytes and 65,536 encrypted bytes. A pending admission journal blocks draft save/restore. Restoring an unconfirmed snapshot never restores baseline observation, reviewed preview, Owner consent, or admission/execution authority. An interrupted/corrupt draft write remains a local Owner-review hold. Saved task content may contain sensitive material; do not enter credentials or provider secrets. Physical Windows DPAPI/power-cut and retention/recovery of corrupt snapshots remain open. Source hints are lexical, not an AST or complete dependency graph: inspect immutable Git tree/blob objects for scoped JS/TS-family regular files, at most 12 files, 16 KiB per blob, 1 MiB tree listing and 40 hints. Relative static/literal imports only; comments/strings may cause false positives, package aliases, generated code, other languages, dynamic paths and unscanned files may cause false negatives. Only paths, task IDs, counts and commit/tree IDs are returned; no source content, provider send, automatic dependency insertion, task creation or Git mutation. The report does not prove semantic independence, upstream inclusion or remote freshness; no measured provider token reduction is claimed. G0–G7 HOLD.

## 25. Advisory planning graph and compact context

Exact baseline `babd15b` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45489449293) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45489449341). Encrypted unconfirmed draft storage and lexical source hints are source-CI verified. New advisory graph, fair sampling and compact context changes are CODED / EXACT-HEAD CI PENDING.

Desktop main calculates deterministic declared dependency waves and connected review components, with conservative case-insensitive path and hierarchical contract overlap checks. Transitive declared order is distinguished from unresolved conflicts. External dependencies are explicitly unverified. Local source scan allocates the same bounded file budget round-robin across tasks and reports coverage. A separate main-only exact compact context is bound to the rechecked local baseline. Declared dependency waves are a topological view of internal declared edges only, not dispatch waves. External dependencies remain unverified, unordered path/contract conflicts require review, and connected review groups are not a safe parallel execution guarantee. Source hints remain bounded lexical evidence, not AST or semantic proof; round-robin sampling improves task coverage but does not guarantee complete coverage. No task decomposition, automatic edge insertion, claim, Git mutation or provider action is authorized. Explicit local compact planning preview hoists one shared baseline SHA and retains all exact task strings, order, scope, risk, contracts, dependencies and criteria. It reports exact UTF-8 bytes, difference versus expanded compact JSON and SHA-256; cap 16,384 bytes, fail closed rather than truncate. No token count or actual provider savings verified, no secret scan, no automatic transmission. Independent secret review is required before any manual sharing. Draft/review changes invalidate the displayed preview. Existing signed Central admission, approval, dependency and worker reservations remain authoritative. G0–G7 HOLD.

## 26. Owner-attested closed provider attempt usage ledger

Exact baseline `8e897c8` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45492514727) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45492514610). Advisory planning graph, fair source sampling and compact context are source-CI verified. New Owner-attested provider usage history is CODED / EXACT-HEAD CI PENDING.

Existing MySQL event and command ledgers provide bounded historical observation and one immutable Owner-attested token reading for each exact CLOSED attempt. Under the leader lock, validate complete bounded attempt state history, immutable attempt metadata and existing usage record digests before accepting an observation. Separate provider totals show recorded/unknown attempts and cached-input unknown readings. Owner dashboard provides independent review and exact readback; no provider authentication or telemetry is implied. Only independently observed, exact per-attempt provider display counts are accepted. Input/output must be explicit integer readings (0–1,000,000,000 each); cached input is optional/unknown and, when known, is a subset of input, never additional. No guesses based on bytes, prompts, responses, credentials, billing, provider session IDs or estimates accepted. Record binds the original closed attempt/context/agent/provider/registry/binding/epoch; duplicate different requests cannot overwrite, while same Owner request can replay its durable receipt. A mistaken permanent reading requires a separate future Owner correction protocol, not edits. Unknown readings are not zero usage. No provider API measurement or quota enforcement, no cost claims, no execution/reassignment permission. Bounded ticket history (100 attempts/100 records/300 transitions) fails closed on invalid/overflow history; DB retention, correction, performance and restore acceptance remain open. G0–G7 HOLD.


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
