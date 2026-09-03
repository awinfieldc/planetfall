import type { QualityMode } from '../game/types';

export type PlanetfallSettings = {
  sensitivity: number;
  volume: number;
  reducedMotion: boolean;
  quality: QualityMode;
};

export const DEFAULT_SETTINGS: PlanetfallSettings = {
  sensitivity: 1,
  volume: 0.7,
  reducedMotion: false,
  quality: 'high',
};

const SETTINGS_KEY = 'planetfall.settings.v1';
const BEST_TIME_KEY = 'planetfall.best-time.v1';

export function sanitizeSettings(input: Partial<PlanetfallSettings> | null | undefined): PlanetfallSettings {
  return {
    sensitivity: clampNumber(input?.sensitivity, 0.5, 1.8, DEFAULT_SETTINGS.sensitivity),
    volume: clampNumber(input?.volume, 0, 1, DEFAULT_SETTINGS.volume),
    reducedMotion: input?.reducedMotion === true,
    quality: input?.quality === 'performance' ? 'performance' : 'high',
  };
}

export function loadSettings(storage: Storage | undefined = getStorage()): PlanetfallSettings {
  if (!storage) return { ...DEFAULT_SETTINGS };
  try {
    const parsed: unknown = JSON.parse(storage.getItem(SETTINGS_KEY) ?? 'null');
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SETTINGS };
    return sanitizeSettings(parsed as Partial<PlanetfallSettings>);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: PlanetfallSettings, storage: Storage | undefined = getStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(sanitizeSettings(settings)));
  } catch {
    // Settings are a convenience; a blocked localStorage must not stop flight.
  }
}

export function loadBestTime(storage: Storage | undefined = getStorage()): number | null {
  if (!storage) return null;
  const value = Number(storage.getItem(BEST_TIME_KEY));
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function recordBestTime(seconds: number, storage: Storage | undefined = getStorage()): number {
  const current = loadBestTime(storage);
  const best = current === null ? seconds : Math.min(current, seconds);
  if (storage) {
    try {
      storage.setItem(BEST_TIME_KEY, String(best));
    } catch {
      // Ignore storage quota/privacy errors.
    }
  }
  return best;
}

export function formatMissionTime(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return '—:——';
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const remainder = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}

function clampNumber(value: number | undefined, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function getStorage(): Storage | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
