# Mission Control UI Fixes

## Goal

Resolve the correctness, mobile interaction, route identity, runtime-validation, documentation, and test-coverage gaps found during review of the merged Geospatial Operations implementation.

This document is an implementation brief for the next AI agent. It authorizes changes only within the scope described below. Do not deploy unless explicitly requested.

## Required Reading

Before editing, read these files completely:

1. `AGENTS.md`
2. `.codex/implementation.md`
3. `.codex/HANDOFF.md`
4. `.stitch/DESIGN.md`
5. `.stitch/UI_FLOW.md`
6. `docs/architecture.md`
7. `docs/FRONTEND_INTEGRATION.md`
8. Relevant Next.js 16 documentation under `node_modules/next/dist/docs/`

Inspect `git status`, the recent commit history, and all files named in this brief before changing anything. Preserve unrelated user changes.

## Constraints

- Use Bun; do not migrate package managers.
- Do not edit `package.json` or `bun.lock` unless a fix genuinely requires it and the user approves first.
- Do not modify `.git`, `node_modules`, `.next`, generated build output, real environment files, secrets, or Mapbox tokens.
- Keep the existing `/` overview and `/operations` routes.
- Continue using Mapbox GL JS and the existing `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` configuration.
- Do not invent coordinates, road geometry, hospital locations, operational metrics, or backend fields.
- Preserve the last valid mission state during disconnects, errors, and reconnect hydration.
- Use Tailwind v4 theme variables and established design tokens.
- Keep changes small and make no unrelated refactors.

## Fix 1 — Prevent Stale Snapshot Hydration from Rolling Back Live State

### Problem

`applySnapshot` in `lib/mission-reducer.ts` currently replaces `state.events` and `state.planHistory` whenever the HTTP snapshot contains those collections. If `GET /api/state` resolves after newer WebSocket messages, the late snapshot can remove newer events, responses, or plans from the UI.

The existing `snapshotGeneration` field does not prevent stale data from being applied.

### Required Changes

- Replace unconditional snapshot collection assignment with deterministic merge logic.
- Merge snapshot events with live events using the existing stable event key.
- Merge snapshot plans with live plan history using plan ID when present and the documented version/timestamp fallback otherwise.
- Preserve chronological ordering after merging.
- Select `currentPlan` as the newest valid plan, preferring the greater plan version and using timestamp/order only as a safe tie-breaker.
- Merge snapshot agent state without overwriting a newer live response or changing a ready agent back to idle.
- Parse and hydrate `memory.responses` if the live backend returns it; merge responses by their stable/composite key.
- Rebuild the `seenEventKeys`, `seenResponseKeys`, and `seenPlanKeys` sets from merged collections so subsequent socket duplicates remain suppressed.
- Either give `snapshotGeneration` a concrete stale-request purpose or remove it. Do not retain a misleading field/comment.
- Keep error/disconnect behavior non-destructive.

### Files

- `lib/mission-reducer.ts`
- `lib/types.ts`, only if state fields need correction
- `lib/api.ts`, if snapshot responses are not currently parsed
- `tests/mission-reducer.test.ts`
- `tests/api.test.ts`, if response hydration parsing changes

### Required Tests

- A late snapshot containing fewer events does not remove newer live events.
- A late snapshot containing an older plan does not replace a newer live plan.
- Snapshot-only historical events and plans are added without duplicating live entries.
- Snapshot agent status cannot regress an agent with a newer live response.
- Snapshot responses populate agent views when no newer live response exists.
- Replaying the same WebSocket messages after hydration remains deduplicated.

## Fix 2 — Validate Every WebSocket Message at Runtime

### Problem

`hooks/useMissionState.ts` checks only that a parsed object has `type` and `data`, then casts it to `ServerMessage`. Invalid payloads can reach the reducer and cause corrupt state or runtime failures.

### Required Changes

- Add and export `parseServerMessage(value: unknown): ServerMessage | null` at the network boundary, preferably in `lib/api.ts` or a focused validation module.
- Validate the exact payload for every supported message type:
  - `mission_started`
  - `event`
  - `agent_response`
  - `mission_plan`
  - `mission_complete`
  - `error`
- Reuse `parseScenario`, `parseEvent`, `parseAgentResponse`, and `parsePlan` rather than duplicating parsing logic.
- Reject unknown message types and malformed data without dispatching them.
- Do not use `any` or unsafe assertions to bypass validation.
- Consider recording a development-only diagnostic for ignored messages, but do not expose raw payloads or noisy logs in production.

### Files

- `lib/api.ts` or a new focused validation file
- `hooks/useMissionState.ts`
- `tests/api.test.ts`

### Required Tests

- Each valid message type parses successfully.
- Unknown message types return `null`.
- Missing or malformed `data` returns `null`.
- A malformed event/plan/agent response is rejected.
- `mission_started` requires a valid scenario.
- `error` requires a string message.

## Fix 3 — Make Mobile Restart Functional and Reachable

### Problem

The mobile restart confirmation button only closes its bottom sheet. It never calls `restart()`. The mobile `restart` sheet is also unreachable because no mobile control opens it. The shared desktop-style restart control remains visible in the mobile header instead of using the approved overflow interaction.

### Required Changes

- Read `restart` and `isRestarting` from `useMissionContext()` in the mobile experience.
- Add a compact, accessible mobile overflow/menu control in the mobile header.
- Include `Restart Mission` in that menu and open the existing restart bottom sheet.
- Make `CONFIRM RESTART` call `restart()`.
- Disable confirmation while the request is pending.
- Show an explicit pending label, success feedback, and failure feedback.
- Close the sheet only at the appropriate point; a failed request must provide visible feedback rather than silently disappearing.
- Prevent repeat submissions while a restart is pending.
- Ensure the desktop `RestartControl` is hidden or replaced on mobile so two restart entry points are not shown.
- Preserve the existing deliberate two-step confirmation behavior on desktop.
- Ensure trigger focus is restored after the menu/sheet closes.

### Files

- `components/mobile/OperationsMobile.tsx`
- `components/mission/MissionHeader.tsx`
- `components/mission/MissionShell.tsx`
- `components/mission/RestartControl.tsx`, only if shared behavior can be improved without coupling desktop and mobile layouts
- `components/mobile/BottomSheet.tsx`, only if needed for correct async/focus behavior

### Acceptance Criteria

- Mobile users can reach Restart Mission from a compact overflow action.
- The confirmation button sends exactly one restart request.
- Pending, success, and failure states are announced accessibly.
- Desktop restart remains functional.
- No restart request occurs by opening or dismissing the confirmation UI.

## Fix 4 — Make the Mobile Map-Layers Sheet Reachable and Functional

### Problem

`OperationsMobile` defines a `layers` bottom sheet, but no control opens it. The sheet is informational only and does not manage layer visibility, despite the approved design calling for a layer/legend control.

### Required Changes

- Add a clearly labeled mobile map-layers/legend control positioned within thumb reach.
- Open the `layers` bottom sheet from that control.
- Lift layer visibility state to a suitable shared owner and pass it to `OperationsMap`.
- Support visibility toggles for the layers that actually exist:
  - epicenter
  - approximately 100 km affected radius
  - coordinate-bearing event markers
- Do not show hospital or road map toggles until actual coordinates/geometry exist.
- Keep the non-map context lists visible regardless of layer selection.
- Use real checkbox/switch semantics and accessible labels.
- Ensure desktop map-layer controls and mobile sheet state remain consistent if they share the same component instance.

### Files

- `components/mobile/OperationsMobile.tsx`
- `components/map/OperationsMap.tsx`
- `components/map/MapControls.tsx`
- Tests for extracted layer-state behavior if it is moved into a helper/hook

## Fix 5 — Correct Event Progress in the Header

### Problem

`MissionHeader` displays the received event count as both numerator and denominator, producing values such as `EVENT 4/4` rather than `EVENT 4/26`.

### Required Changes

- Add a separate total-event prop to `MissionHeader`.
- Pass `state.scenario?.event_count` from `MissionShell`.
- Render received events as the numerator and scenario total as the denominator.
- When the total is unavailable, show a deliberate fallback such as `EVENT 4/—`; do not imply completion.
- Do not clamp the actual count to 99 unless there is a documented UI requirement.
- Ensure the mobile header also displays correct progress.

### Files

- `components/mission/MissionHeader.tsx`
- `components/mission/MissionShell.tsx`
- Relevant component tests

### Required Tests

- Received count and total are rendered independently.
- Unknown totals use the fallback.
- Zero received events with a known total displays `0/total`.

## Fix 6 — Preserve Correct Route Identity and Navigation

### Problem

The shared header always labels the application `GEOSPATIAL OPERATIONS`, including the `/` overview route. The overview action also routes to `/` even when already on `/`, and there is no equally clear action from the overview to the geospatial route.

### Required Changes

- Make the shell/header accept route-specific title and navigation configuration.
- The `/` route should identify itself as the Earthquake Response overview/dashboard, consistent with the original Stitch screen and `.stitch/UI_FLOW.md`.
- The `/operations` route should identify itself as Geospatial Operations.
- On `/`, expose a clear `GEO OPS` or `OPERATIONS` navigation action leading to `/operations`.
- On `/operations`, expose the existing `OVERVIEW` action leading to `/`.
- Do not render a navigation action that points to the route already open.
- Keep accessible names explicit; icons alone require labels.

### Files

- `components/mission/MissionShell.tsx`
- `components/mission/MissionHeader.tsx`
- `app/page.tsx`
- `app/operations/page.tsx`

## Fix 7 — Complete Keyboard Behavior for ARIA Tabs

### Problem

The mobile tab buttons use `role="tab"` and roving `tabIndex`, but only pointer/click activation is implemented. Standard tab widgets should support arrow-key navigation.

### Required Changes

- Implement Left/Right Arrow navigation between tabs.
- Support Home and End.
- Move focus with the selected tab according to the chosen automatic-activation behavior.
- Keep `aria-selected`, `aria-controls`, `aria-labelledby`, and roving `tabIndex` synchronized.
- Retain visible focus styling.

### Files

- `components/mobile/OperationsMobile.tsx`
- Relevant interaction tests

## Fix 8 — Improve Bottom-Sheet Accessibility and Visual Compliance

### Problem

The bottom sheet uses backdrop blur even though the design system explicitly avoids glassmorphism/background blur. It also uses `aria-label` instead of a visible-title relationship.

### Required Changes

- Remove `backdrop-blur-sm`; use a solid translucent scrim without blur.
- Give the visible title a stable ID and connect the dialog using `aria-labelledby`.
- Add `aria-describedby` when the sheet has explanatory text that should be announced.
- Confirm focus trapping works when controls are dynamically disabled during restart.
- Confirm focus restoration returns to the exact trigger that opened the sheet.
- Ensure background content is not interactable while the modal sheet is open; use the framework/browser-supported inert approach if needed.

### Files

- `components/mobile/BottomSheet.tsx`
- Mobile sheet call sites

## Fix 9 — Improve Restart Timer Cleanup

### Problem

`RestartControl` schedules feedback-clearing timeouts without clearing them on unmount. This is small but avoidable lifecycle leakage, particularly during route changes following a restart.

### Required Changes

- Store the feedback timeout in a ref.
- Clear the previous timeout before scheduling another.
- Clear the timeout during unmount.
- Keep feedback announcement behavior unchanged or improve it with an appropriate live region.

### Files

- `components/mission/RestartControl.tsx`

## Fix 10 — Bring Tests and Handoff Documentation Up to Date

### Required Changes

- Add targeted tests covering every behavioral fix above.
- Do not rely only on snapshots; test state transitions and user-visible behavior.
- Update `.codex/HANDOFF.md` after implementation. Overwrite it rather than appending.
- Correct the handoff commit list and current branch/state.
- Record actual verification commands and results.
- Explicitly state whether Mapbox tiles were visually verified with a real token.
- Keep `.codex/implementation.md` and `.codex/fixes.md` tracked unless the user explicitly requests otherwise.

## Recommended Implementation Order

1. WebSocket runtime parsing.
2. Snapshot/live-state merge correctness.
3. Event-progress and route-identity corrections.
4. Mobile restart and overflow interaction.
5. Mobile layer controls.
6. Tab keyboard behavior and bottom-sheet accessibility.
7. Timer cleanup.
8. Tests, full verification, and handoff update.

## Verification

Run the smallest meaningful checks first:

1. `bun run lint`
2. `bunx tsc --noEmit`
3. `bun test tests/api.test.ts`
4. `bun test tests/mission-reducer.test.ts`
5. Remaining targeted component/interaction tests
6. `bun test`
7. `bun run build`

Then perform browser verification:

- `/` shows Earthquake Response/overview identity and links to `/operations`.
- `/operations` shows Geospatial Operations identity and links to `/`.
- Header progress uses received events over `scenario.event_count`.
- A deliberately delayed old snapshot cannot remove newer socket events or plans.
- Malformed and unknown WebSocket messages are ignored safely.
- Desktop restart confirmation still works.
- Mobile restart is reachable from overflow, confirms once, and reports pending/success/failure.
- Mobile map layers are reachable and toggles affect only supported Mapbox layers.
- Mobile tabs support Arrow Left, Arrow Right, Home, and End.
- Bottom sheets trap and restore focus and contain no backdrop blur.
- Disconnect retains the last valid dashboard state.
- Reconnect hydrates without rollback or duplication.
- Missing Mapbox token shows the actionable fallback.
- With a valid token, Mapbox loads and the epicenter/radius/event layers render correctly.
- Verify at 1920 × 1080 and approximately 390 × 844.
- Verify `prefers-reduced-motion` behavior.

If any verification is skipped, document the reason in `.codex/HANDOFF.md`.

## Commit Guidance

The repository is already merged to `main`. Before editing, create a new branch from the current `main`, recommended:

```text
fix/operations-review-findings
```

Do not discard or rewrite existing history. Use small, coherent, unscoped conventional commits. Recommended sequence:

1. `fix: preserve live state during hydration`
2. `fix: validate incoming socket messages`
3. `fix: correct mission header navigation and progress`
4. `fix: complete mobile operations controls`
5. `a11y: improve mobile tabs and sheets`
6. `test: cover operations review fixes`
7. `docs: update implementation handoff`

The project-level `AGENTS.md` lists allowed prefixes but does not currently list `a11y:`. To comply strictly, use this instead for commit 5:

```text
fix: improve mobile tabs and sheets
```

Before each commit:

- Run `git status` and inspect the diff.
- Stage only the logical files for that commit.
- Run `git diff --check` and the smallest relevant tests.
- Do not commit tokens, real `.env` files, `.next`, `node_modules`, generated coverage, or unrelated user changes.
- Do not force push, amend published commits, rewrite history, delete branches, or deploy without explicit approval.

## Definition of Done

- Late HTTP hydration cannot roll back newer WebSocket state.
- All WebSocket payloads are validated before reducer dispatch.
- Event progress uses the correct scenario total.
- Overview and Geospatial Operations have correct route-specific identity and navigation.
- Mobile restart and layer controls are reachable and functional.
- Mobile tabs meet keyboard interaction expectations.
- Bottom sheets conform to accessibility and design-system requirements.
- Restart feedback timers clean up safely.
- Lint, typecheck, targeted tests, full tests, and build pass.
- Desktop and mobile browser checks pass.
- `.codex/HANDOFF.md` accurately records the completed fixes and verification.
