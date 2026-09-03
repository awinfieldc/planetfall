export const ARTIFACT_TOTAL = 5;
export const PLANET_RADIUS = 12.4;
export const PLANET_CENTER_Y = -11.45;
export const SURFACE_BASE_Y = PLANET_CENTER_Y + PLANET_RADIUS + 0.05;
export const SURFACE_HALF_WIDTH = 15.5;
export const SURFACE_HALF_DEPTH = 13.5;
export const LANDING_POSITION = { x: 0, y: SURFACE_BASE_Y + 2.1, z: 0 } as const;
export const SHIP_LANDED_POSITION = { x: 0, y: SURFACE_BASE_Y + 1.35, z: 5.4 } as const;
export const SHIP_START_POSITION = { x: 0, y: 5.2, z: 31 } as const;
export const ROVER_START_POSITION = { x: 0, z: 5.25 } as const;
export const SHIP_FLIGHT_SPEED = 8.8;
export const SHIP_FLIGHT_ACCELERATION = 5.4;
export const SHIP_BOOST_MULTIPLIER = 1.8;
export const ROVER_MAX_SPEED = 6.3;
export const ROVER_BOOST_MULTIPLIER = 1.45;
export const ROVER_ACCELERATION = 8.8;
export const ROVER_TURN_SPEED = 2.7;
export const SCANNER_COOLDOWN = 5.5;
export const STORM_START_ARTIFACT = 2;
export const STORM_DAMAGE_INTERVAL = 0.72;
export const STORM_DAMAGE = 9;
export const STORM_DANGER_RADIUS = 4.5;
export const STORM_SPEED = 1.65;
export const SAFE_RETURN_RADIUS = 2.1;
export const MAX_HEALTH = 100;

export type ArtifactPlacement = { x: number; z: number; label: string };

export const ARTIFACT_ANCHORS: readonly ArtifactPlacement[] = [
  { x: -8.7, z: -3.6, label: 'LENS / A' },
  { x: 7.6, z: -4.8, label: 'LENS / B' },
  { x: -7.1, z: 6.6, label: 'LENS / C' },
  { x: 7.9, z: 5.6, label: 'LENS / D' },
  { x: 0.5, z: -9.2, label: 'LENS / E' },
];

export const OBJECTIVES: Record<string, string> = {
  title: 'Ready the flight recorder',
  briefing: 'Review the descent brief',
  orbitalFlight: 'Reach the landing beacon',
  atmosphericApproach: 'Match the beacon glide path',
  landing: 'Hold steady for touchdown',
  landed: 'Deploy the recovery rover',
  roverDeployment: 'Systems check in progress',
  exploration: 'Sweep the surface for relics',
  artifactCollection: 'Recover the remaining relics',
  stormEscalation: 'Keep moving — storm line inbound',
  returnToShip: 'Return to the landed ship',
  boarding: 'Board the ship and prepare launch',
  launch: 'Clear the surface',
  escape: 'Escape the atmosphere',
  victory: 'Mission complete',
  failure: 'Restart the mission',
  paused: 'Mission paused',
};

export function sampleSurfaceHeight(x: number, z: number, seed: number): number {
  const phase = (seed % 997) * 0.007;
  const broad = Math.sin(x * 0.34 + phase) * 0.24 + Math.cos(z * 0.28 - phase * 1.7) * 0.2;
  const ridge = Math.sin((x + z) * 0.62 + phase * 2.2) * 0.08;
  const basin = Math.exp(-((x * x) / 120 + ((z - 1.8) * (z - 1.8)) / 90)) * -0.1;
  return broad + ridge + basin;
}

export function seededArtifactPlacements(seed: number): ArtifactPlacement[] {
  let state = (seed ^ 0x9e3779b9) >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return ARTIFACT_ANCHORS.map((anchor, index) => ({
    ...anchor,
    x: Math.max(-SURFACE_HALF_WIDTH + 1.2, Math.min(SURFACE_HALF_WIDTH - 1.2, anchor.x + (next() - 0.5) * 1.25)),
    z: Math.max(-SURFACE_HALF_DEPTH + 1.2, Math.min(SURFACE_HALF_DEPTH - 1.2, anchor.z + (next() - 0.5) * 1.25)),
    label: `LENS / ${String.fromCharCode(65 + index)}`,
  }));
}

export function isValidArtifactPlacement(placement: ArtifactPlacement): boolean {
  return (
    placement.x > -SURFACE_HALF_WIDTH + 0.7 &&
    placement.x < SURFACE_HALF_WIDTH - 0.7 &&
    placement.z > -SURFACE_HALF_DEPTH + 0.7 &&
    placement.z < SURFACE_HALF_DEPTH - 0.7 &&
    Math.abs(sampleSurfaceHeight(placement.x, placement.z, 1)) < 0.8
  );
}
