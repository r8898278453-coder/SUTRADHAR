# Master requirements-to-task compiler — V7 alpha

## Scope and trust boundary

Expand explicitly authored requirement work units into 2–100 exact task declarations, preserving acceptance-criterion traceability and explicit dependency intent. This is deterministic local compilation, not autonomous interpretation of free-text requirements, code generation, semantic discovery or verified QA. No new database schema, AI provider request, token consumption by an AI provider, network Git action, task creation/admission, scheduling or lease authority. Central remains authoritative. G0–G7 HOLD.

The compiler does not create missing requirements, infer write paths, infer contract keys, write code, invent dependency order or determine whether an acceptance criterion is good enough. Every input work unit becomes exactly one draft task. A criterion may be linked to more than one work unit; every declared requirement criterion must be linked to at least one unit. Coverage means declared links, not passed tests or complete requirements. An unresolved declared conflict remains an explicit review blocker. Owner approval and full Central validation remain separate.

## Author the input

Copy [the illustrative template](examples/master-requirements.example.json) to a trusted private local folder and edit the copy. The placeholder baseline and paths are not real project evidence. Keep the exact project baseline, plan namespace, requirement/unit identifiers, description, scope and tests under independent human review; do not include secrets, transcripts or credentials. The file must be strict UTF-8 JSON (maximum 524288 bytes; duplicate decoded object keys and nesting over 32 are denied). Both existing bulk readers also reject ambiguous duplicate keys.

Exact envelope:

- schema: SUTRADHAR_REQUIREMENTS_V1.
- plan_namespace: stable 3–32 character lowercase alphanumeric/underscore/hyphen namespace, beginning alphanumeric. Use a distinct reviewed namespace for a distinct plan, not as a way to bypass existing Central receipts or duplicate-intent checks.
- baseline_sha: one exact 40-character lowercase Git commit SHA, independently reviewed.
- requirements: 1–100 nonempty requirement records, with 2–100 work units in total.

Requirement record: requirement_id, title, criteria (1–30 objects containing criterion_id and text), depends_on_requirements (0–30 exact requirement IDs), units (nonempty). Requirement, unit and criterion IDs use 1–40 lowercase alphanumeric/underscore/hyphen characters, beginning alphanumeric; unique in their defined scope. Each criterion has nonblank text up to 500 characters. Every criterion must appear in a work unit's criterion_ids.

Unit record: unit_id, title, description, risk (LOW/MEDIUM/HIGH/CORE), write_scopes (1–30 exact reviewed paths), criterion_ids (1–30 exact criterion IDs within its requirement), depends_on_units (0–30 exact requirement_id/unit_id references), external_ticket_ids (0–30 already-known Central ticket IDs), contract_keys (0–12 explicit shared contract declarations). Titles max 220 characters; descriptions max 10000; normal task scope and contract rules apply. Lists must be explicit, including empty lists. No unrecognized fields, aliases, cycles, missing references, self dependencies or uncovered criteria. A requirement prerequisite expands to every work unit in that prerequisite requirement; combined internal and external dependencies must remain at or below 30, otherwise compilation refuses without truncation. Rework overly broad dependencies using exact units, not an invented ordering.

Task IDs are deterministic from namespace and exact requirement/unit IDs: ticket_<namespace>_<first 32 hex SHA-256 characters of the serialized namespace/reference pair>. Branch is ai/<ticket_id>. IDs do not change just because text or baseline changes; this is intentional stable identity, NOT permission to reuse an admitted ID or modify an immutable ticket. Reconcile prior admissions; never change a namespace/request ID to bypass a receipt. Compiler verifies no generated ID collision or external dependency alias. Central still checks actual project uniqueness and branch reservations.

## Desktop workflow (no CLI needed)

1. Enroll an approved packaged Windows PC and select the current Master and exact active project. Inspect the trusted local Git checkout. No remote fetch is performed.
2. Expand **Review local requirements or bulk backlog (2–100 tasks)** and select **Inspect requirements or bulk declarations file**. Choose the trusted requirements JSON. The existing native chooser/read checks apply; no renderer-supplied arbitrary file path.
3. Read the requirement count, criterion count, trace from requirement/unit/criterion IDs to generated tickets, dependency waves, review groups, conflicts and blockers. The report omits requirement titles, descriptions and criterion text, but identifiers and paths can still be sensitive. Exact source file digest, generated manifest digest and requirements-review digest bind review and selection.
4. Choose one eligible group and explicitly confirm local-draft replacement. The original source file is reread and compilation is repeated; any raw file change, different generated manifest, stale local baseline, Master/epoch change or unresolved admission blocks selection. A group must satisfy existing 2–10-task and 64 KiB draft limits, with no isolated risk, unresolved conflict, external dependency or upstream baseline blocker. Single-task groups and downstream work require separate review. No tasks are admitted.
5. Review every original title, scope, acceptance criterion, dependency and risk in the loaded draft. Obtain fresh source/AST review, independent remote baseline proof, fresh Central preview and required Owner approvals through the ordinary workflow. Review dependent work again after upstream merge; DONE does not prove a baseline contains upstream changes. No automatic rebase, source execution or dispatch.

The input file remains unchanged and no new file is written by Desktop. This is not a persistent backlog journal.

## Developer CLI

From a trusted SUTRADHAR source checkout with reviewed dependencies installed, use a shell supporting input redirection (Windows Command Prompt is suitable):

```sh
npm run --silent ops:master-requirements < requirements.json > requirements-review.json
npm run --silent ops:master-requirements -- --emit-manifest EXACT_64_HEX_REVIEW_SHA256 < requirements.json > backlog.json
npm run --silent ops:master-bulk-review < backlog.json > bulk-review.json
```

The default output is advisory metadata. Explicit emission requires the exact reviewed review_sha256 and recomputes the entire input and output. Canonical requirement/unit/criterion record order and explicit prerequisite order do not affect digest; exact content, work-unit criterion link order, scopes, baseline and namespace do. The emitted compact manifest uses existing SUTRADHAR_BULK_DECLARATIONS_V1 schema; size including newline <=524288 bytes. It contains full task descriptions/criteria and is sensitive. The script itself only reads bounded stdin and writes stdout/stderr; redirection can overwrite a file, so choose new private filenames. Digests are local integrity bindings, not signatures, remote freshness or admission proof.

## Verification

Prior exact HEAD 1c1db1d0b701b3aa3c517094440e3563746c252b passed [application CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46520151463) and [dependency integrity CI](https://github.com/r8898278453-coder/SUTRADHAR/actions/runs/46520151432), including capacity UI, advisory matching, disposable MySQL route acceptance and Windows unsigned installer smoke.

New implementation CODED / EXACT-HEAD CI PENDING. New suite tests 2–100 tasks (including 50/100), coverage/traceability, stable IDs, explicit dependency expansion, limits, malformed input/duplicates, stale digest, real CLI process, native file import and renderer binding. Run node --test tests/master_requirements.test.cjs and npm run test:desktop, or registered CI suites. No physical Windows acceptance, staging deployment, provider use or release approval. Autonomous intelligent decomposition, full semantic/contract discovery, remote Git proof, authorized scheduling, combined integration QA, persistent backlog and durable recovery remain open. Tests do not count as completed development tasks.
