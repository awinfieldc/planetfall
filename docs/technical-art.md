# PLANETFALL technical art brief

## Renderable direction

PLANETFALL uses a late-sunset aerospace palette: dark blue-black space, warm
rust/clay terrain, cream survey hardware, amber navigation signals, cyan
archive signals, and red storm exposure. The camera keeps the next route
decision visible while the HUD echoes the same signal colors and square-grid
instrument language.

## Surface priorities

- Hero: the survey ship, recovery rover, landing beacon, and archive artifacts
  receive layered silhouettes, named functional parts, material contrast,
  emissive state cues, and simple gameplay proxies.
- Support: the bounded height-field, rocks, survey pylons, stars, horizon lines,
  and storm cloud bank are procedural and reusable; the rock field is
  instanced and the effect system is capped at 180 particles.

## Material and shader kit

`src/assets/ProceduralKit.ts` provides the shared role vocabulary used by the
scene: cream body, amber navigation, cyan archive, dark metal, warm metal,
rust, glass, radial signal sprites, seeded planet texture, and seeded surface
texture. The atmosphere is a single additive rim shader whose purpose is
planet separation, not scene fill. Emissive materials are reserved for engines,
beacons, artifacts, and scanner feedback.

## Lighting and VFX

The scene uses one shadow-casting directional key, hemisphere fill, cyan rim,
warm practical light, bounded fog, and ACES tone mapping. Landing, boost,
scanner, artifact recovery, damage, storm, and launch each have event-driven
bursts, pulses, trails, camera trauma, or audio cues. Reduced-motion mode
removes heavy shake and throttles storm lightning.

## Budget contract

The target is below 300 desktop draw calls / 750k triangles / 300 geometries /
60 textures and below 150 mobile draw calls / 300k triangles / 200 geometries /
40 textures. High mode caps DPR at 1.75; Performance mode caps it at 1.1 and
disables shadow updates. The storm lightning pool reuses six line geometries
and refreshes at 8 Hz instead of allocating lines per frame.

Measured production-preview worst views on an Apple M4 GPU:

| View | Calls | Triangles | Geometries | Textures | Budget |
| --- | ---: | ---: | ---: | ---: | --- |
| Desktop exploration | 114 | 34,810 | 68 | 8 | Within |
| Desktop storm | 109 | 32,874 | 65 | 8 | Within |
| Mobile exploration | 80 | 28,258 | 63 | 8 | Within |
| Mobile storm | 80 | 28,258 | 62 | 8 | Within |

No imported/generated runtime asset is present, so there are no GLB, FBX,
texture-atlas, animation-clip, or imported-file-size diagnostics to report.
