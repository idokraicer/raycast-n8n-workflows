# Execution Input-Data Search — Design

Date: 2026-05-18

## Goal

Let the user search a single workflow's executions by their **payload data**, not
just visible metadata. Scoped to the per-workflow `ExecutionsView` (opened with
Tab from a workflow item) — the instance-wide `search-executions` command is left
unchanged.

## Background

- `/api/v1/executions` returns metadata only (`RawExecution`: id, status, mode,
  timestamps, workflowId). No payload.
- Payload comes via `includeData=true` on `/executions` or `/executions/{id}`.
- The API has **no partial fetch** — `includeData=true` returns the entire
  `data` blob (every node's input + output). "Trigger payload" vs "all data"
  therefore costs the same to fetch; the choice only narrows what is searched
  locally.
- Blob size per execution ranges from ~5 KB (webhook + a few calls) to several
  MB (loops, large HTTP/DB responses).

## Query syntax

`ExecutionsView` sets `filtering={false}` and parses the search bar via
`onSearchTextChange`. A leading prefix character selects the search mode:

| Input        | Mode       | Matches                                  |
| ------------ | ---------- | ---------------------------------------- |
| `foo`        | `metadata` | timestamp / mode / status label          |
| `>foo`       | `trigger`  | trigger node's json (`triggerText`)      |
| `@foo`       | `all`      | all nodes' json keys + values (`dataText`)|

- Term = input with the prefix and surrounding whitespace stripped, lowercased.
- Empty term after a prefix → no filter (show all), so the list does not blank
  while the user is mid-type.
- Prefix characters (`>`, `@`) are named constants, easy to change later.

## Memory strategy

Raycast extensions run under tight memory limits. The main risk is the
**transient `JSON.parse` spike**, not retained memory.

- **Per-execution hydration, bounded concurrency.** Metadata pagination stays
  as-is (`/executions`, 100/page, cheap). Each loaded execution's data is
  hydrated individually via `/executions/{id}?includeData=true`, at most
  `HYDRATE_CONCURRENCY` (5) in flight. Transient parse peak ≈ 5 × one blob.
  From the user's view this is still lazy-per-page: as each metadata page
  loads, its executions hydrate.
- **Extract-and-discard.** The raw blob never enters React state or any cache.
  Inside the fetch callback it is walked once into two short normalized strings,
  then dropped (GC'd):
  - `triggerText` — trigger node json, lowercased (small, always kept whole).
  - `dataText` — all json keys + values, lowercased, capped at `MAX_DATA_TEXT`
    (48 KB), truncated beyond.
- **Bounded retention.** Hydrated `ExecutionSearchRecord`s live in a
  component-level `Map<id, record>` (ref-backed state), never in
  `useCachedPromise`'s persisted LocalStorage. A `MAX_HYDRATED` (200)
  sliding-window cap evicts oldest records as a backstop.

**Accepted trade-off:** a match inside a payload past 48 KB, or in an execution
evicted past the 200-record window, is missed. Acceptable for an interactive
filter; both limits are named constants. Flagged as "perhaps change later".

## Trigger-node identification

Execution `runData` is keyed by node *name* with no trigger marker, and
`WorkflowRow` does not carry node definitions. The trigger is identified from
the execution blob alone: the entry node's first run has a `null`/empty
`source`. `extractTriggerText` picks that node; fallback is the first key of
`runData`. No catalog change needed.

## Components & files

- **`src/api/endpoints.ts`** — add `fetchExecutionData(client, id)` →
  `GET /executions/{id}?includeData=true`.
- **`src/api/types.ts`** — add `RawExecutionDetail` (execution + optional
  `data: unknown`) and `ExecutionSearchRecord` (`{ id, triggerText, dataText }`).
- **`src/utils/execution-search.ts`** (new) — pure, no I/O, unit-tested:
  - `parseExecutionQuery(raw)` → `{ mode, term }`.
  - `extractTriggerText(data)` → normalized capped string.
  - `extractDataText(data)` → normalized capped string (recursive primitive
    walk with a running length budget; stops at `MAX_DATA_TEXT`).
  - `matchesQuery(record, metaText, query)` → boolean.
- **`src/hooks/use-execution-data.ts`** (new) — `useExecutionData(ids)`:
  hydrates ids not yet seen with bounded concurrency, extract-and-discard,
  stores `Map<id, ExecutionSearchRecord>` in ref-backed state, enforces
  `MAX_HYDRATED`. Returns `{ records, hydratingCount }`. Per-execution fetch
  failure is swallowed (that execution stays unsearchable, logged).
- **`src/hooks/use-execution-list.ts`** — unchanged.
- **`src/components/executions-view.tsx`** — `filtering={false}`, parse query,
  feed loaded ids to `useExecutionData`, filter the list, show a subtle
  "hydrating N…" hint when a data-mode query is active and some loaded
  executions are not yet hydrated.
- **`src/search-executions.tsx`** — unchanged (instance-wide; out of scope).

## Constants

- `MAX_DATA_TEXT = 48 * 1024`
- `MAX_HYDRATED = 200`
- `HYDRATE_CONCURRENCY = 5`
- `TRIGGER_PREFIX = ">"`, `ALL_PREFIX = "@"`

## Testing

Vitest, colocated `*.test.ts`:
- `parseExecutionQuery` — each prefix, no prefix, empty term, whitespace.
- `extractTriggerText` / `extractDataText` — nested json, cap enforcement,
  missing/empty runData, trigger fallback to first key.
- `matchesQuery` — metadata vs trigger vs all modes.

## Error handling

- A failed `/executions/{id}` hydrate is caught per-execution and logged; the
  list and other executions are unaffected.
- `429` retries are already handled by `N8nClient`.
