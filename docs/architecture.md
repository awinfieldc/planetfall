# PLANETFALL architecture

## Runtime boundaries

- `src/main.ts`: DOM bootstrap and lifecycle.
- `src/core`: renderer, animation loop, input intents, visibility handling.
- `src/game`: mission orchestration, state machine, constants, snapshot/test
  contracts.
- `src/entities`: ship, rover, planet, artifacts, storm, visual effects.
- `src/systems`: camera, HUD bridge, audio, persistence, diagnostics, seeded
  placement.
- `src/assets`: procedural material, texture, model, and VFX factories.
- `tests`: pure unit tests, browser interaction, screenshots, and bot playtest.

## Update order

```text
input -> mission transitions -> ship/rover movement -> storm/damage ->
artifact triggers -> effects/audio -> camera -> HUD/diagnostics -> render
```

Gameplay uses a stable transform-driven controller rather than a rigid-body
engine. The planet patch is a bounded height field; the rover clamps to the
sampled surface height and uses a simple unstuck reset. Collision proxies are
small spheres/radii and never depend on detailed meshes.

## Determinism

The seed feeds all terrain, artifact offsets, stars, storm phase, and effect
variation. The public `window.__PLANETFALL_TEST_HOOKS__` object can seed a run,
read a snapshot, and move to safe named checkpoints for test setup. It cannot
execute arbitrary code.

## Render and performance budget

Target 60 FPS on a modern Apple Silicon desktop and a graceful Performance
mode on smaller screens. Cap DPR at 1.75 in High and 1.1 in Performance, keep
shadows to one directional light, use shared materials and instanced stars,
keep the scene below 150 draw calls / 300k triangles on Performance, and cap
particles at 180. Page visibility pauses simulation while preserving a stable
render frame.

## Disposal and restart

`Game.startMission` removes old artifact instances and effects, clears storm
timers and audio loops, and reconstructs seeded placement; a changed seed
rebuilds the seeded planet and storm systems. `disposeObject3D` is used for
world-owned groups; input and audio remove their listeners/nodes on teardown.

## Hosting

Vite emits a relative-base static build. Sites packages `dist/` from the exact
pushed commit. There is no server runtime, database, authentication, or
secret-bearing environment configuration.
