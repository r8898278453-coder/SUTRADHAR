# SUTRADHAR

**One system. Two applications. One GitHub repository.**

**Developer Edge safety:** The separate developer-only plaintext identity daemon now requires a private single-process lock and durable local heartbeat counter writes. This does not change the packaged Electron OS-vault trust boundary or authorize deployment. See [Worker restart and developer Edge recovery](docs/WORKER_RESTART_PREFLIGHT_V7.md).

> **Release status — 24 November 2026:** SUTRADHAR v7 remains **alpha on Draft PR #1**; it is NOT an approved production release. Core/Windows unsigned QA packaging and disposable MySQL tests are source-CI evidence only. No production-signed Windows installer, live Hostinger deployment or staging restore, approved automatic update, or independently verified 2/3/8–10 physical-PC rollout has been completed. Never connect this fix branch to a live production website or distribute unsigned QA output as trusted software.

SUTRADHAR coordinates a group of PCs through an authoritative control plane:

- **Central (Hostinger Business web hosting):** browser dashboard, HTTPS API, MySQL, node approval, master/backup election, projects/tasks/checkpoints, audit, optional Telegram controls.
- **Desktop (each Windows/other supported PC):** local agent and Electron shell; sends signed heartbeats, performs authorized developer/QA work on the PC, and recovers state from Central after a failover.
- **Shared protocol:** API contracts, identities, authorization, version compatibility. Central stores authoritative orchestration state; a Master PC never becomes its own source of truth.

## Start here — choose your role

| You want to... | Read this first |
| --- | --- |
| Track current code, evidence and open work | [Implementation tracker](docs/IMPLEMENTATION_TRACKER.md) and [gap register](GAP_REGISTER.md) |
| Configure manual provider workspace references | [Owner provider declaration guide](docs/PROVIDER_WORKSPACE_DECLARATIONS_V7.md) |
| Understand how Central and Desktop fit together | [Architecture & repository decision](docs/ADR_001_MONOREPO_TWO_APPS.md) |
| Set up or operate the system without programming | [Owner's installation and deployment guide](docs/OWNER_SETUP_AND_DEPLOYMENT.md) |
| Approve a release, investigate failures or recover safely | [Release, update & rollback policy](docs/RELEASE_OPERATIONS.md) |
| Run the existing **alpha** with developer assistance | [Current v7 implementation/runbook](v7/README.md) |
| Review original technical requirements | [V7 architecture blueprint](docs/SUTRADHAR_ARCHITECTURE_BLUEPRINT_V7.md) and [Agent/Task/QA contract](docs/AGENT_TASK_QA_RECOVERY_CONTRACT_V7.md) |
| Understand post-failover Master recovery safety | [Master recovery ledger & Git reconciliation](docs/MASTER_RECOVERY_LEDGER_V7.md) |
| Review uncertain Git publications from Central safely | [Owner Git recovery review and exact SHA confirmation](docs/OWNER_GIT_RECOVERY_REVIEW_V7.md) |
| Audit real-world failure fixes and remaining automation gates | [Real-world audit remediation tracker](docs/REAL_WORLD_AUDIT_REMEDIATION_V7.md) |
| Verify a worker restart without stealing a lease | [Worker restart and checkpoint preflight](docs/WORKER_RESTART_PREFLIGHT_V7.md) |
| See what has actually passed and what remains | [Implementation tracker](docs/IMPLEMENTATION_TRACKER.md) and [71-case acceptance matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) |
| Review cross-system security gaps discovered in the latest source-tree audit | **[24 November repository deep audit](docs/REPOSITORY_DEEP_AUDIT_2026-11-24.md)** |
| Decide whether the real-world production gates have sufficient Owner evidence | [17 November release-gate handoff](docs/OWNER_RELEASE_GATE_HANDOFF_2026-11-17.md) |
| Review Windows signing, OS-vault keys, Hostinger staging, encrypted backup and physical PC acceptance | [Production-readiness checklist](docs/PRODUCTION_READINESS_V7_2026-11-12.md) |
| Inspect PC update readiness and local signed no-install evidence | [Windows update safety preflight](docs/DESKTOP_MAINTENANCE_PREFLIGHT_V7.md) |
| Plan or cancel Owner-approved five-minute **intent-only** PC maintenance | [Owner maintenance intent guide](docs/OWNER_PC_MAINTENANCE_INTENT_V7.md) |
| Start/finalize/release persistent task-drain fence without installer execution | [PC drain fence Owner guide](docs/PC_DRAIN_FENCE_V7.md) |
| Review verified software dependencies and lockfile candidates before Windows signing | [Dependency lockfile review gate](docs/DEPENDENCY_LOCK_REVIEW_V7.md) |
| Set up external accounts and physical PCs without programming or sharing secrets | **[Owner provisioning checklist](docs/OWNER_PROVISIONING_RUNBOOK.md)** and [GitHub prerequisite tracker](https://github.com/r8898278453-coder/SUTRADHAR/issues/2) |

## Simple picture

~~~text
                    SUTRADHAR CENTRAL
               Hostinger Business / HTTPS
             Dashboard + Node.js API + MySQL
                   (authoritative data)
                            |
              signed HTTPS every 60 seconds
                  /         |         \
           Desktop PC 1  Desktop PC 2  Desktop PC 3...10
           Electron +    Electron +   Electron +
           local agent   local agent  local agent
           Master        Backup 1     Backup 2 / workers
                   (roles can change by election)
~~~

**Master policy:** Initial election begins at **08:00 Asia/Kolkata**. The existing healthy Master stays Master across later days; Backup 1 then Backup 2 are ranked fallbacks (prefer distinct PCs). Central controls failover and epochs. There is **no local Master election during a Central outage**.

## What a non-developer should eventually need to do

1. **First Central setup (once):** connect the approved GitHub release source to a Hostinger Node.js website, create a MySQL database, enter secrets in Hostinger's settings, check the HTTPS health screen.
2. **First Desktop setup (per PC):** download the approved signed installer, install, enter/select the Central URL, approve the new PC and its agents on the Owner dashboard.
3. **Daily use:** monitor the Owner dashboard/Telegram, approve sensitive actions and releases. Heartbeats, task state and failover are automated.
4. **Updates:** approve a tested Central release separately from a tested Desktop release; see a release ID and post-update health result.
5. **Problems:** stop rollout and use a verified recovery plan with a known-good release **and separately validated MySQL restore/migration procedure**.

**Important:** This is the **target experience**, not something the current alpha can do end-to-end today. Today, Central schema setup still needs privileged provisioning; PC enrollment/roles and signed QA need real independent physical verification. CI generates an **unsigned internal QA installer smoke artifact**, but a production-signed, Owner-approved installer and proven automated deployment do not yet exist. See the [Owner guide](docs/OWNER_SETUP_AND_DEPLOYMENT.md) for a READY vs NOT READY checklist.

## Current remaining release gates — source work is not live acceptance

| Gate | Evidence we can use now | Blocking real-world evidence |
| --- | --- | --- |
| G0 source and CI | Draft PR #1 source and exact-HEAD GitHub Actions checks | Independent security/PR review, Owner approval and GitHub main protections |
| G1 Hostinger staging | Isolated Central build; Owner-hostname-pinned and TLS/IP-pinned read-only staging probe | Owner-provisioned HTTPS staging website, actual deployment receipt and dedicated MySQL |
| G2 MySQL recovery | Disposable MySQL backup/restore CI and encrypted backup/recovery tooling | Owner-approved separate empty staging restore with independent data and timing evidence |
| G3 trusted Windows installer | Strict four-key Ed25519 release contract, protected signing workflow and Authenticode verification code | Real certificate, restricted signing environment, reviewed stable tag and signed installer verification |
| G4 and G5 PC identities/failover | OS-vault, signed heartbeat, sticky Master and distinct-node regression tests | Physically separate 2-PC, 3-PC and 8–10-PC acceptance with real reboots/failover |
| G6 update/rollback | Signed offline offers, manual maintenance drain, hardened installer checks and fail-closed recovery code | Owner-reviewed physical install/update/rollback with key preservation and post-install health |
| G7 go-live | Owner gate/evidence signature/hash verification scripts | Independent G0–G6 evidence review and separate explicit Central/Desktop production authorization |

Start with [Owner provisioning](docs/OWNER_PROVISIONING_RUNBOOK.md) and [Owner release-gate handoff](docs/OWNER_RELEASE_GATE_HANDOFF_2026-11-17.md). Never paste keys, passwords, signing certificates or staging database exports into chats, PRs or issue comments. Keep Draft PR #1 unmerged and the protected production deployment ref unchanged until independent Owner evidence exists.

## Source layout: current vs target

**Current branch source (real paths, now including independent build wrappers):**

- [Central staging app](apps/central/README.md) — isolated Central bundle (Express + UI + schema), built by npm run build:central; source currently still in v7/.
- [Desktop alpha app](apps/desktop/README.md) — first-run Electron setup and independently compiled PC agent, built by npm run build:desktop. A signed installer is **not** yet released.
- [Versioned shared protocol](packages/shared/contract.json) — API protocol 7, heartbeat 60s, stale threshold 180s and initial 08:00 IST rule.

**Current branch source (real paths):**

~~~text
SUTRADHAR/
├── v7/
│   ├── central.ts              # request-driven Express/MySQL Central
│   ├── agent.ts                # signed PC agent
│   ├── worker.ts               # PC development/QA CLI
│   ├── rules.ts, schema.sql    # election rules and MySQL schema
│   ├── desktop/               # experimental Electron shell
│   ├── ui/                    # experimental Central dashboard
│   └── README.md              # technical alpha runbook
├── tests/                     # current security and integration tests
├── sandbox/                   # PC-side Docker/Git security tooling
├── docs/
├── src/, server.ts, server_db.ts  # legacy v6 code; NOT v7 authority
└── package.json               # current combined alpha build
~~~

**Target source organization — app wrappers exist, but most production source has NOT YET MOVED:**

~~~text
SUTRADHAR/
├── apps/
│   ├── central/               # independently deployable Hostinger web app
│   └── desktop/               # independently distributable Electron app
├── packages/
│   └── shared/                # versioned API/protocol/contracts
├── tests/                     # contract, integration, security, acceptance
├── scripts/release/           # signed/promoted release tooling
└── .github/workflows/         # isolated checks and release pipelines
~~~

Do **not** set Hostinger's Root directory to apps/central. The new **Central-only staging build** uses repository root **./**, Node.js **22**, build **npm run build:central**, output **apps/central/dist**, and entry **apps/central/dist/server.cjs**. This bundler now includes the schema, dashboard and a non-production release manifest; it explicitly excludes PC agent and worker binaries. The legacy combined alpha build (npm run build → dist/server.cjs) is still available for compatibility. **Neither build has been accepted on live Hostinger**; the protected release branch, migration/restore procedure and Owner go-live checks are outstanding.

## Git and release policy

- **One monorepo**, not two repositories; Central and Desktop are not maintained on separate permanent development branches.
- **main** holds only reviewed, owner-approved changes. Use short-lived feature/fix branches and pull requests.
- Because Hostinger may automatically redeploy on *every push to its selected branch*, the **future** protected deployment ref **release/central-production** must only move after human approval and successful release gates. **This ref/workflow is NOT created/configured yet.**
- Desktop builds/releases must be tagged, signed and published independently. Do not auto-distribute an unreviewed commit.
- Never let a worker push/merge directly to protected main; source change review and deployment approval are separate decisions.
- Shared API/protocol changes require both Central and Desktop compatibility testing before promotion.

See [ADR](docs/ADR_001_MONOREPO_TWO_APPS.md) and [release policy](docs/RELEASE_OPERATIONS.md) for branch protection, rollback, DB migrations and release identity.

## Developer-only alpha commands

Run these **only on a trusted development machine**, not as a supposed non-developer installation recipe:

~~~bash
npm ci
npm run lint
npm test
npm run build
npm run test:desktop
npm run test:packages
# Uses a disposable, intentionally provisioned MySQL8 database:
npm run test:v7-mysql
~~~

Current combined scripts are defined in [package.json](package.json). The [v7 runbook](v7/README.md) documents experimental Central and PC startup, enrollment, worker CLI and limitations. Never point test commands or migration experiments at production data.

## Non-negotiable release blockers

**Latest implementation slice:** Windows Authenticode signing gate, OS-safeStorage encrypted Desktop identity (new packaged secure-agent), pinned offline signed update verification, AES-256-GCM backup/staging-only restore and read-only Hostinger/physical-PC evidence tools have been added. **Code/tests are not real account/hardware acceptance.** See the [release checklist](docs/PRODUCTION_READINESS_V7_2026-11-12.md).

Before calling SUTRADHAR "one-click" or "production ready" we still need: independently deployable Central production acceptance; **security approval of committed, CI-verified npm locks**; safe reviewed migrations and proven backup/restore; protected Owner-gated promotion; a Windows installer with secure machine-key storage and a verified updater; an enrollment wizard and reliable background startup; actual multi-PC failover; browser-provider-permitted workflows; real GitHub PR/QA evidence; and completed acceptance gates. The latest CI results cover only their stated scope, **not** full real-world acceptance.

**The draft v7 implementation is under [PR #1](https://github.com/r8898278453-coder/SUTRADHAR/pull/1). Keep it unmerged until explicit Owner approval.**

## Hostinger reference documents

- [Node.js web app from GitHub](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/)
- [Monorepo root-directory deployment](https://www.hostinger.com/support/how-to-deploy-monorepos-with-npm-yarn-or-pnpm-on-hostinger/)
- [Business Node.js runtime limits](https://www.hostinger.com/support/hostinger-node-js-limits-for-web-and-cloud-plans/)
- [Connect Node.js to Hostinger MySQL](https://www.hostinger.com/support/connecting-a-hostinger-mysql-database-to-a-node-js-application/)

These describe Hostinger platform features; **they are not proof that this application has been deployed or accepted**.


## 23 November 2026 — Latest review checkpoints

The Draft PR now has bounded (64-KiB streaming) signed Central JSON checks in
Desktop installer execution, escrow preparation, local drain isolation, update
readiness and cancellation preflight, with negative no-launch/no-release tests.
This is **not** a substitute for certified Hostinger HTTPS runtime, physical
Windows UAC/DPAPI/install proof or independent QA. The source is still
`v7/` behind independently built `apps/central` and `apps/desktop`
wrappers; those folders **exist**. The repository's `main` branch metadata
currently reports **not protected**, so G0 stays unresolved. Always consult
the exact-HEAD [GitHub PR #1](https://github.com/r8898278453-coder/SUTRADHAR/pull/1)
and [gap register](GAP_REGISTER.md), never a historical green run.


## 24 November 2026 — Current development evidence

Last independently checked source baseline: `3465af4`, [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45441985550) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45441985559) both SUCCESS. Includes strict task planning, compact context preview, unverified Owner-declared workspace mapping, dependency-ready task filtering, project access revocation and independent Master recovery validation. Fresh checkpoint before candidate submission after reclaim/failed QA (`ee2e62f` / `8684dfe`) is new source awaiting CI at this update.

Read the [current architecture reconciliation](docs/SUTRADHAR_ARCHITECTURE_BLUEPRINT_V7.md), [contract](docs/AGENT_TASK_QA_RECOVERY_CONTRACT_V7.md), [implementation tracker](docs/IMPLEMENTATION_TRACKER.md), [acceptance matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) and [gap register](GAP_REGISTER.md) together. The provider registry is configuration-only and unverified; actual account/workspace validation, durable registry, token measurement and physical acceptance remain open. All G0–G7 remain HOLD. Check exact current Draft PR head before any review; earlier CI is not release approval.


## Shared-contract admission — latest source work

Verified previous baseline `93993a0`: [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45449700768) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45449700737) both SUCCESS, including the fresh-checkpoint change. The new shared-contract implementation and regressions are CODED / CI PENDING at this update.

Central now supports explicit shared API/database/interface/event declarations in signed task plans, requires Owner authorization for nonempty keys, and refuses conflicting reservations across files/base branches in the same repository. Desktop includes the validated declarations in its bounded assisted context. This is not automated semantic discovery or verified production behavior. See [contract](docs/AGENT_TASK_QA_RECOVERY_CONTRACT_V7.md), [implementation tracker](docs/IMPLEMENTATION_TRACKER.md), [acceptance matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) and [gap register](GAP_REGISTER.md). No schema change; G0–G7 HOLD.


## Durable provider registry — latest development

Last fully green source baseline `93993a0`; shared-contract HEAD `01ff1ce` dependency CI succeeded but application CI was cancelled. New provider-registry source is CODED / CI PENDING; verify the latest exact-head workflow results.

Owner-managed provider alias snapshots now persist in MySQL with versioned replacement and explicit revocation. After initial replacement, clearing the registry does not reactivate legacy configuration. Desktop displays local provenance separately from compact context. See [Owner registry guide](docs/PROVIDER_WORKSPACE_DECLARATIONS_V7.md), [tracker](docs/IMPLEMENTATION_TRACKER.md), [acceptance matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) and [gap register](GAP_REGISTER.md). This is unverified declaration metadata, not live provider authentication, browser automation or token measurement. Dedicated indexed storage, target hosting restore/performance and dashboard editor remain open. G0–G7 HOLD.


## Owner provider registry dashboard — latest development

Verified previous source baseline `215e5ee`: [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45453116654) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45453116645) both SUCCESS. New Owner registry editor is CODED / CI PENDING at this update.

Non-developer Owner can now load current alias declarations, add/remove local draft rows, review the entire replacement and save explicitly with current-version readback. No API command composition needed for this dashboard workflow. See [step-by-step Owner guide](docs/PROVIDER_WORKSPACE_DECLARATIONS_V7.md), [tracker](docs/IMPLEMENTATION_TRACKER.md), [matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) and [gap register](GAP_REGISTER.md). Uncertain responses require fresh load; aliases are not provider credentials or permission proof. No actual provider action, schema migration, deployment or production acceptance. G0–G7 HOLD.


## Provider interruption recovery — latest development

Verified previous baseline `e935cef`: [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45455765773) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45455765743) both SUCCESS. New manual attempt source is CODED / CI PENDING at this update.

Manual provider attempts now have durable OPEN/INTERRUPTED/CLOSED metadata bound to original lease, registry revision and checkpoint; unresolved records block fresh handoff/submission/requeue until reviewed. Developer CLI supports explicit record and readback. See [provider recovery guide](docs/PROVIDER_WORKSPACE_DECLARATIONS_V7.md), [tracker](docs/IMPLEMENTATION_TRACKER.md), [matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) and [gap register](GAP_REGISTER.md). No automatic provider activity, login, session transfer, measured token accounting or schema migration. Desktop mutation controls, Owner resolution UI and physical acceptance remain open. G0–G7 HOLD.


## Owner interrupted provider recovery — latest development

Previous HEAD `82e2a8c` failed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45457188656) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45457188901) on TS18049 strict-null diagnostics; disposable MySQL integration and unsigned Windows smoke passed. Explicit return guards (`4d05bde`) correct the reported paths; combined CI verification of the fix and new UI remains pending. Last fully green baseline `e935cef`.

Owner dashboard can inspect an exact ticket's provider attempt and record independent review of an unresolved revoked-lease attempt without composing API commands. It requires exact ID, explicit review and current closure readback; never requeues or calls a provider. See [recovery guide](docs/PROVIDER_WORKSPACE_DECLARATIONS_V7.md), [tracker](docs/IMPLEMENTATION_TRACKER.md), [matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) and [gap register](GAP_REGISTER.md). Packaged Desktop mutation, real permitted provider recovery, context and usage proof and physical acceptance remain open. No deployment/signing or schema migration. G0–G7 HOLD.


## Consolidated Desktop provider recovery batch

Verified exact baseline `1193b3b`: [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45459215514) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45459215696) both SUCCESS. New consolidated Desktop/provider admission batch is CODED / EXACT-HEAD CI PENDING.

Packaged Desktop now has explicit manual attempt BEGIN, INTERRUPT and CLOSE controls using the original live lease and trusted worktree; reviewed context digest and provider mapping revision must match fresh Central metadata. Compact JSON has a separate read-only field. BEGIN now requires expected_task_version; rebuild Central/Desktop/CLI together. See [operator guide](docs/PROVIDER_WORKSPACE_DECLARATIONS_V7.md), [tracker](docs/IMPLEMENTATION_TRACKER.md), [matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) and [gap register](GAP_REGISTER.md). Actual provider permission, transmitted bytes and token usage remain unverified; no provider automation, schema migration, deployment or signing. G0–G7 HOLD.


## Consolidated Master batch planning

Previous exact HEAD `8145c64`: [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45461963696) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45461963719) were cancelled. Before cancellation the real MySQL and Python/shell/state jobs passed, while the TypeScript/unit/build job failed at Desktop security validation: obsolete static regex expected a ternary that had been replaced by the reviewed-context guard. Test correction `b4ec4ae` preserves the security assertions. Last fully green combined baseline `1193b3b`. New planner and correction are CODED / EXACT-HEAD CI PENDING.

Master can preview and admit 2–10 tasks atomically using a reviewed local manifest, explicit dependencies/shared contracts and exact content digest. Declared conflicts must be ordered; no partial tickets or approvals on failed admission. See [Master batch planning guide](docs/MASTER_TASK_BATCH_PLANNING_V7.md), [tracker](docs/IMPLEMENTATION_TRACKER.md), [matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) and [gap register](GAP_REGISTER.md). This is manual planning, not autonomous generation, verified baseline or execution. Latest exact-head CI and real acceptance remain pending. G0–G7 HOLD.


## Desktop Master task planner and receipt recovery

Exact baseline `804726e` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45463312420) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45463312581), including previous Desktop correction and Master batch admission. New Desktop Master planner and receipt lookup are CODED / EXACT-HEAD CI PENDING.

The current approved Windows Master has a no-code local form for 2–10 tasks, reviewed digest and native admission confirmation, plus original-actor historical receipt inspection for uncertain responses. See [Master task planning guide](docs/MASTER_TASK_BATCH_PLANNING_V7.md), [tracker](docs/IMPLEMENTATION_TRACKER.md), [matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) and [gap register](GAP_REGISTER.md). Draft is in memory; preserve exact identifiers and digest. Manual declarations only, no actual baseline verification, autonomous planning or execution. New batch CI and physical acceptance pending; G0–G7 HOLD.


## Restart-safe reviewed Master admission and project picker

Exact baseline `0fc7c7a` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45478325287) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45478325508), including the previous Desktop Master planner and historical receipt lookup. New project catalog and admission journal changes are CODED / EXACT-HEAD CI PENDING.

Current Master can load a minimal signed active-project catalog and select exact project identity. Native-confirmed reviewed task batch is encrypted and journaled locally before admission; on uncertainty recover original draft and inspect exact historical receipt rather than resubmit. One unresolved intent blocks new batches on this PC. Unconfirmed drafts are still in memory. See [Master planning guide](docs/MASTER_TASK_BATCH_PLANNING_V7.md), [tracker](docs/IMPLEMENTATION_TRACKER.md), [matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) and [gap register](GAP_REGISTER.md). Physical recovery, Owner non-admission resolution, retention, actual baseline and autonomous planning remain open; no schema migration or release. G0–G7 HOLD.


## Owner interrupted Master admission reconciliation

Exact baseline `85ae5a8` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45480705079) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45480705150), including encrypted Master admission journal and signed project catalog. New Owner reconciliation batch is CODED / EXACT-HEAD CI PENDING.

Owner can inspect an unresolved original batch and, after independent review, permanently block its original request key without creating or deleting tasks. Original approved Desktop can inspect the distinct cancellation receipt and close its exact encrypted journal. Missing receipt is not proof of non-admission. See [Master planning guide](docs/MASTER_TASK_BATCH_PLANNING_V7.md), [tracker](docs/IMPLEMENTATION_TRACKER.md), [matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) and [gap register](GAP_REGISTER.md). Actual baseline/source analysis, unconfirmed draft persistence, unavailable-signer recovery, retention and physical acceptance remain open. G0–G7 HOLD.

## Desktop local Git baseline preflight

Exact baseline `a77d3a8` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45483558734) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45483558666), including previous Owner admission reconciliation. New local baseline and exact project lookup changes are CODED / EXACT-HEAD CI PENDING.

Current Desktop Master can inspect a native-selected trusted local Git checkout against the exact signed active project. All tasks must match the observed local tracking-ref SHA; preview and commit recheck it. No fetch/checkout or remote freshness proof. Internal dependency ordering is not proof that future upstream code is included. See [Master planning guide](docs/MASTER_TASK_BATCH_PLANNING_V7.md), [tracker](docs/IMPLEMENTATION_TRACKER.md), [matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) and [gap register](GAP_REGISTER.md). CLI and Central planning still require independent review. G0–G7 HOLD.

## Encrypted unconfirmed drafts and local source hints

Exact baseline `6c996cb` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45485717874) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45485717690), including the Desktop Git baseline preflight. New encrypted unconfirmed draft and bounded source-hint changes are CODED / EXACT-HEAD CI PENDING.

Desktop Master can explicitly save and restore unfinished task/editor fields using an encrypted per-agent CAS snapshot and inspect bounded relative-import path hints from the inspected local immutable baseline. No source upload, AI call, dependency insertion or admission authority is restored. Unsaved edits remain in memory; full semantic analysis, actual token usage, remote/upstream verification and physical acceptance are open. See [Master planning guide](docs/MASTER_TASK_BATCH_PLANNING_V7.md), [tracker](docs/IMPLEMENTATION_TRACKER.md), [matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) and [gap register](GAP_REGISTER.md). G0–G7 HOLD.

## Advisory Master planning graph and compact context

Exact baseline `babd15b` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45489449293) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45489449341). Encrypted unconfirmed draft storage and lexical source hints are source-CI verified. New advisory graph, fair sampling and compact context changes are CODED / EXACT-HEAD CI PENDING.

Desktop Master can review declared dependency waves, conflict components and fair bounded local source hints, and prepare an exact compact JSON planning preview with common baseline and byte/digest evidence. No automatic execution, semantic independence or measured provider token claim. See [operator guide](docs/MASTER_TASK_BATCH_PLANNING_V7.md), [tracker](docs/IMPLEMENTATION_TRACKER.md), [matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) and [gap register](GAP_REGISTER.md). G0–G7 HOLD.

## Owner-attested provider usage ledger

Exact baseline `8e897c8` passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45492514727) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45492514610). Advisory planning graph, fair source sampling and compact context are source-CI verified. New Owner-attested provider usage history is CODED / EXACT-HEAD CI PENDING.

Central Owner can inspect historical attempts and record independently observed exact input/output counts for closed attempts once, with optional cached input subset. Missing readings remain unknown; no provider-verified quota, cost or execution permission. See [provider guide](docs/PROVIDER_WORKSPACE_DECLARATIONS_V7.md), [tracker](docs/IMPLEMENTATION_TRACKER.md), [matrix](docs/V7_REQUIREMENTS_ACCEPTANCE_MATRIX.md) and [gap register](GAP_REGISTER.md). G0–G7 HOLD.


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
