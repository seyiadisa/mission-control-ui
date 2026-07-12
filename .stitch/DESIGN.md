# Mission Control Design System

## Product character

Mission Control is a live earthquake-response operations console, not a chatbot or general analytics product. The interface should feel credible under pressure: dense, calm, exact, and humanitarian. Use NASA mission-control discipline with a contemporary industrial visual language. Avoid military targeting imagery, cyberpunk neon, glassmorphism, purple gradients, fake maps, and decorative telemetry.

## Platform and composition

- Desktop-first web application, composed for a 1920 x 1080 demo recording.
- One persistent dashboard with a slim mission header, three-column operational workspace, and bottom live event feed.
- Columns: mission timeline on the left (about 20%), current Commander plan in the center (about 48%), five agent cards on the right (about 32%).
- The Commander plan is the visual hero. The timeline establishes causality; agent cards provide evidence.
- No navigation sidebar, chat input, map, account controls, analytics pages, or admin surfaces.

## Color

- Command Black `#080C0E`: page background.
- Carbon `#0E1417`: primary panel surface.
- Graphite `#151D21`: raised or selected surface.
- Steel Line `#273238`: borders and separators.
- Bone `#E8E5DC`: primary text.
- Ash `#8E9BA0`: secondary text and labels.
- Signal Cyan `#48C7D9`: connection, incoming data, and active processing.
- Attention Amber `#F4B942`: warnings, thinking, and changed-plan emphasis.
- Critical Vermilion `#EF5B45`: critical incidents and operational danger.
- Stable Green `#5EBB85`: verified completion or stabilization only.
- Never rely on color alone; pair severity with labels, icons, or patterns.

## Typography

- Use a narrow, technical display face such as IBM Plex Sans Condensed or Archivo Narrow for mission titles, section labels, plan versions, and large operational numbers.
- Use IBM Plex Sans for readable analysis, recommendations, and actions.
- Use IBM Plex Mono for timestamps, confidence values, status labels, and event identifiers.
- Prefer uppercase micro-labels with deliberate tracking; preserve sentence case for reasoning and recommendations.

## Shape and surface

- Tight 2-6px corner radii; no pill-shaped cards.
- One-pixel borders, inset separators, and minimal elevation.
- Panels should look built into a console rather than floating above it.
- Use a faint technical grid or subtle noise texture only on the page background.
- Reserve stronger outlines for the newest event, active agents, and the current plan revision.

## Components

- Mission header: scenario, connection state, runtime status, overall risk, and plan version.
- Timeline item: timestamp, severity marker, title, description, and affected-agent tags.
- Mission plan: version, timestamp, overall risk, ordered actions, Commander reasoning, and confidence.
- Agent card: callsign, functional role, idle/thinking/ready state, analysis, recommendation, confidence, and optional structured datum.
- Event feed: a terse single-line ticker for the newest incoming event.
- Activation control: one restrained primary action used only before the mission starts.

## Motion guidance

- Motion explains the backend lifecycle: event enters, affected agents think together, responses settle as a batch, then the Commander plan revises.
- Use short fades, line sweeps, and restrained panel emphasis. Avoid perpetual pulsing or ornamental motion.
- The static design must remain understandable without animation.

## Content and data integrity

- Render only architecture-supported data: event details, affected agents, agent analysis/recommendation/confidence, optional resource/risk/priority fields, and versioned mission plans.
- Do not invent coordinates, hospital percentages, asset locations, recommendation acceptance, formal conflict states, or geographic visualizations.

