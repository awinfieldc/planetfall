# PLANETFALL

PLANETFALL is a compact retro-futurist planetary exploration game built with
TypeScript, Vite, and Three.js. Fly a survey ship into the atmosphere, make a
controlled landing, drive a rover to scan five ancient artifacts, outlast the
electrical storm, and escape with the archive.

## Development

```bash
npm install
npm run dev
```

Useful checks:

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
npm run check
```

The game is intentionally dependency-light and uses localStorage for settings
and the best completion time. No login, backend, database, external API, or
runtime asset-generation service is required.

## Controls

- Ship: `W/S` thrust and brake, `A/D` strafe, `Space` landing assist, `Shift`
  boost, `E` interact.
- Rover: `W/S` accelerate/reverse, `A/D` steer, `Shift` boost, `Q` scanner,
  `E` collect/board.
- Global: `Esc` pause, `M` mute, `R` restart when safe.

Mouse movement gently biases the flight camera and the touch layout provides a
joystick plus action buttons on narrow/coarse-pointer screens.

## Architecture

See [docs/game-design.md](docs/game-design.md) for the player contract and
[docs/architecture.md](docs/architecture.md) for module ownership, update
order, and performance budgets. The browser QA strategy is in
[docs/testing.md](docs/testing.md).

## Repository boundary

`awinfieldc/planetfall` is the game repository. The related
`awinfieldc/threejs-game-skills` repository is tooling and is never a place for
PLANETFALL source code.
