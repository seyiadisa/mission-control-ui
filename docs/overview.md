# Mission Control: Earthquake Response — Project Overview

## What Is This?

Mission Control is a multi-agent AI system that coordinates earthquake disaster response through a live operational dashboard.

Five specialized AI agents — each with a distinct role — analyze incoming seismic events in real time, propose rescue and recovery actions, debate resource priorities, and produce an evolving mission plan. The user watches this process unfold on a dark-themed command center dashboard.

This is not a chatbot. It is an AI operations center for disaster response.

---

## Why Earthquake?

Earthquakes are more compelling than wildfire for this hackathon:

**More complex response.** Wildfire is mostly about containment. Earthquake triggers cascading failures — collapsed buildings, trapped survivors, hospital overload, infrastructure damage, aftershock risk, displacement, water/sanitation crisis. More agents have more to disagree about.

**More data-rich.** Seismographs, building integrity assessments, population density maps, aftershock predictions, hospital capacity, road status, shelter availability. Every agent has genuinely different data to reason over.

**More emotionally resonant.** The Venezuela twin earthquakes (June 24, 2026) killed 3,889 people, injured 16,740, left 17,907 homeless, and damaged 60,000 buildings. Judges will immediately understand the stakes.

**More practical.** Earthquake response is a global problem. The system could apply to any seismic event worldwide.

**More visually dramatic.** Aftershock waves, building collapse zones, rescue team deployments, hospital capacity bars — the dashboard naturally looks urgent.

---

## The Real-World Context

On June 24, 2026, two earthquakes struck Venezuela:

| Detail | Value |
|--------|-------|
| Magnitudes | 7.2 and 7.5 (38 seconds apart) |
| Epicenter | Near Caracas and La Guaira |
| Deaths | 3,889 |
| Injured | 16,740 |
| Homeless | 17,907 |
| Buildings damaged | 60,000+ |
| Shelters | 80+ temporary camps |
| Estimated damage | $6.7 billion (6% of GDP) |

The response was hampered by:
- Degraded healthcare system
- Limited heavy machinery for rescue
- Communication breakdowns
- Aftershock risk keeping rescuers cautious
- Water/sanitation crisis in shelters

Mission Control demonstrates how AI agents could coordinate a faster, more effective response by continuously analyzing data, proposing actions, and explaining reasoning — all visible in real time.

---

## How It Works

```
Earthquake strikes.
        │
        ▼
Mission Control activates.
        │
        ▼
Events arrive one by one:
  • Twin earthquakes detected (7.2 + 7.5)
  • Building collapses reported
  • Hospital capacity warning
  • Aftershock detected
  • Road access blocked
  • International aid arriving
  • Water contamination in shelters
  • Rescue teams winding down (72hr window)
  • Weather forecast changes
  • Fire breaks out in damaged gas lines
        │
        ▼
Each event is sent to all five agents simultaneously.
        │
        ▼
Each agent independently analyzes the event
and produces a recommendation.
        │
        ▼
The Commander agent receives all recommendations,
resolves conflicts, and issues a mission plan.
        │
        ▼
The dashboard updates in real time.
        │
        ▼
The next event arrives.
The cycle repeats until the mission stabilizes.
```

The events are predefined (we know what will happen). The reasoning is genuine AI — each agent calls Gemma and produces real analysis. The experience feels live.

---

## Separation of Concerns

The system has three distinct layers. Each has a single responsibility.

### Layer 1: Presentation (Frontend)

**Owns:** Everything the user sees and interacts with.

- Dashboard layout (header, timeline, plan, agent cards)
- Real-time updates via WebSocket
- Animations (timeline sliding in, agent cards pulsing, plan updating)
- Dark theme, NASA-inspired visual design
- No business logic. No AI. Just rendering.

**Does not know:** How agents work, what LLM is being used, how events are generated.

**Built with:** Next.js, React, Tailwind CSS, Framer Motion.

---

### Layer 2: Orchestration (Backend)

**Owns:** The flow of information. When an event arrives, who processes it, and how results get back to the frontend.

- FastAPI server with WebSocket endpoint
- Event engine (drives the demo timeline)
- Orchestrator (receives events, dispatches to agents, collects results)
- Mission memory (tracks what happened, current state, plan history)
- Agent registration and lifecycle

**Does not know:** What the dashboard looks like, how animations work, which LLM provider is being used.

**Does know:** Which agents exist, what order events arrive in, how to broadcast to connected clients.

**Built with:** Python, FastAPI, WebSockets.

---

### Layer 3: Intelligence (AI Agents + LLM)

**Owns:** All reasoning. Each agent analyzes events and produces recommendations.

- Five specialized agents (Overwatch, Sentinel, Atlas, Pulse, Aegis)
- Each agent has a focused system prompt defining its role and output format
- Each agent calls Gemma (via Fireworks AI or AMD MI300X vLLM)
- Commander synthesizes all agent outputs into a mission plan

**Does not know:** How the dashboard renders, how events are scheduled, what WebSocket messages look like.

**Does know:** The current mission context, what events have happened, what other agents recommended.

**Built with:** Google Gemma 4, OpenAI-compatible API, Pydantic models.

---

## Visual: How the Layers Connect

```
┌─────────────────────────────────────────────────────┐
│  PRESENTATION                                        │
│  Next.js Dashboard                                   │
│  ┌───────────┐ ┌──────────┐ ┌──────────────────┐    │
│  │ Timeline   │ │ Plan     │ │ Agent Cards      │    │
│  └─────┬─────┘ └────┬─────┘ └────────┬─────────┘    │
│        └─────────────┼────────────────┘              │
│                      │ WebSocket                     │
├──────────────────────┼───────────────────────────────┤
│  ORCHESTRATION       │                                │
│  FastAPI Backend     │                                │
│  ┌───────────┐ ┌─────▼──────┐ ┌──────────────────┐  │
│  │ Event     │ │ WebSocket  │ │ Mission Memory   │  │
│  │ Engine    │ │ Server     │ │ (State)          │  │
│  └─────┬─────┘ └─────┬──────┘ └──────────────────┘  │
│        └─────────────┼────────────────┘              │
│                      │                                │
├──────────────────────┼───────────────────────────────┤
│  INTELLIGENCE        │                                │
│  AI Agents           │                                │
│  ┌───────┐┌───────┐┌─▼──────┐┌───────┐┌───────┐    │
│  │Over-  ││Senti- ││Atlas   ││Pulse  ││Aegis  │    │
│  │watch  ││nel    ││        ││       ││       │    │
│  └───┬───┘└───┬───┘└───┬────┘└───┬───┘└───┬───┘    │
│      └────────┴────────┼────────┴────────┘          │
│                        ▼                             │
│               ┌────────────────┐                     │
│               │   Gemma 4 LLM  │                     │
│               │ (Fireworks or  │                     │
│               │  AMD MI300X)   │                     │
│               └────────────────┘                     │
└─────────────────────────────────────────────────────┘
```

---

## The Five Agents

| Agent | Callsign | Role | What It Does |
|-------|----------|------|--------------|
| Commander | Overwatch | Decision maker | Synthesizes recommendations, issues mission plans, resolves conflicts |
| Intelligence | Sentinel | Situation analyst | Reads damage reports, tracks aftershock patterns, summarizes field data |
| Logistics | Atlas | Resource coordinator | Manages rescue teams, heavy machinery, supply routes, international aid |
| Medical | Pulse | Health operations | Monitors hospital capacity, triage priorities, shelter health risks |
| Risk | Aegis | Hazard forecaster | Predicts aftershock risk, building collapse probability, secondary hazards |

Each agent is independent. They do not talk to each other directly. The Commander sees all their outputs and makes the final call.

---

## The Demo Story

| Time | What Happens | What the Dashboard Shows |
|------|-------------|------------------------|
| 06:32 | Twin earthquakes strike (7.2 + 7.5) | Mission activates. All agents start thinking. |
| 06:35 | Building collapses reported | Intelligence confirms widespread damage. Risk scores rise. |
| 06:38 | Hospital capacity critical | Medical recommends triage protocol changes. |
| 06:41 | Aftershock detected (5.8) | Risk warns of further collapse risk. Commander pauses rescue in red zones. |
| 06:44 | Road to La Guaira blocked | Logistics reroutes supply convoys. |
| 06:47 | International aid arrives | Logistics coordinates landing and deployment. |
| 06:50 | Water contamination in shelters | Medical recommends emergency water treatment. |
| 06:53 | 72-hour rescue window closing | Commander debates extending search operations. |
| 06:56 | Weather forecast: heavy rain | Risk warns of mudslide potential. Commander adjusts priorities. |
| 06:59 | Mission stabilizes | Rescue transitions to recovery. Mission complete. |

The narrative arc: impact → chaos → adaptation → stabilization.

---

## What Makes This Different

**Not a chatbot.** There is no text input. No "Ask AI." The dashboard is the product.

**Not independent bots.** The agents analyze simultaneously, the Commander synthesizes their conflicting recommendations, and the system visibly adapts. You watch reasoning happen.

**Not a static demo.** The LLM produces genuine analysis each time. The same events will produce slightly different reasoning runs. The dashboard updates in real time.

**Not generic.** One scenario (earthquake), done exceptionally well. Not a framework that could do anything — a focused system that does one thing memorably.

**Timely.** The Venezuela earthquakes happened two weeks ago. Judges will immediately understand the real-world relevance.

---

## Technology at a Glance

| Layer | Technology | Why |
|-------|-----------|-----|
| Frontend | Next.js + Tailwind + Framer Motion | Fast to build, beautiful animations, dark theme |
| Backend | Python + FastAPI + WebSockets | Real-time communication, async support |
| AI Framework | Google ADK (optional) | Multi-agent orchestration, but plain Python works too |
| LLM | Google Gemma 4 | Open model, runs on AMD, wins the Gemma prize |
| Compute (dev) | Fireworks AI | Zero setup, instant Gemma API, $50 coupon |
| Compute (demo) | AMD Instinct MI300X | Hackathon GPU, proves AMD usage, wins prizes |
| Communication | WebSocket JSON stream | Real-time, simple, no polling |

---

## What Judges See

1. **A 2-3 minute video** showing the dashboard activating, agents thinking, plans updating, and the mission resolving.
2. **A slide deck** explaining the vision, architecture, and why AMD.
3. **A GitHub repository** with clean code, clear README, and working demo.
4. **Optionally, a live demo** running on AMD hardware.

They should walk away thinking: "That looked like a real emergency operations center. The agents actually disagreed with each other and the Commander resolved it. I've never seen that before."

---

## Constraints (What We Are NOT Building)

- No authentication or user accounts
- No database
- No chat interface
- No maps API
- No notifications
- No mobile app
- No admin panel
- No historical analytics

Everything that does not appear in the demo does not exist in the MVP.

---

## Team Split

| Person | Focus | Touches |
|--------|-------|---------|
| Developer A | Backend | Agents, orchestration, event engine, WebSocket server, LLM integration |
| Developer B | Frontend | Dashboard, timeline, agent cards, animations, deployment, demo video |

Both should understand the full architecture. Neither should need to touch the other's layer during development — the WebSocket JSON contract is the interface.

---

## One Sentence

> Mission Control is a multi-agent AI earthquake response coordinator where five Gemma-powered agents analyze seismic events, debate resource allocation, and produce evolving mission plans — all visible on a live command center dashboard.
