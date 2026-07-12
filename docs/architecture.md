# Mission Control: Earthquake Response — Architecture

## Team Size: 2 | Timeline: 24 hours | Track: 3 (Unicorn)

---

# 1. High-Level Architecture

```
┌─────────────────────────────────────────────────────┐
│                   FRONTEND (Next.js)                │
│                                                     │
│  ┌─────────────┐  ┌──────────┐  ┌───────────────┐  │
│  │  Dashboard   │  │ Timeline │  │  Agent Cards   │  │
│  │  (Main View) │  │ (Left)   │  │  (Right Panel) │  │
│  └──────┬──────┘  └────┬─────┘  └───────┬───────┘  │
│         │              │                │           │
│         └──────────────┼────────────────┘           │
│                        │                            │
│                   WebSocket Client                  │
│                        │                            │
└────────────────────────┼────────────────────────────┘
                         │
                    WebSocket (ws://)
                         │
┌────────────────────────┼────────────────────────────┐
│                   BACKEND (FastAPI + ADK)           │
│                        │                            │
│                   WebSocket Server                  │
│                        │                            │
│              ┌─────────┴──────────┐                 │
│              │  Event Orchestrator │                 │
│              └─────────┬──────────┘                 │
│                        │                            │
│    ┌───────────────────┼───────────────────┐        │
│    │                   │                   │        │
│    ▼                   ▼                   ▼        │
│ ┌──────────┐     ┌──────────┐        ┌──────────┐  │
│ │ Event    │     │ Agent    │        │ Mission  │  │
│ │ Engine   │     │ Runtime  │        │ Memory   │  │
│ │          │     │ (ADK)    │        │          │  │
│ └──────────┘     └────┬─────┘        └──────────┘  │
│                       │                             │
│     ┌────────┬────────┼────────┬────────┐           │
│     ▼        ▼        ▼        ▼        ▼           │
│  ┌──────┐┌──────┐┌──────┐┌──────┐┌──────────┐      │
│  │Over- ││Senti-││Atlas ││Pulse ││ Aegis    │      │
│  │watch ││nel   ││      ││      ││          │      │
│  │(Cmd) ││(Int) ││(Log) ││(Med) ││ (Risk)   │      │
│  └──────┘└──────┘└──────┘└──────┘└──────────┘      │
│                       │                             │
│                       ▼                             │
│              ┌─────────────────┐                    │
│              │   Gemma (AMD)   │                    │
│              │  via vLLM/Ollama│                    │
│              └─────────────────┘                    │
└─────────────────────────────────────────────────────┘
```

---

# 2. Backend Architecture

## 2.1 Directory Structure

```
backend/
├── main.py                 # FastAPI app + WebSocket endpoint
├── config.py               # Settings, event schedule, agent configs
├── models.py               # Pydantic models for events, decisions, agent output
├── llm_client.py           # Adaptive LLM client (Fireworks / MI300X vLLM)
├── event_engine.py         # Predefined event queue + timing logic
├── orchestrator.py         # Receives events, dispatches to agents, collects results
├── mission_memory.py       # In-memory state: current plan, history, risk scores
├── agents/
│   ├── __init__.py
│   ├── base.py             # BaseAgent class (shared interface)
│   ├── overwatch.py        # Commander agent
│   ├── sentinel.py         # Intelligence agent
│   ├── atlas.py            # Logistics agent
│   ├── pulse.py            # Medical agent
│   └── aegis.py            # Risk agent
├── prompts/
│   ├── overwatch.txt       # Commander system prompt
│   ├── sentinel.txt        # Intelligence system prompt
│   ├── atlas.txt           # Logistics system prompt
│   ├── pulse.txt           # Medical system prompt
│   └── aegis.txt           # Risk system prompt
├── requirements.txt
└── .env                    # FIREWORKS_API_KEY, GEMMA_ENDPOINT
```

## 2.2 Requirements (`requirements.txt`)

```
fastapi>=0.115.0
uvicorn[standard]>=0.32.0
websockets>=13.0
pydantic>=2.0
httpx>=0.27.0
openai>=1.0.0
python-dotenv>=1.0.0
```

## 2.3 Core Components

### Event Engine (`event_engine.py`)

The event engine drives the demo. Events are predefined with timestamps but processed dynamically by agents.

```python
from pydantic import BaseModel
from typing import Optional
from enum import Enum

class EventSeverity(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"

class MissionEvent(BaseModel):
    timestamp: str              # e.g. "06:32"
    event_type: str             # e.g. "earthquake_detected"
    severity: EventSeverity
    title: str                  # e.g. "Twin Earthquakes Detected"
    description: str            # e.g. "7.2 and 7.5 magnitude, 38 seconds apart"
    affected_agents: list[str]  # Which agents should respond
    metadata: Optional[dict] = None
```

**Demo Event Sequence:**

| # | Time | Event | Severity | Agents |
|---|------|-------|----------|--------|
| 1 | 06:32 | Twin earthquakes (7.2 + 7.5) | CRITICAL | all |
| 2 | 06:35 | Building collapses reported | CRITICAL | sentinel, atlas, pulse |
| 3 | 06:38 | Hospital capacity critical | HIGH | pulse, overwatch |
| 4 | 06:41 | Aftershock (5.8) | HIGH | aegis, sentinel, atlas |
| 5 | 06:44 | Road to La Guaira blocked | MEDIUM | atlas |
| 6 | 06:47 | International aid arrives | MEDIUM | atlas, overwatch |
| 7 | 06:50 | Water contamination in shelters | HIGH | pulse, aegis |
| 8 | 06:53 | 72-hour rescue window closing | CRITICAL | all |
| 9 | 06:56 | Heavy rain forecast | HIGH | aegis, atlas, pulse |
| 10 | 06:59 | Mission stabilizes | LOW | all |

### Agent Base Class (`agents/base.py`)

All five agents share a common interface so the orchestrator can treat them uniformly.

```python
from abc import ABC, abstractmethod
from models import MissionEvent, AgentResponse
from mission_memory import MissionMemory

class BaseAgent(ABC):
    def __init__(self, name: str, callsign: str):
        self.name = name
        self.callsign = callsign
        self.status = "idle"
        self.last_output = None

    @abstractmethod
    async def analyze(self, event: MissionEvent, memory: MissionMemory) -> AgentResponse:
        """Process an event and return a structured response."""
        pass

    def get_status(self) -> dict:
        return {
            "name": self.name,
            "callsign": self.callsign,
            "status": self.status,
            "last_output": self.last_output
        }
```

### Agent Response Model (`models.py`)

```python
class AgentResponse(BaseModel):
    agent_name: str
    callsign: str
    timestamp: str
    analysis: str                    # Natural language reasoning
    recommendation: str              # What this agent proposes
    confidence: float                # 0.0 - 1.0
    priority_change: Optional[str]   # e.g. "increase", "decrease", "maintain"
    resources_needed: Optional[list[str]] = None
    risk_score: Optional[float] = None

class MissionPlan(BaseModel):
    version: int
    timestamp: str
    overall_risk: str                # "LOW", "MEDIUM", "HIGH", "CRITICAL"
    actions: list[str]
    reasoning: str
    confidence: float
```

### Agent Implementations

Each agent calls Gemma via a shared LLM client.

**Example: Sentinel (Intelligence) Agent**

```python
from llm_client import LLMClient
from agents.base import BaseAgent
from models import MissionEvent, AgentResponse
from mission_memory import MissionMemory

llm = LLMClient()

class SentinelAgent(BaseAgent):
    def __init__(self):
        super().__init__(name="Intelligence", callsign="Sentinel")

    async def analyze(self, event: MissionEvent, memory: MissionMemory) -> AgentResponse:
        self.status = "thinking"

        prompt = f"""You are Sentinel, the Intelligence Analyst in an earthquake command center.

Current event:
Type: {event.event_type}
Severity: {event.severity}
Description: {event.description}

Mission context:
{memory.get_context()}

Analyze this event. Provide:
1. A situation summary (2-3 sentences)
2. Your recommendation
3. Confidence level (0.0-1.0)
4. Threat level (LOW/MEDIUM/HIGH/CRITICAL)

Respond in JSON format."""

        response = llm.chat(
            messages=[
                {"role": "system", "content": "You are an earthquake intelligence analyst. Always respond in valid JSON."},
                {"role": "user", "content": prompt}
            ]
        )
        parsed = self._parse_response(response, event.timestamp)

        self.status = "idle"
        self.last_output = parsed.analysis
        return parsed
```

### Orchestrator (`orchestrator.py`)

```python
import asyncio
from typing import Callable
from models import MissionEvent, AgentResponse, MissionPlan
from agents.base import BaseAgent
from mission_memory import MissionMemory

class Orchestrator:
    def __init__(self):
        self.agents: dict[str, BaseAgent] = {}
        self.memory = MissionMemory()
        self.broadcast: Callable = None  # Set by main.py

    def register_agent(self, agent: BaseAgent):
        self.agents[agent.callsign.lower()] = agent

    async def process_event(self, event: MissionEvent) -> MissionPlan:
        # 1. Broadcast event to frontend
        await self.broadcast({
            "type": "event",
            "data": event.dict()
        })

        # 2. All agents analyze simultaneously
        tasks = [
            agent.analyze(event, self.memory)
            for agent in self.agents.values()
        ]
        responses: list[AgentResponse] = await asyncio.gather(*tasks)

        # 3. Broadcast each agent's response
        for resp in responses:
            await self.broadcast({
                "type": "agent_response",
                "data": resp.dict()
            })

        # 4. Commander synthesizes
        commander = self.agents.get("overwatch")
        plan = await commander.synthesize(responses, self.memory, event)

        # 5. Update memory
        self.memory.add_event(event, responses, plan)

        # 6. Broadcast updated plan
        await self.broadcast({
            "type": "mission_plan",
            "data": plan.dict()
        })

        return plan
```

### Mission Memory (`mission_memory.py`)

```python
from models import MissionEvent, AgentResponse, MissionPlan

class MissionMemory:
    def __init__(self):
        self.events: list[MissionEvent] = []
        self.responses: list[list[AgentResponse]] = []
        self.plans: list[MissionPlan] = []
        self.current_risk = "LOW"
        self.version = 0

    def add_event(self, event, responses, plan):
        self.events.append(event)
        self.responses.append(responses)
        self.plans.append(plan)
        self.version += 1
        self.current_risk = plan.overall_risk

    def get_context(self) -> str:
        """Return formatted context string for agent prompts."""
        lines = []
        for e in self.events[-3:]:  # Last 3 events
            lines.append(f"- {e.timestamp}: {e.description}")
        if self.plans:
            latest = self.plans[-1]
            lines.append(f"Current plan v{latest.version}: {', '.join(latest.actions)}")
        lines.append(f"Current risk level: {self.current_risk}")
        return "\n".join(lines)
```

### FastAPI + WebSocket (`main.py`)

```python
import asyncio
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from event_engine import EventEngine
from orchestrator import Orchestrator
from agents.overwatch import OverwatchAgent
from agents.sentinel import SentinelAgent
from agents.atlas import AtlasAgent
from agents.pulse import PulseAgent
from agents.aegis import AegisAgent

app = FastAPI(title="Mission Control API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

orchestrator = Orchestrator()
event_engine = EventEngine()
connected_clients: list[WebSocket] = []

# Register agents
orchestrator.register_agent(OverwatchAgent())
orchestrator.register_agent(SentinelAgent())
orchestrator.register_agent(AtlasAgent())
orchestrator.register_agent(PulseAgent())
orchestrator.register_agent(AegisAgent())

# Broadcast to all connected frontends
async def broadcast(message: dict):
    dead = []
    for ws in connected_clients:
        try:
            await ws.send_json(message)
        except:
            dead.append(ws)
    for ws in dead:
        connected_clients.remove(ws)

orchestrator.broadcast = broadcast

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    connected_clients.append(websocket)

    try:
        for event in event_engine.get_events():
            await asyncio.sleep(event.delay_seconds)
            await orchestrator.process_event(event)

        await broadcast({"type": "mission_complete", "data": {}})

    except WebSocketDisconnect:
        connected_clients.remove(websocket)

@app.get("/api/status")
async def status():
    return {
        "mission": "Earthquake Response",
        "agents": {k: v.get_status() for k, v in orchestrator.agents.items()},
        "version": orchestrator.memory.version
    }
```

## 2.4 Infrastructure & Resources

### What We Have

| Resource | Access | Purpose |
|----------|--------|---------|
| **Hackathon GPU** (MI300X) | `notebooks.amd.com/hackathon` | Self-host Gemma for the "AMD compute" demo |
| **Fireworks AI coupon** | `FW-LABLAB-VJCE` ($50) | Immediate Gemma API access, zero setup |
| **$100 AMD Dev Cloud credits** | AMD AI Developer Program | Additional MI300X instances if needed |

### Two-Path LLM Strategy

```
                    ┌─────────────────────────┐
                    │    LLM Client Layer      │
                    │                         │
                    │   if GPU_AVAILABLE:      │
                    │     → vLLM on MI300X    │
                    │   else:                  │
                    │     → Fireworks API      │
                    └────────────┬────────────┘
                                 │
                    ┌────────────┴────────────┐
                    │                         │
              ┌─────▼──────┐          ┌───────▼───────┐
              │ Fireworks   │          │ MI300X GPU    │
              │ (immediate) │          │ (hackathon)   │
              │ Gemma 4 26B │          │ Gemma 4 26B   │
              └─────────────┘          └───────────────┘
```

### LLM Client (`llm_client.py`)

```python
import os
from openai import OpenAI

class LLMClient:
    def __init__(self):
        self.gpu_endpoint = os.getenv("GEMMA_ENDPOINT")
        self.fireworks_key = os.getenv("FIREWORKS_API_KEY")
        self.fireworks_model = "accounts/fireworks/models/gemma-4-26b-a4b-it"
        self.gpu_model = "google/gemma-4-26b-a4b-it"

    @property
    def client(self) -> OpenAI:
        if self.gpu_endpoint:
            return OpenAI(base_url=self.gpu_endpoint, api_key="EMPTY")
        return OpenAI(
            api_key=self.fireworks_key,
            base_url="https://api.fireworks.ai/inference/v1"
        )

    @property
    def model(self) -> str:
        return self.gpu_model if self.gpu_endpoint else self.fireworks_model

    @property
    def active_backend(self) -> str:
        return "AMD MI300X (vLLM)" if self.gpu_endpoint else "Fireworks AI (Gemma)"

    def chat(self, messages: list[dict], temperature=0.3, max_tokens=500) -> str:
        response = self.client.chat.completions.create(
            model=self.model,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens
        )
        return response.choices[0].message.content
```

## 2.5 Agent System Prompts

**`prompts/overwatch.txt`** (Commander)
```
You are Overwatch, the Incident Commander in an earthquake emergency operations center.
You receive recommendations from specialist agents and synthesize them into a mission plan.
You make final decisions on rescue team deployment, resource allocation, and priority changes.
Consider the 72-hour rescue window. Prioritize saving lives over property.
Always respond in JSON with: actions (list), reasoning (string), confidence (float), overall_risk (string).
```

**`prompts/sentinel.txt`** (Intelligence)
```
You are Sentinel, the Intelligence Analyst. You monitor damage reports, aftershock data, and field observations.
You summarize the situation, identify affected areas, and track infrastructure status.
Focus on building collapse patterns, survivor locations, and communication status.
Always respond in JSON with: analysis (string), recommendation (string), confidence (float), threat_level (string).
```

**`prompts/atlas.txt`** (Logistics)
```
You are Atlas, the Logistics Coordinator. You manage rescue teams, heavy machinery, supply routes, and international aid.
You recommend deployments, reroute around blocked roads, and coordinate incoming resources.
Track which zones have been searched and which need heavy equipment.
Always respond in JSON with: analysis (string), recommendation (string), confidence (float), resources_needed (list).
```

**`prompts/pulse.txt`** (Medical)
```
You are Pulse, the Medical Operations Lead. You monitor hospital capacity, triage priorities, and shelter health risks.
You recommend evacuation zones, medical resource allocation, and disease prevention measures.
Watch for overcrowding, water contamination, and vaccine-preventable illness in shelters.
Always respond in JSON with: analysis (string), recommendation (string), confidence (float), evacuation_zones (list).
```

**`prompts/aegis.txt`** (Risk)
```
You are Aegis, the Risk Analyst. You predict aftershock probability, assess building stability, and identify secondary hazards.
You provide risk scores for different zones and forecast conditions for the next 6-24 hours.
Consider mudslide risk from rain, gas line damage, and structural weakening from aftershocks.
Always respond in JSON with: analysis (string), recommendation (string), confidence (float), risk_score (float), forecast (string).
```

---

# 3. Frontend Architecture

## 3.1 Directory Structure

```
frontend/
├── app/
│   ├── layout.tsx              # Root layout (dark theme, fonts)
│   ├── page.tsx                # Main dashboard page
│   └── globals.css             # Tailwind + custom styles
├── components/
│   ├── Dashboard.tsx           # Main container layout
│   ├── MissionHeader.tsx       # Status bar + mission title
│   ├── MissionTimeline.tsx     # Left panel: event timeline
│   ├── AgentPanel.tsx          # Right panel: agent cards
│   ├── AgentCard.tsx           # Individual agent status card
│   ├── MissionPlan.tsx         # Center: current action plan
│   └── EventFeed.tsx           # Incoming event ticker
├── hooks/
│   └── useWebSocket.ts         # WebSocket connection + state
├── lib/
│   ├── types.ts                # TypeScript interfaces
│   └── utils.ts                # Helpers (time formatting, etc.)
├── public/
│   └── favicon.ico
├── tailwind.config.ts
├── package.json
├── next.config.js
└── tsconfig.json
```

## 3.2 TypeScript Types (`lib/types.ts`)

```typescript
export type EventSeverity = "low" | "medium" | "high" | "critical";

export interface MissionEvent {
  timestamp: string;
  event_type: string;
  severity: EventSeverity;
  title: string;
  description: string;
  affected_agents: string[];
}

export interface AgentResponse {
  agent_name: string;
  callsign: string;
  timestamp: string;
  analysis: string;
  recommendation: string;
  confidence: number;
  priority_change?: string;
  resources_needed?: string[];
  risk_score?: number;
}

export interface MissionPlan {
  version: number;
  timestamp: string;
  overall_risk: string;
  actions: string[];
  reasoning: string;
  confidence: number;
}

export interface AgentStatus {
  name: string;
  callsign: string;
  status: "idle" | "thinking" | "responding";
  last_output: string | null;
}

export type WSMessage =
  | { type: "event"; data: MissionEvent }
  | { type: "agent_response"; data: AgentResponse }
  | { type: "mission_plan"; data: MissionPlan }
  | { type: "mission_complete"; data: {} };
```

## 3.3 Dashboard Layout (`components/Dashboard.tsx`)

```
┌──────────────────────────────────────────────────────────┐
│                    MissionHeader                         │
│  MISSION CONTROL | EQ RESPONSE | Risk: CRITICAL | v3    │
├────────────────┬────────────────────────┬────────────────┤
│                │                        │                │
│  Mission       │    Mission Plan        │   Agent        │
│  Timeline      │    (Center)            │   Panel        │
│                │                        │                │
│  06:32 ─── 🔴  │   CURRENT PLAN         │  ┌──────────┐ │
│  06:35 ─── 🏚  │                        │  │Overwatch │ │
│  06:38 ─── 🏥  │   □ Deploy Urban SAR   │  │ ⚡ v3    │ │
│  06:41 ─── 📐  │   □ Evacuate Zone A    │  └──────────┘ │
│  06:44 ─── 🚧  │   □ Reroute Convoy B   │  ┌──────────┐ │
│  06:47 ─── ✈  │   □ Emergency Water     │  │ Sentinel  │ │
│  06:50 ─── 💧  │                        │  │ 📡 idle  │ │
│                │   Reasoning:           │  └──────────┘ │
│                │   "72-hour window      │  ┌──────────┐ │
│                │    closing requires    │  │  Atlas   │ │
│                │    immediate shift     │  │ 🚛 idle  │ │
│                │    to recovery..."     │  └──────────┘ │
│                │                        │  ┌──────────┐ │
│                │   Confidence: 82%      │  │  Pulse   │ │
│                │                        │  │ 🏥 idle  │ │
│                │                        │  └──────────┘ │
│                │                        │  ┌──────────┐ │
│                │                        │  │  Aegis   │ │
│                │                        │  │ ⚠️ idle  │ │
│                │                        │  └──────────┘ │
├────────────────┴────────────────────────┴────────────────┤
│                    Event Feed (Bottom)                    │
│  🔴 Twin earthquakes 7.2+7.5 | 🏚 60K buildings damaged │
└──────────────────────────────────────────────────────────┘
```

## 3.4 WebSocket Hook (`hooks/useWebSocket.ts`)

```typescript
"use client";
import { useEffect, useRef, useState } from "react";
import { WSMessage, MissionEvent, AgentResponse, MissionPlan, AgentStatus } from "@/lib/types";

export function useWebSocket(url: string) {
  const ws = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [events, setEvents] = useState<MissionEvent[]>([]);
  const [responses, setResponses] = useState<AgentResponse[]>([]);
  const [plans, setPlans] = useState<MissionPlan[]>([]);
  const [agents, setAgents] = useState<Record<string, AgentStatus>>({});
  const [missionComplete, setMissionComplete] = useState(false);

  useEffect(() => {
    ws.current = new WebSocket(url);

    ws.current.onopen = () => setConnected(true);

    ws.current.onmessage = (e) => {
      const msg: WSMessage = JSON.parse(e.data);

      switch (msg.type) {
        case "event":
          setEvents((prev) => [...prev, msg.data]);
          msg.data.affected_agents.forEach((a) => {
            setAgents((prev) => ({
              ...prev,
              [a.toLowerCase()]: {
                ...prev[a.toLowerCase()],
                status: "thinking",
              },
            }));
          });
          break;

        case "agent_response":
          setResponses((prev) => [...prev, msg.data]);
          setAgents((prev) => ({
            ...prev,
            [msg.data.callsign.toLowerCase()]: {
              name: msg.data.agent_name,
              callsign: msg.data.callsign,
              status: "idle",
              last_output: msg.data.analysis,
            },
          }));
          break;

        case "mission_plan":
          setPlans((prev) => [...prev, msg.data]);
          break;

        case "mission_complete":
          setMissionComplete(true);
          break;
      }
    };

    ws.current.onclose = () => setConnected(false);

    return () => ws.current?.close();
  }, [url]);

  return { connected, events, responses, plans, agents, missionComplete };
}
```

---

# 4. Data Flow

```
Event Engine (predefined timer)
       │
       ▼
  Event emitted
       │
       ├──► WebSocket → Frontend (EventFeed)
       │
       ▼
  Orchestrator receives event
       │
       ├──► Broadcast "agents thinking" → Frontend
       │
       ▼
  asyncio.gather(agent.analyze() for all agents)
       │
       ├──► Each agent calls Gemma (via Fireworks or MI300X)
       │
       ├──► Each agent returns AgentResponse
       │
       ├──► WebSocket → Frontend (AgentCard updates)
       │
       ▼
  Commander.synthesize(all_responses)
       │
       ├──► Calls Gemma with all agent outputs
       │
       ├──► Returns MissionPlan
       │
       ├──► WebSocket → Frontend (MissionPlan update)
       │
       ▼
  MissionMemory updated
       │
       ▼
  Next event...
```

---

# 5. AMD / Gemma Integration

## Why This Wins the Gemma Prize

1. **Every agent call** goes through Gemma — five agents x ten events = 50 LLM calls minimum
2. **Concurrent reasoning** — multiple agents call Gemma simultaneously via `asyncio.gather`
3. **Gemma is the brain** — not a fallback, the primary reasoning engine
4. **AMD compute is visible** — architecture diagram shows Gemma on AMD, deployment on ROCm

## Deployment on AMD

```bash
# On AMD GPU machine
# 1. Pull AMD's vLLM image
docker pull rocm/vllm:latest

# 2. Start Gemma on MI300X
docker run -d --name gemma-vllm \
    --device=/dev/kfd --device=/dev/dri \
    --group-add video --ipc=host --shm-size=16g \
    -p 8000:8000 \
    rocm/vllm:latest \
    --model google/gemma-4-26b-a4b-it \
    --dtype bfloat16 \
    --max-model-len 32768 \
    --gpu-memory-utilization 0.85

# 3. Verify
curl http://localhost:8000/v1/models
```

---

# 6. Timeline

| Hour | Backend | Frontend |
|------|---------|----------|
| 0-2 | Project setup, models, config | Next.js setup, Tailwind, layout |
| 2-4 | Event engine, base agent class | WebSocket hook, types |
| 4-6 | Sentinel + Aegis agents | Dashboard shell, header |
| 6-8 | Atlas + Pulse agents | Timeline component |
| 8-10 | Overwatch (Commander) agent | Agent cards |
| 10-12 | Orchestrator + WebSocket | Mission plan display |
| 12-14 | End-to-end testing | Animations + polish |
| 14-16 | Bug fixes, timing | Bug fixes, responsive |
| 16-18 | — | Optional: building collapse viz |
| 18-20 | README, API docs | README, deployment |
| 20-22 | Slide deck | Demo video |
| 22-24 | Final testing, bug fixes | Final polish |

---

# 7. Win Criteria Checklist

- [ ] Five AI agents with distinct call signs
- [ ] Real-time dashboard (no chat)
- [ ] Animated mission timeline
- [ ] Agents think simultaneously
- [ ] Commander synthesizes conflicting recommendations
- [ ] Gemma as primary LLM (AMD compute)
- [ ] Clean, visually impressive UI
- [ ] 2-3 minute demo video
- [ ] Slide deck
- [ ] GitHub repository with clear README
- [ ] "Why AMD" slide in presentation

## Infrastructure Checklist

- [ ] Team registered on lablab.ai
- [ ] GPU allocation claimed at notebooks.amd.com/hackathon
- [ ] Fireworks AI coupon redeemed (`FW-LABLAB-VJCE`)
- [ ] Backend `.env` configured with API keys
- [ ] LLMClient switching between Fireworks / vLLM works
- [ ] Screenshot of Gemma running on MI300X (for submission)

---

# 8. Earthquake-Specific Advantages

| Advantage | Detail |
|-----------|--------|
| **Timely** | Venezuela twin earthquakes happened June 24, 2026 (2 weeks ago) |
| **Real stakes** | 3,889 dead, 16,740 injured, 17,907 homeless, 60K buildings damaged |
| **Complex response** | Rescue, medical, infrastructure, logistics, risk — more agent disagreement |
| **Data-rich** | Seismographs, building assessments, hospital capacity, shelter status, weather |
| **Emotional resonance** | Judges immediately understand why this matters |
| **Global relevance** | Earthquake response applies worldwide, not just one region |
| **Visual drama** | Aftershock waves, building collapse zones, rescue team movements |
