# Master admitted-task scheduling and recovery review — V7 alpha

## Purpose

Review already admitted unfinished Central tickets separately from proposed local drafts. An admitted READY ticket is not necessarily claimable, and a suggested agent is not assigned to a ticket. This alpha read operation combines current MySQL evidence and existing capacity policy. It never writes a task, command receipt, lease, reservation or business event, changes a worker binding, runs a provider, starts QA, performs Git operations, or retries a failed task. Signed authentication still records replay nonces. Existing Owner and worker protocols remain the only mutation authority.

## Operator workflow

1. On an enrolled approved Desktop PC with an acknowledged heartbeat and no local maintenance or unresolved admission journal, select the current Master agent and exact active project. The current Master must have a live lease in READY phase. This report is not available during Master RECOVERING/paused phases; use existing recovery manifest and Owner reconciliation controls there.
2. Expand **Current project worker capacity (advisory)**, select **Review admitted task scheduling and recovery**. No draft, request ID or local Git checkout is required for this review.
3. Read unfinished ticket IDs, immutable ticket versions, risk, lifecycle status, declared dependency counts, outstanding dependencies, blockers, recovery-review routes and at most one candidate suggestion per observed eligible PC. This contains no task titles/descriptions, raw contracts, source code, lease IDs or provider context.
4. A candidate suggestion uses current durable READY status and declared resources; no automatic assignment, admission or claim occurs. Independently verify remote baseline, actual upstream changes, scope, semantic independence, hardware and provider capacity before acting. A worker must use the existing separate signed claim path with fresh authority, task version, access, dependency and reservation checks. The report cannot reserve a slot.
5. If the report is incomplete, blocked or stale, resolve the underlying issue or use the existing Owner/worker screens. Do not create another task or issue a fresh request ID to bypass reconciliation.

## Central evidence and limits

Signed POST /v7/tasks/plan-batch/schedule accepts exactly agent_id, project_id, expected_master_epoch. It reuses the existing capacity query and current-Master guard, under the same leader-row transaction as claim/fence transitions, and rechecks authority before returning. It considers up to 100 unfinished project tickets ordered by updated_at and ticket ID, up to 100 project-linked agents, repository-wide reservations (up to 3000), and durable task-contract declarations (existing maximum 301 unique ticket IDs). More than 100 tasks/agents or 3000 reservations yields a truncated report with no suggestions when the declaration bound permits the report; over-bound/malformed declaration ledgers or reports over 60000 UTF-8 bytes are refused. No paging or partial dispatch is implied.

The scheduler excludes the actual node IDs of current Master and backups, including role holders not granted access to the selected project. It checks all registered agents on candidate nodes for active-ticket markers, live work leases, active task states and unresolved Git jobs across projects. This is stronger than the earlier advisory draft matching policy, but not a guarantee of hardware availability, unrecorded activity or whole-PC execution isolation. It retains the existing capacity freshness and idle-status policy.

Tickets defer when not READY, dependencies are not DONE, any declared dependency requires separate upstream-baseline proof (even when DONE), the contract declaration is legacy/unknown, a previous lease is unrevoked, a worker is still bound, a provider attempt is open, a Git job or frozen QA/candidate artifact exists, or a repository path/contract reservation overlaps. Among remaining tickets it considers oldest updated ticket first (ticket ID tie-break), orders candidate agents by exact agent ID, excludes mutually overlapping path/contract suggestions and uses at most one per observed PC. This is a deterministic greedy review wave, not optimal throughput, automatic dispatch or semantic safety. Risk/Owner approval still follows the existing admission lifecycle; the scheduler does not mint approvals.

Recovery routes are deliberately conservative. RECONCILIATION_REQUIRED always needs Owner review; report prior lease, provider-session, separate Git and independent QA barriers if present. If none of those are observed, remote and worktree Owner review is still required. TEST_FAILED remains existing-worker failure review; CLAIMED/RUNNING/CHECKPOINTED with missing or expired live lease requires lease review. No recovery action, reset, external side-effect replay or automatic reassignment is performed. Existing failover/Owner/Git/QA protocols are not weakened.

Electron MAIN uses the fixed OS-vault signed endpoint, fresh signed cluster state, bounded no-redirect HTTPS response and exact response identity/field/count/blocker validation. The renderer shows an advisory snapshot and clears it on selection/draft change, unavailable local status, changed Master/epoch/phase, or expiry (60 seconds since receipt, checked by existing status refresh). The Central observation can become stale sooner. No background polling of the schedule, provider call or new dependency.

## Verification

Prior exact HEAD 2859809017737d0a873404aeda2984df6ed39868 passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46524163710) and [dependency integrity](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46524163500), including bounded contract hints and remote baseline fixtures. Live remote baseline still needs the dedicated Owner token.

New source CODED / EXACT-HEAD CI PENDING. Registered pure policy/strict Desktop client, actual renderer DOM-model and disposable MySQL route cases cover empty/large backlog, mixed lifecycle/dependency/approval states, whole-node exclusions, repository and wave conflicts, recovery classification, truncation, malformed/stale reports, signed project/epoch/foreign Master fences, and unchanged task/lease/reservation/event evidence. No actual production dispatch, physical multi-PC test, staging deployment or Owner credential used. G0–G7 HOLD.

Remaining: explicit durable Owner-authorized scheduling/assignment protocol, fresh claim-time verification, safe cross-task integration baseline and combined independent QA, recovery during takeover, durable backlog journal, full semantic resolution, provider and hardware measurements, physical acceptance, staging and production signing.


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
