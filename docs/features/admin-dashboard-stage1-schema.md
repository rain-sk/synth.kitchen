# Admin dashboard — stage 1: event + counter schema

Status: schema landed (migration `1797426696214-AddAnalyticsAndErrorEvents`, entities
`AnalyticsEvent` / `ErrorEvent`, shared contract `synth.kitchen-shared` analytics types).
No ingest path exists yet — that is stage 2 (board tasks 275/276). Umbrella spec: board task 273.

## Design contract (settled 2026-11-27, Rain)

Coarse aggregates only — no patch content, no PII, no per-user drill-down in any event.
No rollup tables: every bucket is computed live over indexes; add a rollup only when a
dashboard query is MEASURED slow.

### `analytics_event` (append-only)

| column | type | notes |
| --- | --- | --- |
| id | bigserial PK | |
| ts | timestamptz, default now() | |
| visitorId | uuid NOT NULL | client-minted v4, format-validated on ingest (`ANALYTICS_VISITOR_ID_V4`) |
| userId | uuid NULL, FK → user ON DELETE SET NULL | events outlive account removal |
| type | text, CHECK over the 9 contract values | `ANALYTICS_EVENT_TYPES` in shared |
| patchId | uuid NULL | |
| meta | jsonb NULL | keys restricted to page/referrer/device/browser (`ANALYTICS_META_KEYS`); validated on ingest, no free text |

Indexes: `(type, ts)` per contract, plus `(visitorId, ts)` — the pre-signup story join
(`visitor_identified` → that visitor's earlier events) is a visitorId-scoped range scan;
without the index it is a seq scan over the whole table.

Visitor identity is EVENT-SOURCED: no visitor registry table. firstSeen/lastSeen =
MIN/MAX(ts) over the visitor's events. Signup emits `visitor_identified{userId}` — that
event IS the kept server-side UUID→account mapping (the client UUID is wiped at signup,
the mapping stays; behavioral metadata only).

### `error_event`

`ts, method, route, statusCode, message` — NO identity columns at all, so "no user
attribution" is a schema fact, not a convention. `message` is truncated at ingest
(stage 2), never raw stack dumps with user data. Index `(ts)` for windowed rates.

### `user` additions

`lastActiveAt` (middleware touch), `suspendedAt` (non-null = login refused, reversible),
`deletedAt` (soft delete) — all nullable timestamps. Behavior for these columns lands in
stage 3 (board tasks 277/278); stage 1 is schema only.

`patch` gets NO views counter: views are queries over `analytics_event`, never an atomic
UPDATE on the hot patch-read path. Save-rate stats need no new machinery: one
`saved_patch_state` row per save with `createdAt` already exists.

## Stat → producing event / query map (acceptance gate for task 273)

### 1. Traffic + funnel
| stat | source |
| --- | --- |
| visits / page views | `COUNT` where `type='page_view'`, windowed on ts |
| editor views | `type='editor_view'` |
| unique visitors | `COUNT(DISTINCT "visitorId")` per window |
| anonymous save-gate hits | `type='gate_hit'` (client ping when an anon tries to save) |
| traffic sources | `meta->>'referrer'` GROUP BY |
| device / browser split | `meta->>'device'`, `meta->>'browser'` (parsed from UA at ingest) |
| funnel visits→editor→signup→first save | per-visitorId stage flags: page_view → editor_view → visitor_identified → patch_save; funnel = count of visitors reaching each stage in window |
| pre-signup story | userId → its `visitor_identified` row → visitorId → that visitor's events with ts < signup ts |

### 2. Users
| stat | source |
| --- | --- |
| total registered | `COUNT("user") WHERE "deletedAt" IS NULL` |
| new registrations | `"user"."createdAt"` windowed (caveat: pre-2026-11-18 accounts carry migration time) |
| DAU / WAU / MAU | `COUNT(DISTINCT "userId")` over analytics_event, ts in window, `"userId" IS NOT NULL`, type IN (page_view, editor_view, patch_load, patch_save, patch_fork) — matches spec "visited dashboard, loaded/saved a patch, or saved an edit/fork" |
| dormant 30/60/90 tiles | `"lastActiveAt"` (or MAX event ts) older than N days, deletedAt IS NULL |
| unverified | `verified = false AND "deletedAt" IS NULL` |
| deleted | `"deletedAt" IS NOT NULL` |

### 3. Patches
| stat | source |
| --- | --- |
| totals | `COUNT("patch")` (optionally split by public) |
| saves per hour/day/week/month/year | `saved_patch_state."createdAt"` bucketed with `date_trunc` |
| public views per patch | `type='patch_view'` GROUP BY patchId |
| top patches by views / forks | patch_view / patch_fork counts GROUP BY patchId ORDER BY count |
| complexity distribution | module count = jsonb object length of `state->'modules'`; size = `length(state::text)` — aggregate-only reads of saved state, no content surfaced |

### 4. Health
| stat | source |
| --- | --- |
| top error types | `error_event` GROUP BY statusCode, route |
| error rate | error_event count over window ÷ request count — **open gap:** no total-request counter exists; options are a request-count column on analytics ingest or a lightweight request_log; decide at stage 3 (277) |
| latency p50/p95 per endpoint | **open gap:** nothing records duration anywhere in the settled schema; needs a timing field (stage 3 decision) |
| deploy status / version / last deploy | `app_info` table + Coolify deploy queue on the coolify box (outside app DB); surface via admin API, not schema |
| DB size + growth trend | `pg_database_size` answers size now; **open gap:** trend needs periodic sampling (cron snapshot or tiny metrics table) — stage 3 decision |

## Open items (flagged, not silently expanded)

1. Latency measurement and the error-rate denominator need a mechanism decision (277).
2. DB growth trend needs a sampling mechanism (277).
3. Retention policy for analytics_event is undefined; append-only growth is unbounded.
   Pruning proposal (e.g. drop raw events after N months, keep none vs. partial rollup)
   needs a Rain decision before ingest ships at scale (275).

## Ingest contract (stage 2 implements against this)

- Client mints a v4 UUID once, persists in localStorage (`synth.kitchen:visitor`); wiped client-side at signup.
- **Known undercount:** ad blockers (uBlock origin verified on staging browser, 2026-12-16) block the ingest POST; failures are swallowed by contract, so counts are a lower bound. Stage 3 reads must carry this caveat.
- Every event POST carries visitorId + type + optional patchId/meta; server validates
  type against `ANALYTICS_EVENT_TYPES`, visitorId against `ANALYTICS_VISITOR_ID_V4`,
  meta keys against `ANALYTICS_META_KEYS` — reject anything else (fail closed, no
  silent drop-then-accept). `visitor_identified` is SERVER-ONLY: ingest rejects it from
  clients. Per-IP rate limit on ingest (120/h).
- Authenticated requests additionally stamp userId; signup emits `visitor_identified`.
- Anonymous events never carry patch content; patchId references only.

### Emit map (stage 2 client hooks)

| event | emitted when |
| --- | --- |
| session_start | first page load per browser session (sessionStorage guard) |
| page_view | route pathname change (wouter location) |
| editor_view | reserved — the /patch route load currently reports patch_view; wire if the funnel needs the distinction |
| gate_hit | anonymous visitor clicks save-to-cloud (the funnel's key number) |
| patch_view | any visitor's editor resolves a saved patch (public views metric, patchId = viewed patch) |
| patch_load | same load, additionally when a JWT is present (registered-user DAU signal) |
| patch_save | save-to-cloud success (patchId omitted on a brand-new patch's first save) |
| patch_fork | fork success (patchId = the SOURCE patch, so top-patches-by-forks counts forks received) |
| visitor_identified | server only, on verify-code success carrying a valid visitorId |

patch_view/patch_load double-fire for logged-in users by design: different metrics
(public views vs registered activity), not duplicates of one number.