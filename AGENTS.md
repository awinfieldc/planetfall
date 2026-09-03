# PLANETFALL engineering rules

## Product boundary

PLANETFALL is a standalone, desktop-first browser game. The milestone is one
complete 8–12 minute planetary-exploration mission: fly, land, deploy the
rover, scan and recover five artifacts, survive an electrical storm, return,
launch, escape, and replay. Multiplayer, accounts, online saves, backend
services, monetization, extra planets, crafting, and runtime AI characters are
out of scope until this loop is proven.

## Repository separation

This repository (`awinfieldc/planetfall`) is the canonical game source. The
`awinfieldc/threejs-game-skills` repository is reusable tooling only. Never put
game source in the skills fork and never modify the skills fork to make this
game work. Sites is a hosting destination, not the source of truth.

## Engineering rules

- TypeScript strict mode, Vite, Three.js, and modular ownership boundaries.
- Keep state transitions explicit and testable; do not hide mission logic in UI.
- Route gameplay randomness through the seeded RNG. Never use `Math.random`.
- Prefer a stable kinematic controller and simple collision proxies over a
  physics dependency unless a measured gameplay need justifies one.
- Dispose geometries, materials, textures, listeners, timers, audio nodes, and
  animation handles on restart/unmount.
- Clamp frame delta and pause/reduce simulation when the page is hidden.
- Test hooks must be namespaced under `window.__PLANETFALL_TEST_HOOKS__` and
  may inspect or move to safe named checkpoints only; they must not execute
  arbitrary code.
- Keep debug diagnostics development-only or explicitly hidden by default.

## Visual and audio standard

The game should read as premium retro-futurist aerospace: authored ship and
rover silhouettes, atmospheric planet, readable terrain landmarks, practical
materials, restrained cream/amber/cyan/red instrumentation, strong lighting,
and event-driven VFX. Glow is an accent, not a substitute for form. HUDs are
game overlays, not dashboards. Procedural Web Audio is the offline fallback;
generated assets require credentials and must never be called by the client.

## Required verification

Before a release claim, run `npm run check`, `npm run test:e2e`, a production
preview, the canvas inspector, desktop and small-viewport screenshots, and a
manual playtest of the real input path including failure/restart and victory.
Required unit coverage includes seeded determinism, placement validity, state
transitions, damage clamping, artifact count, victory eligibility, and settings
persistence. Browser checks must record console/page errors and nonblank canvas
evidence.

## Deployment policy

Push only source-controlled files and the exact tested commit to `main`.
Never commit credentials, `.env` files, caches, temporary captures, or build
output. A Sites hosting metadata file is safe to commit because it contains an
opaque project identifier, not credentials; tokens must never be written into
it. A Sites version must be saved from the pushed commit and then deployed
owner-only. Never make the Site public without explicit approval. LocalStorage
is the only persistence for this milestone.
