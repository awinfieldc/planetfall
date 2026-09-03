/// <reference types="vite/client" />

import type { PlanetfallDiagnostics, PlanetfallTestHooks } from './game/types';

declare global {
  interface Window {
    __PLANETFALL_TEST_HOOKS__?: PlanetfallTestHooks;
    __THREE_GAME_TEST_HOOKS__?: PlanetfallTestHooks;
    __PLANETFALL_DIAGNOSTICS__?: PlanetfallDiagnostics;
    __THREE_GAME_DIAGNOSTICS__?: PlanetfallDiagnostics;
    webkitAudioContext?: typeof AudioContext;
  }
}

export {};
