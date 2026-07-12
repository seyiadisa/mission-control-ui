# Frontend Implementation Plan — Mission Control Dashboard

## Goal

Implement the architecture-defined Next.js dashboard for the earthquake-response demo. The frontend must render the existing HTTP and WebSocket contracts without adding business logic or inventing unsupported operational data.

The product story is: an event enters the timeline, affected specialist agents visibly analyze it, their responses appear, and Overwatch publishes a versioned mission plan.

## Source of truth

Read these files before making changes, in this order:

1. `docs/architecture.md` — authoritative frontend layout and intended contract.
2. `docs/architecture/BACKEND.md` — actual endpoint and runtime decisions.
3. `src/mission_control_api/models.py` — authoritative payload fields.
4. `src/mission_control_api/main.py`, `runtime.py`, and `orchestrator.py` — actual lifecycle and message order.
5. `.stitch/DESIGN.md` — visual rules.
6. `.stitch/UI_FLOW.md` — supported UI states.
7. `.stitch/prompts/earthquake-response-dashboard.md` — target screen content and hierarchy; treat as a brief, not generated output.

If documentation and running backend behavior conflict, preserve the API contract exposed by the current Python implementation and document the discrepancy. Do not change the backend merely to simplify the frontend.

## Constraints

- Frontend only unless the user explicitly expands scope.
- Use the `frontend/` directory prescribed by `docs/architecture.md`.
- Desktop-first, composed for a 1920 × 1080 demo video; remain usable at 1440 × 900.
- One dashboard screen; no routing hierarchy, authentication, database, chat, map, analytics, admin, or account UI.
- Render only contract-supported data.
- No invented hospital percentages, asset coordinates, casualty charts, recommendation acceptance, or structured conflict claims.
- Supported agent states are `idle`, `thinking`, and response-ready/settled. Do not claim accepted, rejected, or overruled.
- Treat `event.data.affected_agents` as authoritative for thinking indicators.
- Agent processing is concurrent, but responses are broadcast as a rapid batch after gathering; animations must not imply false multi-second completion differences.
- Preserve state on socket errors or disconnection.
- Package manifest and lockfile creation require explicit user approval under the repository instructions.
- No package-manager migration without a decision. If neither `pnpm-lock.yaml` nor Bun configuration exists, ask whether to initialize with Bun or another existing preference; recommend Bun.

## Risks

1. Late WebSocket clients can miss streamed events because there is no replay buffer.
2. `GET /api/state` is a snapshot and may not contain the entire timeline.
3. The architecture prose and current backend may disagree about which agents process an event.
4. Optional agent fields may be absent and must not create empty UI sections.
5. LLM response length may overflow fixed-height agent cards.
6. The mission may be started before the WebSocket is ready, losing early messages.
7. Reconnection cannot reconstruct full history without backend support; do not pretend it can.
8. Motion-heavy polish can obscure the state machine or harm the recorded demo.

## Rollback strategy

- Keep all implementation isolated under `frontend/`.
- Build in vertical, reversible increments and commit coherent chunks if the user authorizes commits.
- Each phase must leave a usable dashboard; optional motion and history affordances should be removable without changing data flow.
- If schedule pressure occurs, remove elaborate transitions, plan-history browsing, and expanded agent details first. Preserve header, timeline, current plan, agent cards, activation, and error states.
- Do not modify backend files as a rollback shortcut.

## Files to create or touch

Expected scope after manifest approval:

```text
frontend/
  app/
    layout.tsx
    page.tsx
    globals.css
  components/
    Dashboard.tsx
    MissionHeader.tsx
    MissionTimeline.tsx
    MissionPlan.tsx
    AgentPanel.tsx
    AgentCard.tsx
    EventFeed.tsx
    MissionActivation.tsx
    OperationalBanner.tsx
  hooks/
    useMissionControl.ts
  lib/
    types.ts
    missionReducer.ts
    api.ts
    utils.ts
  tests/
    missionReducer.test.ts
    Dashboard.test.tsx
  public/
    favicon.ico
  package.json
  tsconfig.json
  next.config.*
  postcss.config.*
```

Use Tailwind CSS v4 and its theme variables unless the scaffold reveals a conflicting established styling system. Use Framer Motion only if it is approved as a dependency and materially improves the lifecycle animation; CSS transitions are sufficient for the MVP.

## Implementation sequence

### Phase 0 — Explore and confirm

1. Inspect root files, frontend presence, lockfiles, and project-level `AGENTS.md`.
2. Read all source-of-truth files listed above.
3. Run the existing backend tests before touching code.
4. Inspect the live JSON returned by `/api/scenario`, `/api/state`, and the WebSocket in deterministic test mode if available.
5. Record any contract drift in `.codex/HANDOFF.md`.
6. Ask for the required package-manifest/package-manager approval before scaffolding.

Exit condition: exact endpoints, message types, field casing, and start behavior are known.

### Phase 1 — Scaffold and contracts

1. Create the minimal Next.js App Router frontend with TypeScript.
2. Configure Tailwind v4 using theme variables from `.stitch/DESIGN.md`.
3. Define TypeScript types that mirror Pydantic models exactly:
   - `MissionEvent`
   - `AgentResponse`
   - `MissionPlan`
   - `ScenarioDefinition`
   - `MissionStateSnapshot`
   - all WebSocket message unions, including `mission.started` and `error`
4. Centralize base HTTP and WebSocket URLs through public environment variables with localhost defaults. Never write secrets into frontend environment files.

Exit condition: lint and typecheck pass with an empty typed dashboard shell.

### Phase 2 — State reducer and transport

Implement a single reducer-driven mission store. Suggested state:

```ts
type MissionUIState = {
  connection: "connecting" | "connected" | "disconnected";
  runtime: "idle" | "running" | "completed" | "error";
  scenario: ScenarioDefinition | null;
  events: MissionEvent[];
  responsesByCallsign: Record<string, AgentResponse>;
  agentStates: Record<string, "idle" | "thinking" | "ready">;
  plans: MissionPlan[];
  latestEvent: MissionEvent | null;
  errorMessage: string | null;
};
```

Bootstrap order:

1. Fetch `/api/scenario` and `/api/state`.
2. Connect to `/ws`.
3. Mark activation ready only after the WebSocket opens.
4. Start through `POST /api/simulations/demo/start` after user activation.

Reducer rules:

- `mission.started`: runtime becomes running; store scenario if present.
- `event`: append/deduplicate event, set latest event, mark only affected agents thinking.
- `agent_response`: store latest response by callsign and set that agent ready.
- `mission_plan`: append/deduplicate by version and make it current.
- `mission_complete`: runtime becomes completed; preserve all data.
- `error`: runtime becomes error, retain state, expose message.
- socket close: mark disconnected but retain state.

Do not automatically start the mission from the hook.

Exit condition: reducer tests cover the complete lifecycle and malformed/duplicate event tolerance.

### Phase 3 — Static dashboard composition

Build the architecture-defined layout:

```text
MissionHeader
  MissionTimeline | MissionPlan | AgentPanel
EventFeed
```

Proportions at large desktop widths:

- Timeline: approximately 20%.
- Mission plan: approximately 48% and visually dominant.
- Agent panel: approximately 32%.

Use integrated console panels rather than floating cards. Ensure each column can scroll internally if content grows while the overall 16:9 composition remains stable.

Exit condition: fixture-driven active state is legible at 1920 × 1080 and 1440 × 900 without clipping.

### Phase 4 — Component behavior

#### MissionHeader

- Scenario/location label derived from scenario content, not invented runtime data.
- Connection state, runtime status, latest risk, plan version, and latest event time.
- Risk color always accompanied by text.

#### MissionTimeline

- Chronological events with timestamp, severity, title, description, and affected-agent tags.
- Highlight the newest event without removing earlier context.
- Deduplicate by stable composite key if the API lacks event IDs.

#### MissionPlan

- Empty state: `Awaiting first assessment`.
- Current plan version, timestamp, risk, ordered actions, reasoning, and confidence.
- Preserve prior versions in state; add only a compact version selector if time permits.
- Never mark actions complete because the model has no action-completion field.

#### AgentPanel and AgentCard

- Fixed order: Overwatch, Sentinel, Atlas, Pulse, Aegis.
- Callsign, role, state, latest analysis, recommendation, confidence.
- Conditionally render `resources_needed`, `risk_score`, and `priority_change`.
- Clamp preview prose with an accessible expansion mechanism if necessary.
- Overwatch may be visually elevated, but do not fabricate synthesis attribution.

#### EventFeed

- One terse line for the latest event.
- It is immediate signal, while the timeline is durable history.

#### MissionActivation

- Visible only while idle.
- Disabled until HTTP bootstrap and WebSocket connection are ready.
- Prevent duplicate start requests and surface structured start errors.

#### OperationalBanner

- Concise non-destructive error/disconnection state.
- Preserve last valid dashboard content underneath.

Exit condition: every supported backend message visibly changes the correct component.

### Phase 5 — Visual system and motion

Apply `.stitch/DESIGN.md` precisely:

- Near-black command background; carbon integrated panels.
- Bone primary text, ash secondary text.
- Cyan for connection/incoming data, amber for thinking/change, vermilion for critical, green only for completion.
- IBM Plex Sans Condensed or Archivo Narrow headings, IBM Plex Sans prose, IBM Plex Mono telemetry.
- Tight radii, one-pixel steel borders, restrained texture.
- No glassmorphism, giant KPI cards, purple gradients, decorative HUD circles, or fake map.

Motion sequence:

1. Event enters timeline and ticker.
2. Affected agent cards enter thinking together.
3. Responses settle rapidly.
4. Current plan receives a short revision emphasis.

Honor `prefers-reduced-motion`; the same state changes must remain clear without animation.

Exit condition: lifecycle reads clearly in a silent screen recording and reduced-motion mode.

### Phase 6 — Integration and hardening

1. Run the frontend against the deterministic backend.
2. Exercise idle → started → events → responses → plans → complete.
3. Test refresh before start, during a run, and after completion.
4. Test disconnected backend, WebSocket close, duplicate activation, and `error` messages.
5. Verify optional fields with missing, empty, and long values.
6. Confirm no frontend component contains backend business decisions.

Exit condition: the deterministic demo completes without console errors or lost visible state.

## Verification commands

Use the package manager approved during Phase 0. Run the smallest checks first:

1. Frontend lint.
2. Frontend typecheck.
3. Targeted reducer/component tests.
4. Frontend production build.
5. Existing backend checks:
   - `uv run ruff check .`
   - `uv run ty check`
   - `uv run pytest`
6. Browser verification at 1920 × 1080 and 1440 × 900.
7. Confirm no browser console errors, failed network requests, or hydration warnings.

If any check is unavailable, document exactly what was skipped and why.

## Acceptance criteria

- The user can load the scenario and deliberately activate the mission.
- Connection and runtime states are always visible.
- Events appear chronologically with correct severity and affected agents.
- Only affected agent cards enter thinking when an event arrives.
- Agent responses render analysis, recommendation, confidence, and supported optional fields.
- Every mission plan revision replaces the center hero while preserving version history in state.
- Mission completion preserves the final operational picture.
- Disconnection or runtime errors do not clear valid state.
- The UI contains no chat input, map, unsupported metrics, or fabricated decision relationships.
- The dashboard is legible in the intended 16:9 demo recording.
- Lint, typecheck, targeted tests, build, and backend regression tests pass.

## Explicit non-goals

- Backend modifications
- WebSocket replay or persistence
- Authentication
- Database integration
- GIS or map APIs
- Mobile application
- Admin tooling
- Historical analytics
- Deployment, unless separately requested

