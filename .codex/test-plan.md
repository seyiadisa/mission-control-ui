# Mission Control UI Test Plan

## Objective

Thoroughly verify the Mission Control frontend against the documented backend contract, approved Stitch designs, Mapbox integration, accessibility requirements, responsive behavior, and review fixes.

The testing agent must capture expected behavior, actual behavior, backend observations, evidence, and pass/fail results in `.codex/test-results.md`. The completed results file must be detailed enough for another reviewer to reproduce failures without re-running the entire investigation.

## Secret and Environment Safety

- **Do not open, read, print, copy, search, parse, summarize, or expose `.env` or any environment file containing real values.**
- Do not run commands that dump environment variables, such as `Get-ChildItem Env:`, `env`, `set`, `printenv`, or framework diagnostics that print configuration.
- Do not include tokens, secrets, authorization headers, signed URLs, cookies, or complete request headers in screenshots, logs, terminal output, test artifacts, or `.codex/test-results.md`.
- Do not inspect browser storage unless required for a specific test; redact sensitive values if encountered.
- It is acceptable to infer that configuration is present from app behavior, such as Mapbox tiles loading successfully.
- If configuration is missing or invalid, report only the variable name and observed behavior. Never report its value.
- Do not edit `.env` files.

## Required Reading

Before testing, read completely:

1. `AGENTS.md`
2. `.codex/implementation.md`
3. `.codex/fixes.md`
4. `.codex/HANDOFF.md`
5. `.stitch/DESIGN.md`
6. `.stitch/UI_FLOW.md`
7. `docs/overview.md`
8. `docs/architecture.md`
9. `docs/FRONTEND_INTEGRATION.md`
10. Relevant testing and runtime documentation under `node_modules/next/dist/docs/`

Also inspect the current implementation and tests without modifying them unless the user separately requests fixes.

## Scope

### In Scope

- Static validation: lint, TypeScript, tests, production build.
- `/` overview route.
- `/operations` desktop and mobile layouts.
- REST snapshot hydration.
- WebSocket lifecycle and all documented message types.
- Mission state reducer behavior.
- Mapbox rendering and controls.
- Missing/invalid geographic data handling.
- Restart behavior.
- Disconnect, reconnect, error, and stale-snapshot handling.
- Accessibility and keyboard behavior.
- Responsive layouts and visual comparison.
- Reduced motion.
- Browser console and network failures.
- Backend payload/contract observations.

### Out of Scope Unless Explicitly Authorized

- Editing production backend data.
- Destructive load testing.
- Security penetration testing.
- Token rotation or account configuration changes.
- Deployment.
- Triggering repeated restarts beyond what is needed for controlled verification.
- Modifying application code while executing the review-only test run.

## Test Environments

Record the following in `.codex/test-results.md` without exposing secrets:

| Field | Required value |
| --- | --- |
| Date/time | ISO timestamp and local timezone |
| Git branch | Current branch |
| Git commit | Full or short SHA |
| Working tree | Clean/dirty plus sanitized changed paths |
| OS | Name and version |
| Bun | Version |
| Node.js | Version used by Next.js tooling |
| Browser | Name and exact version |
| Desktop viewport | 1920 × 1080 |
| Mobile viewport | 390 × 844 |
| Additional viewport | At least 1366 × 768 and 360 × 800 |
| Backend base URL | URL only; no tokens or headers |
| WebSocket URL | URL only |
| Mapbox configuration | `present and working`, `present but failing`, or `not detected`; never show value |

## Evidence Rules

For every failed or partially passing test, record:

- Test ID.
- Exact reproduction steps.
- Expected behavior.
- Actual behavior.
- Sanitized backend request/response summary.
- Browser console error text, sanitized.
- Screenshot path or video path when visual/interactive.
- Severity: blocker, high, medium, or low.
- Suspected component/file if evidence supports it.
- Whether the issue is deterministic or intermittent.

Store screenshots and recordings under `.codex/test-artifacts/`. Do not place test evidence at the project root. Never capture secrets.

## Phase 0 — Baseline and Repository State

### TP-000: Repository state

1. Run `git status --short --branch`.
2. Run `git log --oneline --decorate -10`.
3. Record branch, commit, and existing changes.
4. Do not discard, stash, or overwrite existing changes.

Expected:

- Testing starts from a known commit.
- Existing user changes are identified and preserved.

### TP-001: Static checks

Run in this order:

```powershell
bun run lint
bunx tsc --noEmit
bun test
bun run build
```

Record for each command:

- Exit code.
- Duration.
- Pass/fail.
- Test totals.
- Sanitized warnings/errors.

Expected:

- All commands exit successfully.
- No TypeScript or ESLint errors.
- All committed tests pass.
- Production build completes without environment values being printed.

## Phase 1 — Backend Contract Documentation

Use browser network inspection or safe HTTP requests. Do not include sensitive headers. Record the actual response shape and representative sanitized values in `.codex/test-results.md`.

### TP-100: Health endpoint

Request:

```text
GET /health
```

Expected documented fields:

- HTTP 200.
- `status` is `ok`.
- `service` identifies Mission Control API.
- `live_mode` is present.
- `llm_backend` is present.

Record actual:

- Status code.
- Response time.
- Field names and sanitized scalar values.
- Missing or additional fields.
- Whether frontend behavior depends on this endpoint.

### TP-101: State endpoint

Request:

```text
GET /api/state
```

Expected top-level fields:

- `status`: `running`, `idle`, `completed`, or `error`.
- `scenario`, when a scenario exists.
- `memory`, when mission state exists.
- `agents` array.

Expected scenario fields:

- `name`
- `description`
- `agents`
- `event_count`
- `events`
- optional `context`

Expected context fields where available:

- `earthquake`: magnitude, depth, latitude, longitude, place, tsunami, source, USGS ID.
- `seismic_swarm`.
- `infrastructure`: hospital count, total beds, building count, hospitals, major roads.
- `weather`: temperature, humidity, wind, description, night state, rain, visibility, risk factors.

Record actual:

- HTTP status and latency.
- Mission status.
- Scenario name.
- Declared `event_count`.
- Number of events currently returned.
- Agent count, callsigns, and statuses.
- Memory field names.
- Current plan version and risk if present.
- Context field availability.
- Which hospital/road entries contain coordinates or geometry.
- Any contract drift, nullability, type mismatches, or unexpected fields.

Do not copy the entire raw response into the report. Summarize it and include small sanitized examples only.

### TP-102: Scenario endpoint

Request:

```text
GET /api/scenario
```

Expected:

- HTTP 200.
- Scenario metadata without requiring the full mission event history.

Record actual response shape and differences from `/api/state.scenario`.

### TP-103: WebSocket connection

Connect through the application to:

```text
wss://mission-ctrl.vaporwvre.sbs/ws
```

Expected:

- Successful WebSocket upgrade.
- UI status transitions through connecting to connected.
- If the server is idle, the demo may auto-start.
- No duplicate socket connections for one mounted route.

Record:

- Connection time.
- Number of socket connections.
- Close code/reason if disconnected.
- Message type sequence.
- Sanitized representative shape for each message type.
- Invalid or unknown message types, if any.

### TP-104: Message-type contract

Observe and document every message type:

| Type | Expected frontend behavior | Required actual evidence |
| --- | --- | --- |
| `mission_started` | Clear prior mission data, load scenario/context, set active state, seed agents | Before/after state summary and screenshot |
| `event` | Append/dedupe timeline event, update ticker/map when coordinates exist, mark only affected agents thinking | Event title, severity, affected callsigns, map behavior |
| `agent_response` | Update matching agent, show analysis/recommendation/confidence, return agent to ready/idle | Callsign, state transition, confidence display |
| `mission_plan` | Update current plan, risk, confidence, version, changed-action emphasis | Old/new version and visible plan changes |
| `mission_complete` | Show stabilized/complete state while retaining final plan and timeline | Completion screenshot and retained counts |
| `error` | Show concise error while retaining last valid state | Error banner and unchanged data evidence |

For every observed message, record:

- Timestamp received.
- Type.
- Important sanitized field names/values.
- Expected behavior.
- Actual behavior.
- Latency from message receipt to visible UI update when measurable.
- Pass/fail.

If a type is not naturally observed during the run, mark it `not observed` rather than inventing a result. Use an existing safe mock/test harness only if one is already available.

## Phase 2 — Overview Route

### TP-200: Initial overview render

Open `/` at 1920 × 1080.

Expected:

- Route identifies itself as the Earthquake Response overview/dashboard.
- Timeline, Commander plan, agents, connection/runtime/risk, and live ticker are present.
- Navigation to Geospatial Operations is available.
- No Mapbox canvas is required on overview.
- No horizontal overflow.

Record actual behavior and screenshot.

### TP-201: Overview live lifecycle

Verify:

- Snapshot data appears after load.
- Socket connection produces live updates.
- Event progress uses received events over `scenario.event_count`.
- Only affected agents enter thinking state.
- Agent responses settle correctly.
- Plan versions increase and changed actions are emphasized temporarily.
- Mission completion retains state.

### TP-202: Empty/idle overview

Expected:

- Shell remains understandable with no events or plan.
- Standby/idle state is visible.
- No `undefined`, `NaN`, empty broken cards, or layout collapse.

## Phase 3 — Desktop Geospatial Operations

### TP-300: Desktop layout fidelity

Open `/operations` at 1920 × 1080 and compare with:

- `.stitch/designs/geospatial-operations-desktop.png`
- `.stitch/DESIGN.md`

Expected:

- Geospatial Operations route identity.
- Overview navigation.
- Timeline approximately 22%, map/plan approximately 52%, context approximately 26%.
- Map is the visual hero.
- Commander plan is docked under/against the map region.
- Context and agents remain readable.
- Header and ticker remain stable.
- Tight borders/radii and no glassmorphism, purple gradients, or decorative HUD styling.

Record discrepancies by component, not only as a general visual score.

### TP-301: Mapbox initialization

Expected:

- Mapbox style loads successfully using the configured public token.
- No token value appears in logs or evidence.
- No unauthorized/forbidden network responses.
- No WebGL initialization errors.
- Map container cleans up on route navigation and does not create duplicate canvases.

Record:

- Tile/style/font request status codes in aggregate.
- Time to first visible map.
- Console warnings/errors.
- Screenshot after fully loaded.

### TP-302: Map data correctness

Expected:

- Epicenter uses `scenario.context.earthquake.lon/lat`.
- Approximately 100 km radius surrounds the epicenter.
- Events appear only when finite, valid metadata coordinates exist.
- Severity markers use correct semantic styling.
- Hospitals appear on the map only when actual coordinates exist.
- Roads appear only when real geometry exists.
- Non-spatial hospitals/roads remain in context lists.
- No invented markers or routes.

Cross-check a small sample of rendered coordinates against sanitized backend values and record the comparison.

### TP-303: Map controls

Verify with pointer and keyboard:

- Zoom in.
- Zoom out.
- Recenter.
- Layer/legend control.
- Epicenter visibility toggle.
- Radius visibility toggle.
- Event-marker visibility toggle.
- Focus indicator and accessible names.
- Controls do not move outside the viewport.

Record expected and actual result for each control.

### TP-304: Map failure handling

Without reading or editing `.env`, use an existing safe test/mocking mechanism if available to verify:

- Missing-token fallback.
- Invalid-token/401 fallback.
- Style/network failure.
- WebGL failure or initialization exception.
- Retry behavior.

Expected:

- App does not crash.
- An actionable Map Unavailable state appears.
- Non-map mission context remains usable.

If these states cannot be safely produced without changing secrets, document them as automated-test-only or not executed.

## Phase 4 — Mobile Geospatial Operations

### TP-400: Mobile layout fidelity

Open `/operations` at 390 × 844 and compare with:

- `.stitch/designs/geospatial-operations-mobile.png`

Expected:

- Compact route-specific header.
- Map hero occupies roughly 44% of initial content area.
- Plan summary follows map.
- Events/Context/Agents tabs use progressive disclosure.
- Sticky ticker respects bottom safe area.
- No compressed desktop rails or horizontal overflow.

### TP-401: Mobile navigation and overflow

Verify:

- Back/Overview action routes to `/`.
- Overflow menu opens.
- Restart Mission is reachable from overflow.
- Map Layers is reachable.
- Menus close by selection, outside click, and Escape where applicable.
- Focus returns to the trigger.

### TP-402: Mobile restart

Use one controlled restart test.

Expected:

- Opening restart confirmation sends no request.
- Dismissing sends no request.
- Confirm sends exactly one `POST /api/simulations/demo/restart`.
- Button becomes disabled/pending.
- Success or failure is visibly and accessibly announced.
- Successful restart resets and repopulates the mission through backend messages/hydration.
- Failed restart preserves current mission state.

Record:

- Request count.
- HTTP status.
- Response latency.
- UI state before, pending, and after.
- Whether the backend created a fresh mission/scenario.

### TP-403: Mobile tabs

Verify:

- Pointer/touch activation.
- Arrow Left/Right navigation.
- Home and End.
- Roving `tabIndex`.
- `aria-selected` and associated tab panel.
- Focus remains visible.
- Only the active panel is exposed/interactable.

### TP-404: Mobile bottom sheets

Verify plan, layers, and restart sheets:

- Visible title is connected with `aria-labelledby`.
- Focus moves into the sheet.
- Tab and Shift+Tab remain trapped.
- Escape closes.
- Scrim click closes when appropriate.
- Background is not interactable.
- Focus returns to exact trigger.
- No backdrop blur/glassmorphism.
- Safe-area and content scrolling work.

### TP-405: Touch ergonomics

Expected:

- Controls have practical touch targets.
- Map controls do not conflict with page scrolling.
- Bottom ticker does not cover controls/content.
- Long plan/event text remains readable.

## Phase 5 — State Integrity and Resilience

### TP-500: Late stale snapshot

Use existing unit/integration tests or a controlled request delay harness.

Scenario:

1. Begin state hydration.
2. Receive newer event and mission-plan WebSocket messages.
3. Resolve an older snapshot containing fewer events/an older plan.

Expected:

- New live event remains.
- New live plan remains current.
- Snapshot-only historical items merge without duplicates.
- Ready agents do not regress to idle.

Record before/after event counts, plan versions, and agent states.

### TP-501: Duplicate messages

Expected:

- Duplicate event is not added twice.
- Duplicate agent response does not create repeated feed/state entries.
- Duplicate plan version is not appended twice.

### TP-502: Malformed WebSocket messages

Using existing automated tests or safe local mocking, test:

- Invalid JSON.
- Unknown message type.
- Missing `data`.
- Malformed event.
- Malformed agent response.
- Malformed mission plan.
- Invalid error payload.

Expected:

- Message is ignored safely.
- UI does not crash or corrupt current state.
- No secret/raw payload is exposed.

### TP-503: Disconnect and reconnect

Using safe browser network controls:

1. Load a populated mission.
2. Simulate offline/disconnect.
3. Wait for reconnect status/backoff.
4. Restore network.

Expected:

- Last valid timeline, plan, agents, map, and context remain visible.
- Concise offline/reconnecting banner appears.
- Reconnect uses bounded backoff.
- Only one active socket remains after recovery.
- `/api/state` rehydrates missed information without rollback/duplication.
- Error banner clears after successful connection.

Record reconnect timings and connection counts.

### TP-504: Route navigation/socket cleanup

Navigate repeatedly between `/` and `/operations`.

Expected:

- Previous route socket closes cleanly.
- Current route opens one socket.
- No duplicate events caused by leaked sockets.
- Map instance is removed when leaving `/operations`.
- No React state-update-after-unmount or Mapbox container warnings.

## Phase 6 — Accessibility

### TP-600: Keyboard-only pass

Complete both routes without a mouse:

- Navigate routes.
- Operate map controls.
- Switch tabs.
- Open/close sheets.
- Confirm/cancel restart.
- Reach all interactive elements in logical order.

Record blockers and focus-order problems.

### TP-601: Screen-reader semantics

Inspect accessibility tree and, where available, test with a screen reader.

Expected:

- One clear page/header/main hierarchy.
- Status/risk/severity is not color-only.
- Connection and restart results use appropriate live/status semantics.
- Tabs and sheets announce correct roles/names/states.
- Map has a non-visual spatial summary.
- Icon-only controls have accessible names.

### TP-602: Contrast and zoom

Verify:

- Text and controls remain distinguishable in the dark theme.
- Browser zoom at 200% remains usable.
- No essential content becomes unreachable.
- Focus outlines remain visible.

### TP-603: Reduced motion

Enable `prefers-reduced-motion: reduce`.

Expected:

- Event/plan transitions become minimal or immediate.
- Map recenter and UI animation do not force prolonged motion.
- No perpetual pulsing remains.

## Phase 7 — Responsive and Cross-Browser

Test these viewports:

| Viewport | Route | Required checks |
| --- | --- | --- |
| 1920 × 1080 | `/`, `/operations` | Approved desktop composition |
| 1366 × 768 | `/`, `/operations` | No overlap or inaccessible scroll areas |
| 1024 × 768 | `/operations` | Breakpoint transition and control fit |
| 390 × 844 | `/operations` | Approved mobile composition |
| 360 × 800 | `/operations` | Narrow mobile fit and touch controls |

At minimum test the primary browser used for development. If available, add one Chromium alternative and Firefox. Record unsupported or skipped browsers.

Expected:

- No horizontal overflow except within intentional map interaction.
- No clipped header, ticker, dialogs, or controls.
- Scroll ownership is predictable.
- Map resizes correctly after viewport changes/orientation changes.

## Phase 8 — Performance and Stability

### TP-800: Console and network hygiene

During a complete mission run, record:

- JavaScript errors.
- React warnings.
- Duplicate-key warnings.
- Mapbox warnings.
- Failed requests grouped by endpoint/status.
- Repeated or runaway requests.

Expected: no unexpected errors or repeated reconnect/request loops.

### TP-801: Update responsiveness

Measure representative delays:

- Socket event received → timeline/ticker visible.
- Agent response received → agent state visible.
- Mission plan received → plan/version visible.
- Route navigation → usable page.
- Map start → first visible map.

Use approximate measurements if precise instrumentation is unavailable. Record method used.

### TP-802: Longer mission run

Observe a complete or at least five-minute mission session.

Expected:

- Timeline remains scrollable.
- Feed remains bounded.
- Map updates do not recreate the map or leak canvases.
- UI remains responsive.
- Agent and plan state remain consistent.
- No visible memory-related degradation.

## Exit Criteria

Testing is complete only when:

- Static checks and production build results are recorded.
- Backend REST shapes are documented.
- Every naturally observed WebSocket message type is documented.
- Both routes are tested at desktop size.
- `/operations` is tested at mobile size.
- Mapbox loads with the configured token or a clear blocker is documented.
- Restart is tested once end-to-end.
- Disconnect/reconnect and stale-snapshot behavior are tested.
- Keyboard, tabs, sheets, and reduced motion are tested.
- Console/network findings are recorded.
- Every test has Pass, Fail, Blocked, Not Observed, or Not Run status.
- `.codex/test-results.md` contains a prioritized defect list and final recommendation.

## Final Recommendation Categories

The agent must conclude with exactly one:

- **Ready** — no known blocker/high defects; critical paths pass.
- **Ready with minor issues** — only medium/low defects with documented workarounds.
- **Not ready** — any blocker/high defect or unverified critical path such as restart, state integrity, or Mapbox initialization.

Do not fix defects during this test-only task unless the user separately authorizes implementation.
