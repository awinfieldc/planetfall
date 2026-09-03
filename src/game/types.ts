import type * as THREE from 'three';

export const MISSION_STATES = [
  'boot',
  'title',
  'briefing',
  'orbitalFlight',
  'atmosphericApproach',
  'landing',
  'landed',
  'roverDeployment',
  'exploration',
  'artifactCollection',
  'stormEscalation',
  'returnToShip',
  'boarding',
  'launch',
  'escape',
  'victory',
  'failure',
  'paused',
] as const;

export type MissionState = (typeof MISSION_STATES)[number];
export type QualityMode = 'high' | 'performance';

export type InputIntent = {
  move: THREE.Vector2;
  look: THREE.Vector2;
  boostHeld: boolean;
  spaceHeld: boolean;
  interactPressed: boolean;
  scanPressed: boolean;
  pausePressed: boolean;
  mutePressed: boolean;
  restartPressed: boolean;
};

export type PlayerSnapshot = {
  position: { x: number; y: number; z: number };
  velocity: { x: number; y: number; z: number };
};

export type MissionSnapshot = {
  frame: number;
  state: MissionState;
  seed: number;
  artifactsCollected: number;
  artifactTotal: number;
  health: number;
  damageTaken: number;
  missionTime: number;
  scannerCooldown: number;
  stormLevel: number;
  stormDanger: number;
  player: PlayerSnapshot;
  complete: boolean;
  quality: QualityMode;
};

export type PlanetfallTestHooks = {
  seed: (value: number) => void;
  startMission: () => void;
  setState: (name: string) => void;
  setCheckpoint: (name: string) => void;
  collectAllArtifacts: () => void;
  completeMission: () => void;
  failMission: () => void;
  getSnapshot: () => MissionSnapshot;
  getEntities: () => PlanetfallEntitySnapshot;
  setPausedForScreenshot: (paused: boolean) => void;
  setReducedMotion: (enabled: boolean) => void;
  hideDebugUi: (hidden: boolean) => void;
  setQuality: (mode: QualityMode) => void;
};

export type PlanetfallEntitySnapshot = {
  ship: { x: number; y: number; z: number };
  rover: { x: number; y: number; z: number; heading: number };
  artifacts: Array<{ x: number; y: number; z: number; label: string; collected: boolean }>;
  storm: { x: number; z: number; active: boolean };
};

export type PlanetfallDiagnostics = MissionSnapshot & {
  renderer: {
    calls: number;
    triangles: number;
    geometries: number;
    textures: number;
  };
  activeEntities: number;
};
