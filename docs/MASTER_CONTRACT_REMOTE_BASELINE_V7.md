# Master contract hints and independent remote baseline — V7 alpha

## Contract review

In the existing Desktop Master planner, inspect the trusted local repository and prepare a valid 2–10-task draft. Select **Inspect local AST import and contract hints (no AI or network Git)**. This runs against immutable local Git blobs at the inspected tracking ref, not dirty working-tree content. Existing file, byte and import budgets remain: 12 sampled files, 16 KiB per file, 1 MiB tree listing, 128 import occurrences/file, 40 import hints. Contract scan adds at most 128 recognized or unknown occurrences/file and 40 cross-task groups.

The syntax-only scanner recognizes:
- Literal root-relative paths in fetch calls and conventional app/router HTTP method calls.
- Simple literal SQL leading-table patterns for conventional db/pool/connection/conn/c query/execute calls.
- Literal event names in conventional emitter/bus/events/eventBus calls.
- TypeScript interface/type alias declarations and simple named type references.

Exact names are fingerprinted with SHA-256; the report shows possible common fingerprints, roles, task IDs and source paths, not original literal values or source contents. Fingerprints are not anonymization: a predictable value can be guessed and hashed. Paths and identifiers are sensitive; do not send the report externally without review. Unknown syntax, parse failure, oversized blobs, incomplete sampling and group truncation are explicit. The scanner does not type-check, bind symbols, verify runtime receivers, resolve router mounts, compare HTTP methods, evaluate computed paths, infer SQL semantics or prove actual contract identity. Same-named types, shared utility calls and shadowed receiver names can cause false positives; aliases, unrecognized receivers, generated code, complex queries and dynamic values can cause omissions. No absence-of-conflict proof is claimed. No contract keys or dependency edges are generated or modified. Manually inspect relevant source and declare reviewed shared keys or dependencies before the normal Central preview. No AI provider invocation or network Git call is made by this source scan.

## Independent remote baseline observation

The Owner may optionally provision a separate, least-privilege GitHub fine-grained token with Contents read access for the registered target repositories only. Set SUTRADHAR_GITHUB_BASELINE_READ_TOKEN **only on Central**, using the protected deployment secret configuration; never place it in Desktop, a task, a manifest or a log. Blank disables the endpoint. No fallback to publishing, PR or other credentials. Token scope is an Owner configuration responsibility; code uses read-only GET requests but cannot independently attest the token's permissions.

1. On an approved Desktop PC, choose the current Master and an active registered project. Inspect the trusted local Git checkout as usual.
2. Select **Compare local baseline with GitHub via Central**. This is a separate explicit read operation. The fixed signed POST /v7/tasks/plan-batch/remote-baseline carries agent_id, expected_master_epoch, project_id, baseline_sha and tree_sha only. It does not send the local path or credentials.
3. Central checks current Master authority, project identity and version, obtains the registered repository/base branch from MySQL, then releases the DB transaction before network reads. It uses the fixed GitHub API origin and bounded no-redirect transport, reads the exact refs/heads/<base> before and after reading the exact commit's tree, and compares both to the submitted local SHA/tree. Invalid/moved refs, mismatched tree, missing credential, remote failure, stale epoch or changed project fail closed. Central rechecks authority and registry after network I/O; the observation is time-bounded.
4. Electron MAIN rechecks the signed project and immutable local tracking ref before and after the remote operation; stale local observations are refused. The renderer checks the exact identity/SHAs, clears the result on project/local baseline changes, and expires the visible observation based on the current heartbeat/epoch and 60-second display window (checked during existing status refresh). No local Git fetch, checkout or rebase is performed.
5. A match means the inspected local commit and tree agreed with the observed remote tip during the check. It is not continuous freshness, proof of upstream task changes, proof of semantic independence, or admission/lease authority. Remote may move immediately after the last read; even movement away and back cannot be detected. Existing Central admission and worker claim rules remain unchanged; Git publication and QA still require their independent verification. Do not treat the result as permission to run tasks.

## Verification

Prior exact HEAD e52f4720b9717f1c56c27b9bdfe940c308426b96 passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46521752758) and [dependency integrity](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46521751817), including structured requirements and native import.

New source is CODED / EXACT-HEAD CI PENDING. New pure syntax and immutable repository fixtures, mocked GitHub API/transport checks, signed endpoint refusal tests in disposable MySQL, and renderer identity/expiry/no-authority tests are registered. No actual Owner credential, remote GitHub baseline request against a live target, Hostinger deployment or physical PC test performed. No schema migration or npm dependency. G0–G7 HOLD. Full project-aware semantic/contract resolution, autonomous decomposition, authorized scheduling, combined integration QA, provider/hardware capacity and persistent backlog/recovery remain open.
