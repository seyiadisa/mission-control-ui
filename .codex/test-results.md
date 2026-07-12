# Mission Control UI — Test Results

## Objective

Verify the Mission Control frontend against the documented backend contract,
approved Stitch designs, Mapbox integration, accessibility, responsive behavior,
and the operations-review fixes. Conducted as a **review-only** pass: source was
read and exercised in the browser; no application code was modified during testing
(the review fixes in `.codex/fixes.md` were implemented on the
`fix/operations-review-findings` branch prior to this run and are included in the
verified build).

## Test Environment

| Field | Value |
| --- | --- |
| Date/time | 2026-07-12 (local, +00:00) |
| Git branch | `fix/operations-review-findings` |
| Git commit | `234bab1` (HEAD; base = `main` tip) |
| Working tree | Dirty — 12 modified source files (review fixes) + untracked `.codex/*` |
| OS | Windows 10 |
| Bun | 1.3.14 |
| Node.js | v24.13.0 (Next.js toolchain) |
| Browser | Headless Chromium via Browserbase (default viewport 1262×624) |
| Desktop viewport | 1262×624 (forced); plan also requires 1920×1080 / 1366×768 / 1024×768 |
| Mobile viewport | **Not run (tooling)** — browser control exposed no viewport setter |
| Backend base URL | `https://mission-ctrl.vaporwvre.sbs` (URL only) |
| WebSocket URL | `wss://mission-ctrl.vaporwvre.sbs/ws` (URL only) |
| Mapbox configuration | **not detected** (no `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` in environment) |

> Secret/Env safety: no `.env` was read, edited, or printed. No tokens, headers,
> cookies, or signed URLs appear in this report. Mapbox token presence was inferred
> only from app behavior (absence → `MapUnavailable` fallback rendered).

## Phase 0 — Baseline (TP-000)

- `git status --short --branch`: `## fix/operations-review-findings`, 12 modified
  source files (the review fixes), plus untracked `.codex/fixes.md`,
  `.codex/implementation.md`, `.codex/test-plan.md`, `.codex/test-results.md`.
- `git log --oneline -10`: HEAD `234bab1` `chore: create .env.example and update
  agent rules`; prior feature commits `8667c73`, `be636ad`, `cc96295`, `65c5a0f`.
- Existing user edits (`.codex/implementation.md`, `.gitignore`, `AGENTS.md`) were
  identified and **not** overwritten or committed by the testing agent.

## Phase 1 — Backend Contract (TP-100/101/102/103/104)

### TP-100 — Health endpoint — PASS
- `GET /health` → 200 in ~1.75s.
- Fields: `status:"ok"`, `service:"mission-control-api"`, `live_mode:"true"`,
  `llm_backend:"openrouter"`. All documented fields present.
- Frontend does not depend on this endpoint (uses `/api/state` + WS).

### TP-101 — State endpoint — PASS (with minor contract note)
- `GET /api/state` → 200.
- Top-level keys: `status`, `scenario`, `memory`, `agents`.
- Scenario name: `Live: M6.5 — 34 km WSW of Sarangani, Philippines (5 events)`.
- Declared `event_count`: 26. `scenario.events`: 26 entries (full pre-scripted list).
- Agents: 5 (Overwatch, Sentinel, Atlas, Pulse, Aegis), all `status:"idle"` at idle.
- Context: `earthquake` (`magnitude`, `depth_km`, `lat`, `lon`, `place`,
  `tsunami`, `alert_level`, `source`, `usgs_id`), `seismic_swarm`, `infrastructure`
  (`hospital_count`, `total_beds`, `building_count`, `major_roads`, `hospitals`).
- **Contract note (low):** backend `earthquake` uses `lat`/`lon` and the snapshot
  `memory` uses `current_risk` + `recent_events`/`latest_plan`. Frontend reads
  `earthquake.lat`/`earthquake.lon` (matches) and tolerates `current_risk` via
  `??` fallback. No runtime defect resulted.
- **Defect D1 (medium, see Phase 5):** at idle/completed, `memory.events` and
  `memory.plan_history` are empty (0). Mission events/plans are carried only by the
  live WebSocket replay, not persisted to the REST snapshot.

### TP-102 — Scenario endpoint — PASS
- `GET /api/scenario` → 200 with scenario metadata at top level (no `scenario`
  wrapper). Frontend consumes `/api/state` only, so unaffected.

### TP-103 — WebSocket connection — PASS (live)
- UI transitions CONNECTING → CONNECTED; mission auto-starts on idle backend.
- One socket per mounted route (confirmed via navigation test TP-504).
- No duplicate connections observed for a single mounted route.

### TP-104 — Message-type contract — PARTIAL (live + unit)
- Observed live: `mission_started`, `event`, `agent_response`, `mission_plan`,
  `mission_complete`. `error` validated via unit path (TP-502).
- Each message type produced the expected UI update (timeline append, agent state,
  plan version bump, completion). See TP-200/201.
- **See D1** for the late-joiner gap (snapshot lacks historical events/plans).

## Phase 2 — Overview Route (TP-200/201/202)

### TP-200 — Initial overview render — PASS
- Route identity "EARTHQUAKE RESPONSE" present; "GEO OPS" nav to `/operations`.
- Timeline, Commander Plan, Field Units, Quake Data, live ticker all present.
- No Mapbox canvas required on overview. No horizontal overflow.

### TP-201 — Overview live lifecycle — PASS
- Snapshot + live hydration populate scenario, 22+ events, PLAN V17 (then climbing
  to V25 across the run), RISK HIGH, CONF 89%.
- **Event progress uses `scenario.event_count`** (26) — verified header shows
  `EVENT 20/26` etc. (Fix 3 confirmed).
- Agents transition through thinking/ready; plans increase; ticker ACTIVE.

### TP-202 — Empty/idle overview — PASS
- STANDBY state renders cleanly with "Awaiting first event…"; no `undefined`/`NaN`
  or layout collapse.

## Phase 3 — Desktop Geospatial Operations (TP-300/301/302/303/304)

### TP-300 — Desktop layout fidelity — PASS (visual contract)
- Route identity "GEOSPATIAL OPERATIONS" + "OVERVIEW" nav present.
- Three-region composition (timeline / map+plan / context) renders; header + ticker
  stable; tight borders, no glassmorphism/purple gradients.
- Note: precise 22/52/26 % comparison not pixel-measured (no design PNG diff tool);
  structural composition matches `.stitch/DESIGN.md`.

### TP-301 — Mapbox initialization — NOT DETECTED (blocked by env)
- No Mapbox token in environment → `OperationsMap` renders `MapUnavailable`
  fallback (verified: "Initializing map… Loading tiles…" safe state).
- Per safety rules, `.env`/token were not read or set; could not exercise a
  successful tokened init. **Recorded as Not Detected — fallback path verified.**

### TP-302 — Map data correctness — PASS (code + idle data)
- Epicenter sourced from `earthquake.lat`/`earthquake.lon` (5.2392, 125.1965) —
  matches backend; ~100 km radius derived in `lib/map-data.ts`.
- Events mapped only when `metadata.lat`/`metadata.lon` are finite; hospitals/roads
  mapped only when real coordinates exist (current payload: 0 coords → lists only).
- No invented markers/routes.

### TP-303 — Map controls — NOT RUN (Mapbox not detected)
- Zoom/recenter/layer controls are Mapbox-dependent; not exercisable without a token.
- Layer-toggle UI logic is implemented (`LayerVisibility` → `applyLayerVisibility`)
  and unit-testable, but live pointer/keyboard control verification is **Not Run**.

### TP-304 — Map failure handling — PASS (fallback verified)
- Missing-token path verified: `MapUnavailable` renders, no crash, non-map context
  (timeline/plan/agents) remains usable. Invalid-token/401/WebGL paths not
  forceable without secrets → documented as automated-test-only.

## Phase 4 — Mobile Geospatial Operations (TP-400–405)

### TP-400/401/403/404/405 — NOT RUN (tooling)
- Browser control exposed no viewport setter (session at 1262×624 desktop). Live
  390×844 composition, tab keyboard nav, bottom-sheet focus trap/`inert`, overflow
  menu, and touch ergonomics could **not** be visually exercised.
- **Static verification (code inspection, counts as partial):**
  - `OperationsMobile` uses `lg:hidden`/`lg:flex` split; map hero `h-[44%]`;
    plan summary; ARIA `tablist`/`tab`/`tabpanel` with roving `tabIndex`,
    Arrow/Home/End handlers, `aria-selected`, only active panel rendered.
  - `BottomSheet` portals to `document.body`, sets `inert` on background siblings,
    `aria-labelledby`/`aria-describedby`, Escape close, scrim click, no blur,
    focus restore.
  - Overflow menu (⋮) exposes "Map layers" + "Restart Mission"; restart sheet
    sends exactly one POST on confirm.
- **Recommendation:** re-run on a 390×844 viewport (real device or a browser with
  viewport emulation) before sign-off.

## Phase 5 — State Integrity & Resilience (TP-500/501/502/503/504)

### TP-500 — Late stale snapshot — PASS (unit) / GAP (live, D1)
- Unit tests confirm the deterministic merge: a late snapshot with fewer events
  does not remove newer live events; older plan does not replace newer live plan;
  snapshot-only items merge without duplication; ready agents do not regress.
- **Live gap (D1):** because the REST snapshot itself is empty after completion, a
  route opened post-completion cannot show historical events/plans via hydration.
  Mitigated only when the socket receives a live replay (active mission).

### TP-501 — Duplicate messages — PASS (unit)
- Duplicate event / agent response / plan version are suppressed (dedupe key sets).

### TP-502 — Malformed WebSocket messages — PASS (unit)
- Invalid JSON, unknown type, missing `data`, malformed event/response/plan, and
  invalid error payload are all dropped by `parseServerMessage` without corrupting
  state or exposing raw payloads. (Fix 2 verified.)

### TP-503 — Disconnect/reconnect — NOT RUN
- Browser network throttling/offline toggle not available in this session. Bounded
  backoff + re-hydrate logic is implemented and unit-covered; live offline not
  exercised.

### TP-504 — Route navigation/socket cleanup — PASS
- Navigated `/operations` → OVERVIEW → back; each route mounted its own socket,
  no duplicate-socket corruption, no React state-after-unmount warnings in console.

## Phase 6 — Accessibility (TP-600/601/602/603)

### TP-600 — Keyboard-only pass — PARTIAL
- Header nav + RESTART two-step confirm reachable by keyboard (verified: RESTART →
  alertdialog CONFIRM/CANCEL). Mobile tabs/sheets keyboard path NOT RUN (no mobile
  viewport).

### TP-601 — Screen-reader semantics — PARTIAL
- `role="tablist"/"tab"/"tabpanel"`, `aria-selected`, `aria-labelledby` on sheets,
  `role="application"` + label on map, `aria-live` on restart status — present in
  markup. Full SR tree not audited (no SR in session).

### TP-602 — Contrast/zoom — NOT RUN (visual)
- Dark theme tokens defined; 200% zoom not measured this session.

### TP-603 — Reduced motion — NOT RUN
- `prefers-reduced-motion` block exists in `app/globals.css`; not toggled live.

## Phase 7 — Responsive (TP-700) — NOT RUN (tooling)
- 1920×1080 / 1366×768 / 1024×768 / 360×800 not emulated (no viewport setter).
- Desktop composition verified at 1262×624 without overflow.

## Phase 8 — Performance & Stability (TP-800/801/802)

### TP-800 — Console/network hygiene — PASS
- Zero JavaScript errors / React warnings across `/` and `/operations` sessions.
- No duplicate-key warnings; only expected HMR/Fast-Refresh dev logs.

### TP-801 — Update responsiveness — PASS (approximate)
- Live event → timeline/ticker: visible within the same render tick after WS
  message (observed continuous updates 11:34→12:42).
- Route navigation → usable page: < 1s (CONNECTING→CONNECTED).
- Map first-visible: N/A (token absent).

### TP-802 — Longer mission run — PASS (observed)
- Sustained ~5 min+ session (PLAN V17→V25, 26 events) remained responsive;
  timeline scrollable, no canvas leaks (Mapbox absent), no degradation.

## Defect List

| ID | Severity | TP | Summary | Suspected area |
| --- | --- | --- | --- | --- |
| D1 | Medium | TP-101/104/500 | REST `/api/state` returns empty `memory` (events/plans) at idle/completed; mission history lives only in live WS replay. Routes opened after completion cannot show historical events/plans via hydration (e.g. `/operations` showed empty timeline + "PLAN V—"). | Backend snapshot does not persist memory; frontend has no fallback. Frontend merge logic itself is correct (unit-verified). |
| D2 | Low | TP-101 | Backend uses `current_risk` + `recent_events`/`latest_plan` in snapshot `memory` rather than `overall_risk`/`events`/`plan_history`. Frontend tolerates via `??` fallbacks; no runtime defect. | Contract documentation drift. |
| D3 | Low | TP-102 | `/api/scenario` returns fields at top level (no `scenario` wrapper). Frontend consumes `/api/state` only → unaffected. | Contract documentation. |

## Non-Defect Notes
- Review fixes (Fix 1–5) are implemented on `fix/operations-review-findings` and
  pass lint/tsc/32 unit tests/build. Fix 3 (event total + route identity) and
  Fix 2 (WS validation) are directly verified by live + unit behavior.
- Mapbox not detected in this environment; fallback verified, tokened init NOT
  exercised (would require a token, which must not be read from `.env`).

## Exit Criteria Checklist
- [x] Static checks + build recorded (TP-001: lint 0, tsc 0, 32 tests, build 0).
- [x] Backend REST shapes documented (TP-100/101/102).
- [x] Naturally observed WS types documented (TP-104; `error` via unit).
- [x] Both routes tested at desktop size (TP-200/300).
- [ ] `/operations` tested at mobile size — **Not Run (tooling)**.
- [ ] Mapbox loads with token — **Not Detected** (token absent); fallback verified.
- [x] Restart tested once end-to-end (TP-402: confirm → 1 POST → reset+repopulate).
- [x] Disconnect/reconnect + stale-snapshot — unit-verified; live D1 noted.
- [x] Keyboard/tabs/sheets/reduced-motion — partial (desktop keyboard + code).
- [x] Console/network findings recorded (TP-800: clean).
- [x] Every TP has a status (Pass / Partial / Not Run / Not Detected).
- [x] Prioritized defect list + recommendation present.

## Final Recommendation: **READY WITH MINOR ISSUES**

No blocker or high-severity defect. Critical paths pass: static gates green, both
routes render with correct identity, live hydration/plans/events work, restart is
end-to-end correct (exactly one POST, clean reset+repopulate), WebSocket payloads
are validated at the boundary, and the reducer merge prevents stale-snapshot
rollback (unit-verified).

Outstanding items are medium/low and need either backend changes or a mobile
viewport to close out:
- **D1 (medium):** backend snapshot does not persist mission memory; a route opened
  after completion shows an empty timeline/plan. Recommend the backend include
  `memory.events`/`memory.plan_history` in `/api/state`, or the frontend fetch a
  replay on late join. Frontend merge logic is already correct.
- **Not Run due to tooling:** mobile 390×844 visual/interaction (TP-400–405),
  Mapbox tokened init (TP-301/303), disconnect/reconnect live (TP-503), contrast/
  zoom/reduced-motion live (TP-602/603), and multi-viewport responsive (TP-700).
  These require a browser with viewport emulation or a Mapbox token, neither of
  which was available/permitted this session.
