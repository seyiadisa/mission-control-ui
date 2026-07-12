# Mission Control UI Implementation Plan

## Goal

Implement the approved Mission Control experience in Next.js while preserving the existing overview screen and adding a responsive Geospatial Operations page based on the desktop and mobile Stitch screens. The new page must use Mapbox and render only data supported by the REST/WebSocket contract in `docs/FRONTEND_INTEGRATION.md`.

Approved visual references:

- `.stitch/designs/geospatial-operations-desktop.png`
- `.stitch/designs/geospatial-operations-desktop.html`
- `.stitch/designs/geospatial-operations-mobile.png`
- `.stitch/designs/geospatial-operations-mobile.html`
- Stitch project `10290057613406698366`
- Desktop screen `24ed95a34d094c1d8936caba7498055f`
- Mobile screen `6948a0acb2734635a08016abe068da7f`

The original Stitch dashboard screen `38efb9e9a01a41269457d381705390cd` must remain intact and continue to inform the overview route.

## Mandatory Agent Rules

Before implementation, read these files completely:

1. `AGENTS.md`
2. `docs/overview.md`
3. `docs/architecture.md`
4. `docs/FRONTEND_INTEGRATION.md`
5. `.stitch/DESIGN.md`
6. `.stitch/UI_FLOW.md`
7. `.stitch/metadata.json`
8. The relevant Next.js 16 guides under `node_modules/next/dist/docs/`

Apply the repository rules throughout:

- Read before writing; preserve the existing architecture and keep diffs small.
- Do not modify `.git`, `node_modules`, `.next`, `dist`, `build`, `coverage`, real `.env` files, secrets, or private keys.
- Ask before editing `package.json`, `bun.lock`, CI/CD, Docker, auth, payments, migrations, or infrastructure.
- Bun is already configured (`bun.lock` exists); use Bun and do not migrate package managers.
- Do not deploy unless explicitly requested.
- Do not overwrite user changes. Inspect `git status` before each phase.
- Use Tailwind v4 theme variables and scale tokens. Avoid arbitrary one-off pixel utilities unless the approved design requires an exact canvas measurement that cannot be represented by the scale.
- Use unscoped conventional commit subjects only: `feat:`, `fix:`, `docs:`, `style:`, `refactor:`, `perf:`, `test:`, or `chore:`. Do not write `feat(map): ...`.

## Constraints

- Stack: Next.js 16.2.10 App Router, React 19.2.4, TypeScript, Tailwind CSS v4, Bun.
- Presentation only: the UI contains no orchestration or AI business logic.
- API base: `https://mission-ctrl.vaporwvre.sbs` unless configuration supplies another URL.
- WebSocket: `wss://mission-ctrl.vaporwvre.sbs/ws` unless configuration supplies another URL.
- Hydrate from `GET /api/state` on initial load and after reconnect; then apply WebSocket messages.
- Handle `mission_started`, `event`, `agent_response`, `mission_plan`, `mission_complete`, and `error`.
- Preserve the last valid operational state on disconnect/error.
- Use Mapbox GL JS for the map. Read the current official Mapbox GL JS integration guidance before adding it.
- Never commit a Mapbox access token. Read it from `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` and render an actionable map-unavailable state when absent.
- Do not invent coordinates, hospital capacity percentages, road geometry, resource positions, conflicts, recommendation acceptance, or analytics.
- Hospitals and named roads in the current contract may not include coordinates/geometry. Render them in context lists and add them to the map only when future payloads provide valid spatial data.
- The approximately 100 km impact area is derived from the documented UI contract, not presented as a scientific intensity model.
- Maintain the original overview route and add a distinct geospatial route, recommended as `/operations`.
- Desktop target: 1920 × 1080 composition. Mobile target: approximately 390 × 844 with safe areas and progressive disclosure.
- Accessibility: keyboard operation, visible focus, semantic landmarks, minimum practical touch targets, text/icon severity labels, reduced-motion support, and screen-reader names for map controls.

## Risks and Mitigations

| Risk | Mitigation |
| --- | --- |
| Next.js 16 APIs differ from remembered conventions | Read the bundled `node_modules/next/dist/docs/` guide before coding. |
| Mapbox requires a browser global and access token | Isolate the map in a client component, load it without SSR, and provide loading/token/error fallbacks. |
| WebSocket and HTTP hydration race | Normalize both paths through one reducer; track snapshot/reconnect generation and ignore stale hydration responses. |
| Duplicate events/responses after reconnect | Deduplicate using stable backend identifiers when present; otherwise use a documented composite key without dropping legitimate updates. |
| Backend context lacks hospital coordinates and road geometry | Keep non-spatial records in the context panel; never fabricate GeoJSON. |
| Long content overflows the 1080p dashboard | Use bounded panel scrolling and keep header/ticker fixed to the approved proportions. |
| Mobile map competes with mission detail | Keep the map as the initial hero and move detail into tabs/bottom sheets. |
| Restart is destructive to current simulation state | Require confirmation, disable while pending, show success/failure feedback, and rehydrate afterward. |
| Generated Stitch HTML includes prototype-only values | Treat HTML as visual reference; implement from typed API data and design tokens rather than copying hard-coded sample data into state logic. |

## Rollback Strategy

- Work on a new branch named `feat/geospatial-operations` after confirming the current branch and dirty state.
- Keep the overview route independently functional at every commit.
- Implement in coherent commits so Mapbox, live data, and responsive UI can be reverted separately.
- If Mapbox integration blocks progress, retain a typed `MapUnavailable` boundary and revert only the Mapbox commit; do not remove the overview or state layer.
- Do not use `git reset --hard`, `git clean`, force push, history rewriting, or branch deletion.
- Before any rollback, inspect the diff and preserve unrelated user modifications.

## Proposed Routes and File Boundaries

Confirm actual conventions after exploration. Prefer the following minimal structure:

```text
app/
  layout.tsx
  page.tsx                         # Existing/overview dashboard route
  operations/
    page.tsx                       # Geospatial Operations route
  globals.css
components/
  mission/
    MissionHeader.tsx
    ConnectionBanner.tsx
    EventTimeline.tsx
    LiveEventTicker.tsx
    MissionPlan.tsx
    AgentStatusList.tsx
    SituationContext.tsx
  map/
    OperationsMap.tsx              # Client-only Mapbox lifecycle
    MapControls.tsx
    MapLegend.tsx
    MapUnavailable.tsx
  mobile/
    OperationsTabs.tsx
    PlanSheet.tsx
    LayersSheet.tsx
    RestartSheet.tsx
hooks/
  useMissionState.ts
  useMissionSocket.ts
lib/
  api.ts
  config.ts
  mission-reducer.ts
  map-data.ts
  types.ts
tests/
  mission-reducer.test.ts
  map-data.test.ts
  operations-page.test.tsx
```

Do not create every file mechanically. Combine files when a smaller, cohesive implementation is clearer. If tests use no existing runner, propose the smallest compatible setup and obtain approval before modifying package manifests.

## Data Model and State Design

1. Define exact TypeScript types from `docs/FRONTEND_INTEGRATION.md`: `MissionEvent`, `AgentResponse`, `MissionPlan`, `ScenarioDefinition`, context subtypes, severity, callsigns, and the WebSocket discriminated union.
2. Avoid `any`. Use `unknown` at network boundaries and narrow/validate before updating state.
3. Centralize UI state in a reducer with at least:
   - connection: `connecting | connected | reconnecting | disconnected | error`
   - runtime: `idle | active | stabilized | error`
   - scenario/context
   - ordered events
   - latest response by agent plus lifecycle state
   - current plan and plan history if supplied
   - latest feed item
   - non-destructive error message
4. Reducer transitions:
   - hydrate snapshot without erasing newer socket data
   - `mission_started`: reset prior mission data and load scenario
   - `event`: append/dedupe event and set only `affected_agents` to thinking
   - `agent_response`: update matching agent and mark it ready
   - `mission_plan`: replace current plan and emphasize changed actions transiently
   - `mission_complete`: set stabilized while preserving data
   - `error`/disconnect: retain data and expose a banner
5. Reconnect with bounded exponential backoff and cleanup timers/socket listeners on unmount.
6. Fetch `/api/state` before or alongside connection, and fetch again after reconnection to recover missed messages.
7. Keep REST/WebSocket URLs in one config module. Do not scatter production URLs through components.

## Mapbox Integration

1. Request approval before editing `package.json` and `bun.lock`, then install the minimum Mapbox dependency with Bun (expected: `bun add mapbox-gl`). Do not add a second mapping library.
2. Put Mapbox CSS import in the framework-supported location documented for this Next.js version.
3. Keep `OperationsMap` client-only. Initialize the map once, update sources/layers imperatively, and remove the instance on cleanup.
4. Convert supported data into GeoJSON in `lib/map-data.ts`:
   - primary earthquake point from `context.earthquake.lon/lat`
   - 100 km display radius derived around the epicenter
   - event points only when `metadata.lat` and `metadata.lon` are finite and valid
   - hospitals only when valid coordinates are present in the real payload
   - roads only when actual geometry/coordinate arrays are present
5. Use stable source/layer IDs and update source data instead of rebuilding the map.
6. Fit/recenter around the earthquake and available spatial features without overriding user navigation on every event.
7. Include zoom, recenter, layer visibility, keyboard-accessible controls, legend, and loading/error/token-missing states.
8. Pair every marker/layer with accessible contextual information outside the canvas because the map alone is not sufficient for screen readers.
9. Use the design system's restrained motion; respect `prefers-reduced-motion` and avoid perpetual marker pulsing.

## Desktop Implementation

Match `.stitch/designs/geospatial-operations-desktop.png`:

- Slim mission header with scenario, connection, runtime, risk, plan, event count, time, Overview navigation, and Restart.
- Left timeline rail around 22%, independently scrollable.
- Center Mapbox viewport around 52%, the dominant surface.
- Docked Commander plan summary at the lower map edge with top actions and a link to the full overview plan.
- Right context rail around 26% with earthquake, weather, infrastructure, and agent status panels.
- Full-width live ticker and reserved non-destructive error toast/banner region.
- Use CSS grid/minmax so the layout remains usable below the ideal recording width; do not hard-code the screenshot's generated 2× pixel dimensions.

## Mobile Implementation

Match `.stitch/designs/geospatial-operations-mobile.png` at the responsive breakpoint:

- Two-row sticky header with back/overview and overflow actions.
- Map occupies roughly 44% of the initial viewport with thumb-reachable controls.
- Compact plan summary immediately below the map.
- Events/Context/Agents tabs with correct ARIA tab semantics and predictable focus.
- Full plan, layers, and restart confirmation use accessible bottom sheets; focus must be trapped/restored and Escape must close where applicable.
- Sticky ticker respects `env(safe-area-inset-bottom)`.
- Do not compress desktop rails into narrow columns; use progressive disclosure and vertical scrolling.

## Styling and Motion

- Encode `.stitch/DESIGN.md` colors, typography roles, spacing, and radii as Tailwind v4 theme variables in `app/globals.css`.
- Preserve Command Black/Carbon/Graphite surfaces, Steel Line separators, Bone/Ash text, and semantic signal colors.
- Prefer 1 px integrated borders and 2–6 px radii; avoid glass, large shadows, pills, gradients, and decorative sci-fi effects.
- Use Archivo Narrow for mission/section display, IBM Plex Sans for prose, and IBM Plex Mono for timestamps/data. Use the Next.js font approach supported by the bundled docs.
- Animate only lifecycle changes: event entry, affected-agent thinking, response settlement, and plan revision. Provide reduced-motion fallbacks.

## Implementation Phases

### Phase 0 — Explore and Baseline

- Inspect structure, scripts, current dirty files, and existing app behavior.
- Read the required docs and relevant bundled Next.js guides.
- Run `bun run lint` as the baseline and record pre-existing failures.
- Confirm the backend endpoints are reachable with read-only requests; do not restart the demo during exploration.
- Summarize findings in no more than 10 bullets before editing.

### Phase 1 — Branch, Types, and Reducer

- Create `feat/geospatial-operations` without discarding current user changes.
- Add typed network models, configuration, API client, reducer, and reducer tests.
- Implement snapshot hydration and all WebSocket message transitions.
- Verify lint, TypeScript (`bunx tsc --noEmit` if no script exists), and targeted reducer tests.
- Commit this phase separately.

### Phase 2 — Shared Mission Shell and Overview Preservation

- Convert the starter page into the approved overview dashboard or preserve any overview implementation found at execution time.
- Extract only genuinely shared header/timeline/plan/agent/ticker primitives.
- Add `/operations` navigation without breaking `/`.
- Verify both routes render before introducing Mapbox.
- Commit this phase separately.

### Phase 3 — Mapbox and Geospatial Data

- Obtain approval for manifest/lockfile changes.
- Install Mapbox with Bun and implement the client-only map boundary.
- Add validated GeoJSON conversion, supported layers, controls, legend, and fallbacks.
- Verify token-present and token-missing behavior.
- Commit dependency and functional map work as one coherent feature commit unless repository review prefers a separate `chore:` dependency commit.

### Phase 4 — Desktop Geospatial Screen

- Implement desktop layout and bind live reducer state to every panel.
- Add restart confirmation and retained-state connection/error banners.
- Compare at 1920 × 1080 against the Stitch screenshot.
- Commit the complete desktop experience.

### Phase 5 — Mobile Adaptation

- Add responsive header, map sizing, tabs, sheets, safe-area ticker, and touch ergonomics.
- Test 390 × 844 plus at least one narrow and one larger mobile viewport.
- Verify keyboard and screen-reader semantics for tabs/sheets/map controls.
- Commit mobile/responsive behavior.

### Phase 6 — Polish, Tests, and Handoff

- Add targeted integration/component tests for hydration, reconnect retention, event lifecycle, plan revision, restart failure, missing coordinates, and missing Mapbox token.
- Run the verification sequence below.
- Update `.codex/HANDOFF.md` by overwriting it with concise current state, commits, files, decisions, verification, and open issues.
- Commit tests/docs separately if meaningful.

## Verification Steps

Run the smallest meaningful checks first and stop to fix failures before expanding scope:

1. `bun run lint`
2. `bunx tsc --noEmit`
3. Targeted reducer and map-data tests
4. Targeted component/integration tests
5. `bun run build`
6. Browser smoke test at desktop 1920 × 1080
7. Browser smoke test at mobile 390 × 844
8. Keyboard-only pass: navigation, tabs, sheets, restart confirmation, map controls
9. Reduced-motion pass
10. Token-missing and network-disconnected passes
11. Live backend pass:
    - initial `/api/state` hydration
    - WebSocket connection and status
    - new event appears and only affected agents think
    - agent responses settle
    - mission plan version/risk updates
    - disconnect retains state
    - reconnect rehydrates
    - restart is called only after confirmation

Capture any narrowed or skipped verification in `.codex/HANDOFF.md` with the reason.

## Commit Standards and Sequence

Before committing:

- Review `git status`, `git diff --check`, and the staged diff.
- Stage only files belonging to the logical phase; never stage unrelated user changes.
- Do not commit generated caches, `.next`, `node_modules`, real environment files, tokens, or secrets.
- Keep commit subjects imperative, concise, unscoped, and conventional.
- Add a body when the reason or tradeoff is not obvious; separate it with one blank line.
- Do not amend published commits, force push, rewrite history, delete branches, or modify protected branches without explicit approval.

Recommended commits:

1. `feat: add typed mission state and live updates`
2. `feat: build the mission overview shell`
3. `feat: add Mapbox geospatial operations`
4. `feat: add responsive mobile operations view`
5. `test: cover mission lifecycle and map fallbacks`
6. `docs: update implementation handoff`

If a phase is too small to justify its own commit, combine it with the closest coherent feature. Never create a giant mixed commit. Do not push, open a PR, or deploy unless the user explicitly asks.

## Definition of Done

- Original overview remains available.
- `/operations` matches the approved desktop/mobile Stitch designs in hierarchy and visual language.
- Mapbox renders supported geographic data without invented locations.
- REST hydration, WebSocket lifecycle, reconnect retention, restart confirmation, and error handling work.
- Desktop/mobile, keyboard, reduced-motion, token-missing, and disconnected states are verified.
- Lint, typecheck, targeted tests, and build pass, or any pre-existing exception is documented.
- Git history uses small unscoped conventional commits.
- `.codex/HANDOFF.md` accurately describes the completed state.
