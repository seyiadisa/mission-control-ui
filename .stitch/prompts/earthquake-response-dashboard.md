# Earthquake Response Dashboard

Create a high-fidelity desktop web dashboard for a live multi-agent AI earthquake response mission. It should feel like a credible humanitarian emergency operations console: dark, calm, dense, exact, and built for rapid decisions. The center Commander plan must dominate the hierarchy.

**DESIGN SYSTEM (REQUIRED):**
- Platform: Desktop web, designed at 1920 x 1080.
- Theme: Dark industrial humanitarian command center inspired by NASA mission-control discipline, without military targeting imagery or cinematic sci-fi effects.
- Background: Command Black (#080C0E) with an extremely subtle technical grid or noise.
- Panel Surface: Carbon (#0E1417); selected surfaces use Graphite (#151D21).
- Borders: Steel Line (#273238), thin and integrated.
- Primary Text: Bone (#E8E5DC).
- Secondary Text: Ash (#8E9BA0).
- Active Data: Signal Cyan (#48C7D9).
- Warning: Attention Amber (#F4B942).
- Critical: Critical Vermilion (#EF5B45).
- Stabilized: Stable Green (#5EBB85), used sparingly.
- Typography: IBM Plex Sans Condensed or Archivo Narrow for headings, IBM Plex Sans for prose, IBM Plex Mono for timestamps and status data.
- Shapes: tight 2-6px radii, no floating glass cards, no oversized pills.
- Accessibility: severity always has a text label or icon in addition to color.

**PAGE STRUCTURE:**
1. **Mission Header:** A slim full-width control bar reading `MISSION CONTROL / EARTHQUAKE RESPONSE`, with `CARACAS + LA GUAIRA`, a cyan `CONNECTED` indicator, amber `ACTIVE`, red `HIGH RISK`, and `PLAN v4`. Include mission time `06:41 VET`. No navigation menu or account controls.
2. **Left — Mission Timeline (20% width):** A vertical operational timeline with compact entries at 06:32 Twin Earthquakes Detected (critical), 06:35 Building Collapses Reported (critical), 06:38 Hospital Capacity Critical (high), and 06:41 Aftershock Detected M5.8 (high, selected/newest). Each item includes timestamp, severity label, short factual description, and tiny affected-agent call-sign tags. Use a precise illuminated timeline spine and controlled density.
3. **Center — Current Mission Plan (48% width):** The visual hero. Label `OVERWATCH COMMAND / PLAN v4`, timestamp 06:41, overall risk HIGH, confidence 84%. Show four ordered actions: suspend entry into structurally unstable red zones; redeploy Urban Search & Rescue to verified survivable voids; stage medical triage beyond collapse perimeters; reroute heavy equipment through the eastern access corridor. Below, show concise Commander reasoning explaining that the M5.8 aftershock raises secondary-collapse risk while the rescue window requires targeted operations rather than a full withdrawal. Include a subtle revision marker, not a celebratory success state.
4. **Right — Agent Panel (32% width):** Five stacked, compact console cards in this order: Overwatch / Incident Commander, Sentinel / Intelligence, Atlas / Logistics, Pulse / Medical, Aegis / Risk. Each has a clear callsign, role, small state label, confidence, one-sentence analysis, and one-sentence recommendation. Overwatch is visually elevated as `PLAN ISSUED`; Sentinel, Atlas, and Aegis are `READY`; Pulse is `IDLE / NOT TASKED`. Show optional structured fields only where relevant: Atlas resources `2 USAR teams · heavy lift`, Aegis risk score `0.81`, Sentinel priority `increase`. Do not label recommendations accepted, rejected, or in conflict.
5. **Bottom — Live Event Feed:** A narrow full-width ticker reading `INCOMING / 06:41 / AFTERSHOCK M5.8 DETECTED — SECONDARY COLLAPSE RISK ELEVATED`, with a restrained signal sweep treatment.

**INTERACTION AND CONTENT NOTES:**
- This is a data-rendering operations dashboard, not a chatbot. No text input.
- Do not include a geographic map, charts with invented data, hospital capacity percentages, asset coordinates, analytics navigation, or user profile controls.
- Make the reasoning legible enough for a hackathon judge to understand the event → specialist assessment → Commander plan relationship in one glance.
- Avoid purple gradients, neon cyberpunk glow, glassmorphism, giant KPI cards, excessive rounded corners, and decorative sci-fi HUD circles.
