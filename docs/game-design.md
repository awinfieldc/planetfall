# PLANETFALL game design brief

## Player promise

You are the pilot who turns a hostile first-contact landing into a clean
archive recovery: read the planet, drive with intent, and leave before the sky
closes.

## Experience contract

- Feeling: calm aerospace procedure becoming urgent electrical survival.
- Primary verb: steer.
- Secondary verbs: boost, land, scan, collect, retreat, board, launch.
- Objective: recover five artifacts and return to the ship.
- Pressure: the storm escalates after the second artifact and peaks after the
  fifth; exposure drains hull integrity in a clearly telegraphed radius.
- Reward: artifact tones, archive progress, a stronger storm read, and a
  cinematic launch/victory beat.
- Fail/retry: hull reaches zero, the mission explains exposure, and restart is
  one input away with a fresh or repeatable seed.
- Skill expression: efficient route planning, scanner timing, braking before
  landmarks, and choosing when to leave a storm lane.
- Readability promise: the next action is always present in the objective rail,
  contextual prompt, scanner reticle, or storm telegraph.

## Core loop contract

> Player steers to achieve archive recovery while atmospheric approach and the
> moving electrical storm create risk; success gives mission progress and a
> launch sequence, failure costs the run but teaches through telegraphing and
> fast restart.

## Mission beats

1. Title and briefing establish the premise and controls.
2. Orbital flight teaches thrust and alignment; the landing beacon is visible
   within the first few seconds.
3. Atmospheric approach narrows the task to speed, position, and `E`/Space
   landing assist.
4. The rover deployment pad is a safe learning zone with the ship as a strong
   landmark.
5. Five seeded artifacts form a compact loop around the patch: two near the
   pad, two on opposing ridges, and one at the far scan point.
6. The storm enters after artifact two, crosses the patch in a readable band,
   and accelerates after artifact five without sealing the ship.
7. Return to ship is a relief beat; boarding and launch are short, controlled
   transitions rather than a second minigame.

## Level / encounter plan

- Spatial format: bounded tangent patch on a miniature spherical planetoid.
- Camera contract: flight camera keeps the beacon/planet ahead; surface camera
  frames rover, nearest landmark, and the storm horizon.
- Start: ship above the sunrise side of the planet, landing beacon centered
  below the approach line.
- First decision: align with the beacon or overshoot and spend time correcting.
- First threat: atmospheric drag and a soft speed envelope; the player gets
  landing assistance instead of an opaque fail.
- First reward: deployment confirmation and a visible artifact sweep.
- Landmarks: landing pad, mast, red survey pillars, north ridge, cyan scan
  tower, and the ship beacon.
- Escalation: storm warning at two artifacts, direct exposure at three, faster
  storm at five, then a safe return lane around the pad.
- Recovery beats: the pad is safe; artifact pickups pause storm damage briefly;
  returning to the ship clears the mission.
- Failure readability: warning band, lightning, HUD danger meter, hull tick,
  red vignette, and a single explanation on failure.
- Reuse: seeded artifact offsets, rock clusters, star positions, storm phase,
  and terrain noise produce replay variation without making a placement
  unreachable.

## Pacing and tuning knobs

The intended full run is 8–12 minutes for a new player, with a test-hook fast
path for deterministic QA. Flight is ~45–75 seconds, surface exploration is
~5–8 minutes, storm urgency is ~60–90 seconds, and launch/escape is ~20 seconds.
Named constants live in `src/game/constants.ts` and include ship acceleration,
rover speed, scanner cooldown, storm speed, storm radius, artifact positions,
and damage interval.

## Non-goals

No multiplayer, accounts, runtime LLM characters, extra planets, crafting,
inventory trees, monetization, cloud saves, or live service systems in this
milestone.
