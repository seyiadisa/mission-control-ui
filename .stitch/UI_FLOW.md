# Mission Control UI Flow

## Primary screen

`Earthquake Response Dashboard` is the only MVP screen.

## State sequence

1. **Bootstrap / idle**
   - Scenario and current state load over HTTP.
   - WebSocket connection status is visible.
   - The dashboard shell is populated with the scenario, five ready agents, an empty timeline, and an `Activate Mission` action.
2. **Mission started**
   - `mission.started` changes runtime status to active.
   - The plan panel reads `Awaiting first assessment` until a mission plan arrives.
3. **Event received**
   - An `event` enters the left timeline and bottom event feed.
   - Only agents named by `affected_agents` show a thinking state.
4. **Agent responses received**
   - Each `agent_response` updates its matching card with analysis, recommendation, confidence, and optional supported fields.
   - Responses are presented as a rapid batch after parallel processing.
5. **Plan revised**
   - `mission_plan` updates the center panel, overall risk, confidence, and visible version.
   - Changed actions receive temporary emphasis without claiming which agent was accepted or rejected.
6. **Mission completed**
   - `mission_complete` changes runtime status to stabilized while preserving the final plan and full timeline.
7. **Error / disconnected**
   - Retain the last valid operational state.
   - Show a concise connection or runtime fault banner; never clear the dashboard.

## Review target

The Stitch pass should depict the active mission at plan version 4, immediately after a 5.8 aftershock. Aegis, Sentinel, and Atlas have produced recommendations; Overwatch has issued a revised high-risk plan. This state demonstrates the timeline, plan hierarchy, agent reasoning, severity system, and live-feed treatment in one frame.

