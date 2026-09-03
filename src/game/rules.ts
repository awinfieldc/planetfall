export function clampHealthDamage(health: number, damage: number, maxHealth = 100): { health: number; applied: number } {
  const safeHealth = Math.max(0, Math.min(maxHealth, health));
  const safeDamage = Math.max(0, Number.isFinite(damage) ? damage : 0);
  const nextHealth = Math.max(0, safeHealth - safeDamage);
  return { health: nextHealth, applied: safeHealth - nextHealth };
}

export function collectArtifactCount(current: number, total: number, collectionAttempted: boolean): number {
  if (!collectionAttempted) return Math.max(0, Math.min(total, current));
  return Math.min(total, Math.max(0, current) + 1);
}

export function isVictoryEligible(artifactsCollected: number, artifactTotal: number, returnedToShip: boolean, escapedAtmosphere: boolean): boolean {
  return artifactsCollected >= artifactTotal && returnedToShip && escapedAtmosphere;
}
