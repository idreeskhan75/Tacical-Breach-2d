# Tactical Shooter

A fast-paced 2D tactical arena shooter built with **React, TypeScript, HTML5 Canvas, and Node.js/Express**. Fight through 20 escalating AI waves across two locked sectors, vanish into stealth crouch for close-range executions, scavenge dropped weapons, upgrade your loadout in the Armory, and take down the Wave 7 Juggernaut Commander.

**Live Demo:** [Play Tactical Shooter](https://ais-pre-g2d3x5ldsirq7au5a7qv6e-385623397371.asia-east1.run.app)

---

## Controls & How to Play

| Action | Key / Input |
| :--- | :--- |
| Move Left / Right | `A` / `D` or `←` / `→` |
| Jump / Climb Ladder | `W` or `↑` |
| Jetpack Thrusters | Hold `Space` (or `W` while airborne) |
| Sneak Crouch (Stealth Immunity + `3.5x` Close-Range Execution) | Hold `S` or `↓` |
| Aim & Fire | Mouse Cursor + `Left Click` |
| Reload Weapon | `R` |
| Throw Frag Grenade | `G` or `Right Click` |
| Swap Secondary Weapon | `Q` |
| Pick Up Weapon / Use Teleport Portal | `E` |
| Slide Dash *(when unlocked in Armory)* | `Shift` or `C` |
| Pause & Aim Assist Toggle (`Assisted` / `Manual`) | `Esc` |

### Core Objective
- **Waves 1–4 (Sector A):** Clear early rifleman, breacher, and sniper waves on Outpost Alpha. Difficulty scales smoothly per wave and per selected doctrine (`Recruit`, `Veteran`, `Spec Ops`).
- **Sector B Breach (Wave 5+):** Clearing Wave 4 unlocks **Gate Delta** on the east bulkhead wall—step up to the rift and press `E` to teleport into Sector B (Reactor Silo) and hunt remaining squads.
- **Bi-Wave Armory:** Every 2 cleared waves opens the Armory with 3 randomized permanent upgrades across Offense, Mobility, Defense, and Tactical perks.
- **Boss Fight (Wave 7 & Wave 20):** Break the Juggernaut Commander's kinetic shield to overheat its core (`2x` exposed damage) while dodging mortar strikes and EMP canisters.

---

## Key Features & Refinements

- **Dual-Sector Isolation:** Sector A and Sector B are separated by a sealed central bulkhead with strict physics boundaries, room-scoped camera clamping, radar fog, and locked teleportation progression until Wave 4 is cleared.
- **Line-of-Sight & Proximity Bot AI:** Hostile bots stay on local patrol until you enter the same sector, screen viewport, proximity range, and unobstructed eye-sight—ducking under catwalks or behind cover blocks enemy vision and gunfire.
- **Stealth Crouch & Execution Mechanic:** Crouching activates tactical stealth defense against enemy gunfire and grants a `3.5x` damage multiplier on close-range sneak eliminations.
- **Invisible Precision Aiming & Anti-Tunneling Ballistics:** Crosshair world coordinates sync every frame during movement and camera panning, with subtle smart headshot/chest assist (toggleable in the Pause Menu between `Assisted` and `Manual`) and swept collision detection so high-speed sniper rounds never skip past targets.
- **Adaptive AI Squad Commander:** An Express backend route (`/api/bot-tactics`) periodically requests structured JSON tactical directives (doctrine, flank priority, cover discipline, radio callout) from Gemini, with deterministic local squad logic as fallback.

---

## Under the Hood (Architecture & Trade-Offs)

- **Decoupled 60fps Canvas Loop vs. React UI:**
  All real-time simulation—physics, swept ballistics, particle emitters, camera smoothing, and bot state—runs inside an imperative `requestAnimationFrame` engine (`TacticalEngine`), keeping frame timing decoupled from React state. The React HUD (`GameHud`) polls at ~30fps for meters and minimap updates while modals (`TitleScreen`, `ArmoryModal`, `PauseModal`) pause simulation cleanly.
  *Trade-off:* Slightly more imperative state coordination between React callbacks and the engine class, in exchange for zero React re-render overhead during heavy firefights.

- **Swept Segment-vs-AABB Collision & Sightlines:**
  Fast projectiles (such as AWP rounds at `2400 px/s`) can travel farther than a bot's hitbox width in a single 16ms frame. Instead of point-in-box checks, bullets and bot line-of-sight rays use a parametric segment-vs-AABB intersection test (`segmentIntersectsRect`) against platforms, destructible cover barriers, and entity hitboxes, interpolating exact impact height for headshot checks.

- **Wave, Entity & State Lifecycle:**
  Each match resets all player perk multipliers, active animation loops, and input buffers deterministically. Defeated bots are flagged immediately when hit and cleared on the same frame after bullet/grenade resolution so dying enemies cannot fire ghost shots or trigger duplicate kill-feed/stat increments.

- **Full-Stack TypeScript Setup:**
  A single Node.js + Express server (`server.ts`) serves Vite middleware in development (or built `dist/` static assets in production) on port `3000`, binding the port immediately before async Vite startup while keeping API keys strictly server-side.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, HTML5 2D Canvas, Web Audio API (synthesized SFX)
- **Backend:** Node.js, Express, TypeScript (`tsx`)
- **AI Integration:** `@google/genai` (structured JSON tactical squad directives via `/api/bot-tactics`)

---

## Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (optional for AI bot directives)
cp .env.example .env
# Add your GEMINI_API_KEY in .env

# 3. Run in development (http://localhost:3000)
npm run dev

# Or build and run production server
npm run build
npm start
```

---

## How AI Was Used During Development

AI-assisted coding was used to accelerate initial game scaffolding, procedural Web Audio SFX synthesis, UI iterations, and the server-side Gemini squad commander endpoint. Core gameplay mechanics and edge cases—such as fixing high-velocity bullet tunneling, tightening line-of-sight raychecks under platforms/cover, isolating Sector A/B camera and physics bounds, stopping duplicate `requestAnimationFrame` loops on restart, and resetting perk state cleanly—were refined through iterative playtesting, debugging, and simulation checks.
