# Master worker capacity and matching review — V7 alpha

## Purpose and prerequisites

The Master can inspect Central's project-scoped worker snapshot and review candidate matches for a manually declared 2–10-task draft. This does not assign work. Central's ordinary task admission, Owner approval, dependency, lease, scope reservation and QA rules remain authoritative. The 100-task backlog planner still partitions into review groups; it is not an execution scheduler.

Use an enrolled approved packaged Windows PC with a currently acknowledged Central heartbeat, no maintenance/reconciliation fence or unresolved batch admission, and select the current Master agent and exact active project. The capacity snapshot uses signed cluster-state and project-capacity requests. Authentication records replay nonces; the capacity business operation does not write task, lease or event ledgers.

## Operator workflow

1. Expand **Current project worker capacity (advisory)** and choose **Inspect project worker capacity**. Read the exact report. Central observes up to 100 project-linked agents, with explicit truncation, approval and development access, agent/node heartbeat ages (fresh under 180 seconds), idle status, active task/lease/Git reconciliation blockers, maintenance fences and Master/backup roles. Candidate counts and distinct node counts are observations, not measured worker slots.
2. Inspect the trusted local Git checkout; enter a unique unused batch request ID and prepare a valid local 2–10-task draft (or explicitly import a group from the bulk planner). Inspect source hints and resolve review questions independently. Local tracking-ref observation is not remote freshness.
3. Choose **Review candidate matches for current draft**. Electron MAIN revalidates declared graph, current signed Master/project/epoch and local baseline; obtains a fresh Central preview and a fresh capacity report; and reobserves the local tracking ref. It does not save the preview as admission authority. A mismatched epoch, unresolved admission, changed local baseline or failed request blocks the report.
4. Review the per-ticket candidate or blocker. Deterministic selection uses preview order and exact agent IDs, at most one suggestion per observed node. Workers on a node with an observed leadership-reserved project agent are excluded. This is not proof that all leadership PCs were excluded: project membership may omit other agents on a PC. A truncated capacity report yields no suggestions. Owner/protected review, shared contract declarations, declared internal/external dependencies and unresolved conflicts defer candidates; insufficient unused observed candidate nodes also defer them.
5. No suggestion authorizes execution. Enter the normal fresh Central preview and explicit approval/admission workflow separately. After actual admission, worker claims still require independent Central task status, access, dependency, lease and reservation checks. No assignment is persisted and no provider, Git write or task dispatch happens in this review.

The visible reports clear after draft/selection changes, unavailable local status, a changed Master/epoch, recovery phase, or expiry (60 seconds since receipt, checked by the existing 15-second status refresh). They may be outdated sooner; refresh before decisions. A signed snapshot is not proof of hardware or provider capacity, task claimability, remote Git freshness, semantic independence, or physical PC isolation. A zero-blocker report cannot prove work is safe to run in parallel.

## Evidence and remaining gaps

Prior exact HEAD 6fd525e8b3ee78e62127bbdbb05baa4ba03bf952 passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45650810835) and [dependency CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/45650810815), including the Windows regression correction and capacity backend/unit suite. New source: CODED / EXACT-HEAD CI PENDING.

New MySQL integration coverage checks empty/project-linked reports, foreign Master, stale epoch, missing and case-alias project, extra authority-shaped input, and unchanged task/lease/event counts on repeat capacity observation. New pure matching and renderer tests cover 2–10 tasks, 0–10 observed nodes, duplicate nodes, reserved role peers, protected and dependent tasks, conflicts, truncation, exact preview/epoch/baseline, stale responses, report expiry and absence of automatic authority. These are tests, not completed feature counts. No real Windows PC operation, live staging, provider call, task assignment, production signing or deployment was performed. G0–G7 HOLD.

Remaining: real capacity-route CI acceptance, actual Windows UI/physical multi-PC acceptance, verified whole-node leadership isolation, measured hardware/provider capacity, intelligent task decomposition and full semantic dependency discovery, remote baseline proof, safe authorized task scheduling, combined integration QA and durable recovery. No new schema or npm dependency.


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
