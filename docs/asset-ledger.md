# PLANETFALL asset sourcing ledger

The browser build is intentionally offline at runtime: generation providers
are tooling inputs, never client dependencies.

## Credential probe

Command:

```text
bash /Users/winfield/.agents/skills/threejs-game-director/scripts/probe_asset_credentials.sh
```

Literal result:

```text
TRIPO_API_KEY=MISSING
GEMINI_API_KEY=MISSING
ELEVENLABS_API_KEY=MISSING
```

## Surface decisions

| Surface | Selected source | Evidence / blocker |
| --- | --- | --- |
| Survey ship hero | Procedural Three.js | Tripo credential missing; authored capsule hull, canopy, fins, engine pods, landing underside, and state cues in `Ship.ts`. |
| Recovery rover | Procedural Three.js | Tripo credential missing; authored chassis, canopy, bumper, wheels, mast, dish, and lamp in `Rover.ts`. |
| Cinder planet and terrain | Procedural Three.js | Gemini credential missing; seeded canvas textures and a bounded seeded height field in `Planet.ts`. |
| Archive artifacts | Procedural Three.js | Gemini/Tripo credentials missing; plinth, collar, faceted core, halo, idle motion, collection fade, and burst feedback in `Artifact.ts`. |
| Storm and landmarks | Procedural Three.js | Repeatable low-cost gameplay support kit; instanced rocks and pooled lightning preserve budget. |
| HUD, logo mark, and menu art | CSS/HTML | Gemini credential missing; authored typography, borders, icon-like glyphs, and responsive panels avoid a client asset dependency. |
| SFX and ambience | Procedural Web Audio | ElevenLabs credential missing; `AudioSystem.ts` synthesizes engine, scanner, pickup, storm, damage, launch, victory, and UI tones with user-gesture unlock. |

The missing provider credentials are the blocker for external hero generation;
the procedural fallback is documented rather than represented as generated
output. A future art pass can replace the ship or planet with a downloaded
GLB/texture set without changing mission state or collision ownership.
