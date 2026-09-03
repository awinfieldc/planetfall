import { describe, expect, it } from 'vitest';
import { isValidArtifactPlacement, seededArtifactPlacements } from '../../src/game/constants';
import { canTransition, MissionStateMachine } from '../../src/game/mission';
import { collectArtifactCount, clampHealthDamage, isVictoryEligible } from '../../src/game/rules';
import { DEFAULT_SETTINGS, sanitizeSettings } from '../../src/systems/Persistence';

describe('seeded planet generation', () => {
  it('returns identical artifact placements for the same seed', () => {
    expect(seededArtifactPlacements(4219)).toEqual(seededArtifactPlacements(4219));
    expect(seededArtifactPlacements(4219)).not.toEqual(seededArtifactPlacements(4220));
  });

  it('keeps every seeded artifact inside the reachable patch', () => {
    for (const placement of seededArtifactPlacements(4219)) expect(isValidArtifactPlacement(placement)).toBe(true);
  });
});

describe('mission state machine', () => {
  it('allows the complete mission route and rejects duplicate transitions', () => {
    const machine = new MissionStateMachine();
    expect(machine.transition('title')).toBe(true);
    expect(machine.transition('title')).toBe(false);
    machine.reset('orbitalFlight');
    for (const state of ['atmosphericApproach', 'landing', 'landed', 'roverDeployment', 'exploration', 'artifactCollection', 'stormEscalation', 'returnToShip', 'boarding', 'launch', 'escape', 'victory'] as const) expect(machine.transition(state)).toBe(true);
    expect(machine.state).toBe('victory');
  });

  it('supports pause and resume without losing the active state', () => {
    const machine = new MissionStateMachine();
    machine.reset('exploration');
    expect(machine.pause()).toBe(true);
    expect(machine.state).toBe('paused');
    expect(machine.resume()).toBe(true);
    expect(machine.state).toBe('exploration');
  });

  it('does not permit jumping from title to victory', () => {
    expect(canTransition('title', 'victory')).toBe(false);
  });
});

describe('mission rules', () => {
  it('clamps damage and never heals from an invalid hit', () => {
    expect(clampHealthDamage(20, 35)).toEqual({ health: 0, applied: 20 });
    expect(clampHealthDamage(20, -35)).toEqual({ health: 20, applied: 0 });
    expect(clampHealthDamage(100, 12)).toEqual({ health: 88, applied: 12 });
  });

  it('caps artifact collection at the mission total', () => {
    expect(collectArtifactCount(4, 5, true)).toBe(5);
    expect(collectArtifactCount(5, 5, true)).toBe(5);
    expect(collectArtifactCount(3, 5, false)).toBe(3);
  });

  it('requires artifacts, return, and escape for victory', () => {
    expect(isVictoryEligible(5, 5, true, true)).toBe(true);
    expect(isVictoryEligible(5, 5, false, true)).toBe(false);
    expect(isVictoryEligible(4, 5, true, true)).toBe(false);
  });
});

describe('settings persistence logic', () => {
  it('sanitizes partial or hostile values to safe local defaults', () => {
    expect(sanitizeSettings({ sensitivity: 9, volume: -1, reducedMotion: true, quality: 'performance' })).toEqual({ sensitivity: 1.8, volume: 0, reducedMotion: true, quality: 'performance' });
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
  });
});
