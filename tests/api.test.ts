// API boundary tests: validate the parse/validation layer that narrows
// `unknown` network payloads into typed models. Covers missing fields, bad
// severities, and the snapshot parser.

import { describe, expect, it } from "bun:test";
import {
  parseAgentResponse,
  parseEvent,
  parsePlan,
  parseScenario,
  parseStateSnapshot,
} from "@/lib/api";

describe("parseEvent", () => {
  it("returns null for non-objects", () => {
    expect(parseEvent(null)).toBeNull();
    expect(parseEvent("nope")).toBeNull();
  });
  it("defaults severity to medium for unknown values", () => {
    const e = parseEvent({ title: "x", event_type: "t", severity: "weird" });
    expect(e?.severity).toBe("medium");
  });
  it("preserves affected_agents", () => {
    const e = parseEvent({ affected_agents: ["A", 1, "B"] });
    expect(e?.affected_agents).toEqual(["A", "B"]);
  });
});

describe("parseAgentResponse", () => {
  it("requires a callsign", () => {
    expect(parseAgentResponse({ agent_name: "X" })).toBeNull();
  });
  it("keeps priority_change null vs string", () => {
    expect(parseAgentResponse({ callsign: "S", priority_change: null })?.priority_change).toBeNull();
    expect(parseAgentResponse({ callsign: "S", priority_change: "increase" })?.priority_change).toBe(
      "increase",
    );
  });
});

describe("parsePlan", () => {
  it("coerces overall_risk to a known value", () => {
    expect(parsePlan({ overall_risk: "CRITICAL" })?.overall_risk).toBe("CRITICAL");
    expect(parsePlan({ overall_risk: "banana" })?.overall_risk).toBe("MEDIUM");
  });
});

describe("parseScenario", () => {
  it("filters malformed events", () => {
    const s = parseScenario({
      name: "S",
      description: "d",
      agents: ["A"],
      event_count: 2,
      events: [{ title: "ok", event_type: "t" }, null, 42],
    });
    expect(s?.events).toHaveLength(1);
  });
});

describe("parseStateSnapshot", () => {
  it("returns null for malformed body", () => {
    expect(parseStateSnapshot(123)).toBeNull();
  });
  it("parses status, scenario, and agents", () => {
    const snap = parseStateSnapshot({
      status: "completed",
      scenario: { name: "S", description: "d", agents: ["A"], event_count: 0, events: [] },
      agents: [{ callsign: "A", name: "Agent", status: "thinking", last_output: null }],
    });
    expect(snap?.status).toBe("completed");
    expect(snap?.agents?.[0].status).toBe("thinking");
  });
});
