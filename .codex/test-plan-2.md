# Mission Control UI — Mandatory Test Plan 2

## Purpose

Close the critical verification gaps left by the first test run. This is a mandatory evidence-producing test pass for Mapbox, mobile behavior, responsive layouts, reconnect resilience, accessibility, actual backend snapshot compatibility, and the uncommitted review fixes.

The agent must not declare the application ready until every mandatory test below is either:

1. **Passed with evidence**, or
2. **Explicitly reported to the user as blocked**, with the reason, attempted approaches, risk, and exact manual-review instructions.

Skipping a test silently, marking code inspection as equivalent to browser testing, or treating an unexecuted critical path as a pass is not acceptable.

## Mandatory Communication Rule

If any required test cannot be executed, the agent must tell the user what happened before giving a final readiness recommendation.

For every blocked test, report:

- Test ID and name.
- Why it could not be tested.
- Tools and approaches attempted.
- Whether the blocker is environmental, permissions-related, tooling-related, backend-related, or an application defect.
- What remains unknown.
- Risk of shipping without the result.
- Exact manual steps the user can follow.
- What evidence the user should capture and return for review.

Blocked tests must be classified as **Blocked**, never Pass or Partial Pass.

If a blocker affects Mapbox initialization, mobile restart, state integrity, or reconnect behavior, the final recommendation must be **Not ready pending manual verification**.

## Secret and Environment Safety

- Do not open, read, print, copy, parse, search, or expose `.env` or any real environment file.
- Do not dump process or shell environment variables.
- Do not print Mapbox tokens, API credentials, cookies, authorization headers, signed URLs, or secrets.
- It is acceptable to confirm configuration indirectly through application behavior and successful sanitized network status codes.
- The user has stated that the required tokens were added. Restart the development server so Next.js can load the existing environment configuration, but do not inspect the values.
- If the application still reports a missing token after restart, record that as a configuration-loading blocker and provide manual diagnostic steps that do not reveal the token.
- Do not edit `.env` files.

## Required Reading

Before testing, read:

1. `AGENTS.md`
2. `.codex/test-plan.md`
3. `.codex/test-results.md`
4. `.codex/fixes.md`
5. `.codex/implementation.md`
6. `.codex/HANDOFF.md`
7. `.stitch/DESIGN.md`
8. `.stitch/UI_FLOW.md`
9. `docs/architecture.md`
10. `docs/FRONTEND_INTEGRATION.md`
11. Relevant Next.js 16 testing/runtime documentation under `node_modules/next/dist/docs/`

Do not read `.env`.

## Required Outputs

The agent must create or update:

- `.codex/test-results-2.md` — complete expected/actual/status/evidence report.
- `.codex/test-artifacts/` — sanitized screenshots and any permitted recordings.
- `.codex/HANDOFF.md` — only after testing or fixes are completed, with accurate current state.

Required screenshots:

```text
.codex/test-artifacts/overview-1920x1080.png
.codex/test-artifacts/operations-1920x1080.png
.codex/test-artifacts/operations-1366x768.png
.codex/test-artifacts/operations-390x844.png
.codex/test-artifacts/operations-360x800.png
.codex/test-artifacts/mapbox-loaded.png
.codex/test-artifacts/mobile-overflow.png
.codex/test-artifacts/mobile-layers-sheet.png
.codex/test-artifacts/mobile-restart-confirm.png
.codex/test-artifacts/disconnected-state.png
.codex/test-artifacts/reconnected-state.png
```

Screenshots must not expose secrets or browser developer-tool request URLs containing tokens.

## Status Vocabulary

Every test must use exactly one status:

- **Pass** — executed successfully with evidence.
- **Fail** — executed and actual behavior differs from expected.
- **Blocked** — could not be executed; reason and manual steps required.
- **Not Applicable** — requirement demonstrably does not apply, with justification.

Do not use “Not Run,” “Partial,” “Not Detected,” or code inspection as a substitute for browser execution on mandatory interaction tests.

## Phase 0 — Confirm the Tested Build

### T2-000 — Repository and diff identity

Record:

- Current branch.
- Current commit SHA.
- Working-tree status.
- Exact modified/untracked paths.
- A patch fingerprint using `git diff --stat` and a sanitized diff summary.

Expected:

- The report makes clear whether tests cover committed code or uncommitted changes.
- No claim that HEAD contains fixes when they exist only in the working tree.

### T2-001 — Automated gates

Run:

```powershell
bun run lint
bunx tsc --noEmit
bun test
bun run build
```

Record exit code, duration, test count, failures, and warnings.

Expected:

- All pass.
- The production build uses the existing environment without displaying secrets.

### T2-002 — Required new test coverage

Inspect the test suite and verify that automated tests exist for all review fixes:

- `parseServerMessage` accepts every valid message type.
- `parseServerMessage` rejects invalid JSON structures, unknown types, missing data, malformed events, malformed agent responses, malformed plans, and invalid error payloads.
- A stale snapshot with fewer events cannot remove newer WebSocket events.
- An older snapshot plan cannot replace a newer live plan.
- Snapshot-only history merges without duplication.
- Snapshot responses cannot regress newer agent state.
- Header numerator and scenario total are independent.
- Mobile restart triggers exactly one request after confirmation.
- Mobile restart cancel triggers no request.
- Map layer state updates supported layer visibility.
- Tab Arrow Left/Right/Home/End behavior.
- Bottom-sheet focus entry, trapping, Escape close, inert background, and focus restoration.

Expected:

- Tests are present and pass.

If tests do not exist, mark **Fail**. Existing unrelated tests do not satisfy this requirement.

## Phase 1 — Actual Backend Snapshot Compatibility

### T2-100 — Document actual `/api/state` memory shape

Request `GET /api/state` safely and document sanitized field names only.

Record whether `memory` contains:

- `events`
- `recent_events`
- `plan_history`
- `latest_plan`
- `current_risk`
- `responses`

Expected:

- The report distinguishes documented fields from actual fields.
- No complete raw response or secret headers are stored.

### T2-101 — Frontend supports the actual backend aliases

Verify in code and automated tests that the network parser supports the fields actually returned by the backend.

Required behavior:

- `recent_events` is accepted as a snapshot event source when `events` is absent.
- `latest_plan` is accepted as the current/snapshot plan when `plan_history` is absent.
- `current_risk` is preserved.
- Documented `events` and `plan_history` remain supported.
- If both canonical and alias fields exist, merging is deterministic and deduplicated.

Expected:

- A late join after mission completion can hydrate all history the backend actually provides.

If the backend returns empty data for all history fields, clearly separate:

- Backend persistence/replay limitation.
- Frontend parsing compatibility.

Do not label this exclusively a backend issue unless the frontend already supports the actual response fields.

### T2-102 — Late-join browser test

Procedure:

1. Allow a mission to accumulate events/plans or complete.
2. Open a fresh browser context or reload `/operations` after state exists.
3. Observe hydration before relying on new live messages.

Expected:

- Available historical events and the latest plan appear.
- Event progress is correct.
- No empty `PLAN V—` when the backend supplies a latest plan.
- No duplication when the WebSocket later replays the same items.

Capture expected versus actual counts and plan versions.

## Phase 2 — Mapbox Must Be Tested Live

### T2-200 — Restart server and confirm tokened initialization

Procedure:

1. Stop the existing development server cleanly.
2. Start it again using the repository’s Bun command without printing environment values.
3. Open `/operations`.
4. Wait for the map to initialize.

Expected:

- A real Mapbox map canvas is visible.
- Dark Mapbox style loads.
- No “missing token” fallback.
- Style, tile, sprite, and font/glyph requests succeed.
- No 401 or 403 Mapbox responses.
- No token value is recorded.

Evidence:

- `.codex/test-artifacts/mapbox-loaded.png`
- Sanitized aggregate network statuses, e.g. “style 200, tiles 200, fonts 200.”
- Console error summary.

If Mapbox still does not initialize, mark **Blocked** or **Fail** based on whether the app or environment is responsible, then immediately report the blocker and manual steps.

### T2-201 — Map data accuracy

Cross-check sanitized backend coordinates with rendered data:

- Epicenter equals `context.earthquake.lon/lat`.
- Radius is approximately 100 km around the epicenter.
- Only events with valid finite coordinates render as markers.
- Hospitals render only if real coordinates exist.
- Roads render only if actual geometry exists.
- Non-spatial hospitals/roads remain in context lists.

Record a small coordinate comparison table without tokens or full payloads.

### T2-202 — Map controls

Test with pointer and keyboard:

- Zoom in.
- Zoom out.
- Recenter.
- Epicenter visibility toggle.
- Radius visibility toggle.
- Event-marker visibility toggle.
- Legend/layers UI.
- Focus indicators and accessible names.

Expected:

- Each control changes the real Mapbox canvas as intended.
- Recenter returns to the actual epicenter.
- Toggling one layer does not unintentionally hide others.

Code inspection alone is not sufficient.

### T2-203 — Map lifecycle and cleanup

Navigate repeatedly:

```text
/operations → / → /operations → /
```

Expected:

- No duplicate canvases.
- No “container already initialized” warning.
- No WebGL/context leak warning.
- Previous map instance is removed.
- One WebSocket connection per mounted route.

### T2-204 — Map failure behavior

Using a safe existing test/mocking method that does not require reading or changing `.env`, verify at least one failure path beyond missing-token behavior:

- Mapbox request failure, or
- blocked network request, or
- initialization exception.

Expected:

- App does not crash.
- MapUnavailable/error UI appears.
- Timeline, plan, context, and navigation remain usable.
- Retry is understandable and functional when recovery is possible.

If the failure path cannot be simulated safely, mark **Blocked** and give the user manual steps.

## Phase 3 — Mobile Tests Are Mandatory

Use a browser/tool that supports viewport emulation. If the current browser tool cannot set viewports, switch to Playwright, Chrome DevTools emulation, the in-app browser with viewport support, or another available browser automation method.

Do not stop after the first tool lacks viewport control.

### T2-300 — Mobile 390 × 844 visual test

Open `/operations` at exactly 390 × 844.

Compare against:

- `.stitch/designs/geospatial-operations-mobile.png`

Expected:

- Mobile layout, not compressed desktop columns.
- Compact route header.
- Map hero occupies approximately 44% of the initial content region.
- Plan summary follows the map.
- Events/Context/Agents tabs are visible.
- Ticker respects safe area.
- No horizontal overflow or clipped actions.

Evidence:

- `.codex/test-artifacts/operations-390x844.png`

### T2-301 — Narrow mobile 360 × 800

Expected:

- No horizontal overflow.
- Header and risk/progress remain understandable.
- Map controls remain reachable.
- Plan text does not force controls off-screen.
- Tabs and ticker remain usable.

Evidence:

- `.codex/test-artifacts/operations-360x800.png`

### T2-302 — Mobile overflow menu

Test:

- Open with touch/click.
- Map Layers entry is visible.
- Restart Mission entry is visible.
- Outside click closes it.
- Escape closes it.
- Focus returns to the overflow trigger.
- Menu keyboard navigation is usable.

Evidence:

- `.codex/test-artifacts/mobile-overflow.png`

### T2-303 — Mobile Map Layers sheet

Test:

- Open from overflow.
- Toggle epicenter.
- Toggle affected radius.
- Toggle event markers.
- Confirm the live Mapbox canvas changes for each toggle.
- Close with Escape, scrim, and close control.
- Focus returns to the Map Layers menu trigger or the correct restored control.

Evidence:

- `.codex/test-artifacts/mobile-layers-sheet.png`

### T2-304 — Mobile restart end-to-end

This must be tested from the mobile overflow flow, not substituted with the desktop restart control.

Procedure:

1. Open overflow.
2. Select Restart Mission.
3. Confirm that opening sends no request.
4. Dismiss once and confirm no request.
5. Reopen and confirm restart once.

Expected:

- Exactly one POST occurs only after confirmation.
- Pending state appears and confirmation is disabled.
- Success or failure is announced visibly and accessibly.
- Success resets/repopulates mission state.
- Failure preserves existing mission state.

Evidence:

- `.codex/test-artifacts/mobile-restart-confirm.png`
- Sanitized request count/status and state transition.

### T2-305 — Mobile tabs

Test with pointer and keyboard:

- Click/tap each tab.
- Arrow Right.
- Arrow Left.
- Home.
- End.
- Roving `tabIndex`.
- Correct `aria-selected`.
- Only selected panel is interactable/exposed.

### T2-306 — Mobile bottom sheets

For plan, layers, and restart sheets, verify:

- Focus enters sheet.
- Tab and Shift+Tab remain trapped.
- Escape closes.
- Scrim closes where intended.
- Background is inert/non-interactable.
- Visible title is connected through `aria-labelledby`.
- Description is connected where present.
- Focus returns to exact trigger.
- No backdrop blur/glassmorphism.

## Phase 4 — Required Responsive Desktop Tests

### T2-400 — 1920 × 1080

Test both `/` and `/operations`.

Expected:

- Layout matches approved desktop hierarchy.
- No clipped panels, ticker, or header controls.
- Operations proportions visually align with 22/52/26 intent.

Evidence:

- `.codex/test-artifacts/overview-1920x1080.png`
- `.codex/test-artifacts/operations-1920x1080.png`

### T2-401 — 1366 × 768

Expected:

- No panel overlap.
- Timeline/context scrolling remains usable.
- Header controls fit.
- Map remains operational.

Evidence:

- `.codex/test-artifacts/operations-1366x768.png`

### T2-402 — 1024 × 768 breakpoint

Expected:

- Layout switches intentionally at the configured breakpoint.
- No simultaneous desktop/mobile duplicate content.
- No clipped map or inaccessible ticker.

## Phase 5 — Live Resilience Tests

### T2-500 — Disconnect/reconnect

Use browser network controls, Playwright context settings, or another safe method:

1. Load populated `/operations`.
2. Capture current event count, plan version, and agent states.
3. Go offline or block WebSocket connectivity.
4. Observe disconnected/reconnecting UI.
5. Restore connectivity.

Expected:

- Last valid timeline, plan, agents, map, and context remain visible.
- Error/banner is concise.
- Reconnect uses bounded backoff.
- Only one socket exists after recovery.
- Rehydration does not roll back or duplicate state.
- Error banner clears after recovery.

Evidence:

- `.codex/test-artifacts/disconnected-state.png`
- `.codex/test-artifacts/reconnected-state.png`
- Sanitized reconnect timing and connection counts.

### T2-501 — Live stale-snapshot race

Use a deterministic local test harness or browser interception:

1. Delay `/api/state`.
2. Allow newer WebSocket event and plan messages.
3. Resolve the older HTTP snapshot.

Expected:

- New event remains.
- New plan remains current.
- Snapshot-only history merges.
- No duplicates.
- Ready agents do not regress.

If a live harness is impractical, automated integration tests are required. Unit tests alone must explicitly cover every listed assertion.

## Phase 6 — Accessibility Must Be Exercised

### T2-600 — Keyboard-only flow

Complete these without a mouse:

- Navigate `/` to `/operations` and back.
- Operate Mapbox controls.
- Open overflow menu.
- Switch mobile tabs.
- Open/close plan, layers, and restart sheets.
- Cancel and confirm restart.

Expected:

- Logical focus order.
- Visible focus.
- No keyboard traps except intentional modal focus containment.

### T2-601 — Accessibility tree and names

Inspect browser accessibility tree or use an available audit tool.

Verify:

- Landmark hierarchy.
- Route title/navigation names.
- Map accessible name and non-visual spatial summary.
- Severity/risk not color-only.
- Tabs expose correct role/name/state.
- Dialog titles/descriptions are associated.
- Restart pending/result announcements.
- Icon-only controls have accessible names.

### T2-602 — Browser zoom 200%

Test `/` and `/operations` at 200% browser zoom.

Expected:

- Essential content remains reachable.
- No destructive overlap.
- Focus indicators remain visible.
- Controls do not disappear behind the ticker.

### T2-603 — Reduced motion

Enable `prefers-reduced-motion: reduce` in the browser.

Expected:

- Event and plan updates minimize animation.
- No perpetual pulsing.
- Map/UI movement is restrained.
- Functionality remains intact.

## Phase 7 — Evidence and Result Integrity

### T2-700 — No unsupported claims

Before finalizing `.codex/test-results-2.md`, audit every Pass claim:

- Browser Pass requires browser execution and evidence.
- Unit Pass requires a named test and output.
- Code inspection must be labeled inspection, not Pass for behavior.
- Desktop restart cannot satisfy mobile restart.
- Missing-token fallback cannot satisfy tokened Mapbox initialization.
- One desktop viewport cannot satisfy responsive/mobile coverage.

### T2-701 — Defect ownership

For every issue, distinguish among:

- Frontend defect.
- Backend defect.
- Documentation/contract drift.
- Environment/tooling blocker.
- Test infrastructure gap.

If frontend parsing does not support actual backend fields, report it as a frontend compatibility defect even if backend documentation is also stale.

## Required Results Format

Create `.codex/test-results-2.md` with:

1. Environment and tested diff identity.
2. Automated command results.
3. New-test coverage matrix.
4. Actual backend memory-shape table.
5. Mapbox live results.
6. Mobile test results.
7. Responsive screenshots table.
8. Disconnect/reconnect results.
9. Accessibility results.
10. Expected versus actual for every test ID.
11. Evidence paths.
12. Defects prioritized by severity.
13. Blocked tests and manual-review instructions.
14. One final recommendation.

## Manual Review Template for Blocked Tests

Use this exact structure for every blocked test:

```markdown
### BLOCKED — T2-___: Test name

- Reason:
- Attempts made:
- What remains unknown:
- Shipping risk:
- Manual steps for the user:
  1.
  2.
  3.
- Evidence the user should return:
- Suggested next action after evidence:
```

## Final Recommendation Rules

Choose exactly one:

- **Ready** — all mandatory Mapbox, mobile, snapshot compatibility, reconnect, responsive, and accessibility critical paths pass with evidence.
- **Ready with minor issues** — all mandatory critical paths pass; only documented medium/low non-critical defects remain.
- **Not ready** — any critical path fails.
- **Not ready pending manual verification** — any mandatory critical test is blocked, including live Mapbox, mobile restart, state integrity, or reconnect.

The agent must not choose “Ready” or “Ready with minor issues” while mandatory tests are blocked.

## Definition of Done

- Actual backend snapshot aliases are supported and verified.
- New automated tests cover every review fix.
- Mapbox loads with the configured token and real controls/layers are exercised.
- Mobile 390 × 844 and 360 × 800 flows are exercised.
- Mobile restart is confirmed end-to-end.
- Desktop breakpoints are captured.
- Disconnect/reconnect is exercised live.
- Keyboard, accessibility tree, 200% zoom, and reduced motion are exercised.
- Sanitized screenshots exist under `.codex/test-artifacts/`.
- Every blocked test is reported to the user with manual-review steps.
- `.codex/test-results-2.md` contains evidence-backed conclusions.
- The final recommendation follows the strict rules above.
