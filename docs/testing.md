# PLANETFALL testing and release

## Local checks

- `npm run typecheck`: strict TypeScript.
- `npm run lint`: ESLint with TypeScript rules.
- `npm test`: deterministic mission, placement, damage, victory, and settings
  unit tests.
- `npm run test:e2e`: desktop/mobile Playwright checks plus the seeded real-input recovery bot and deterministic visual baselines.
- `npm run build`: production bundle.
- `npm run inspect:canvas`: nonblank pixels, renderer diagnostics, and budget
  metrics against the local dev server.

## Browser coverage

The suite checks title/briefing, start, canvas pixels, HUD, pause/resume,
controls/settings surfaces, responsive layout, seeded hooks, deterministic
victory, restart, page errors, console errors, and screenshot states. The bot
drives W/A/D/Shift/Q/E through the surface loop and reports frames, distance,
scanner pulses, artifact progression, and softlock windows. Visual baselines
are held under `artifacts/`; committed visual baselines live beside
`visual-regression.spec.ts` and are intentionally narrow, paused, and reduced-motion captures.

Visual baseline commands:

```bash
npx playwright test tests/visual-regression.spec.ts --update-snapshots
npx playwright test tests/visual-regression.spec.ts
```

## Manual playtest contract

On a real browser run, start from the title, fly with W/A/D/Space, land,
deploy, drive the rover, scan with Q, collect each artifact, enter and leave
the storm, return with E, board, launch, escape, win, and restart. Check console,
resizing, pause, audio unlock, camera framing, reachability, damage clarity,
and whether the player can always recover from a bad route.

## Release gates

Run the full check suite from a clean install, then production preview and
canvas inspection at desktop and small viewport. Push the exact tested commit
to `main`, save a Sites version from that commit, and deploy only after Sites
confirms owner-only access. A saved version or local preview is not deployment
proof; the final report must identify each separately.
