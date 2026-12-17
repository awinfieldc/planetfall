# Shared 3D toolkit: first extraction

PLANETFALL, Stillwater and Lost Valley can share a small, MIT-licensed runtime toolkit without sharing game mechanics, assets, or scene ownership.

## Pilot: adaptive rendering
`src/core/FrameBudget.ts` is dependency-free TypeScript. It consumes real frame intervals, selects one of three resolution scales, rejects long suspension gaps and recovers more slowly than it lowers resolution. PLANETFALL integrates it into rendering only; the mission clock, seeded world, collisions, controls and saved quality settings remain unchanged. Hidden tabs skip rendering; screenshot checkpoints restore the original quality cap.

The module does not measure GPU time or guarantee 60 FPS. Measure device results before extracting a stable public package.

## Proposed shared boundaries

| Module | Scope | Candidate games |
| --- | --- | --- |
| Frame budget | resolution scaling, timing, render metrics | all three |
| Input | pointer/touch intent, dead zones, remapping | all three |
| Lifecycle | visibility, cleanup, context loss | all three |
| Scene streaming | spatial chunks, distance bands and object reuse | Lost Valley, Stillwater, PLANETFALL |
| Wildlife behavior | generic steering, perception, reaction events | Stillwater, Lost Valley |
| Test harness | real-input routes, diagnostics, frame timing and screenshots | all three |

Keep assets, story, character behaviors, mission state and platform deploy configuration in their game repositories. No game imports another game.

## Extraction gates

1. Validate the pilot against PLANETFALL's full release checks and real devices.
2. Inspect the exact source of the current Stillwater and Lost Valley builds, identify adapters and verify rights to dependencies and assets. Do not publish private hosting configuration or credentials.
3. Port the frame governor behind a per-game adapter, verify visuals and behavior are preserved, then compare median and p95 frame time, draw calls, and memory before/after on identical routes.
4. Only after two independent integrations, extract the pure controller into a dedicated public tooling repository with MIT license, examples, tests, versioning, and a contributor guide. Check whether the previously referenced threejs-game-skills already exists before creating a duplicate.

No cross-game code, publishing change or performance guarantee is implied by this design.
