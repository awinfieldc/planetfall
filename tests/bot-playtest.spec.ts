import { expect, test } from '@playwright/test';

type BotReport = {
  seed: number;
  framesAdvanced: number;
  distanceTravelled: number;
  softlockWindows: number;
  scannerPulses: number;
  artifactsRecovered: number;
  finalState: string;
  errors: string[];
};

function angleDelta(target: number, current: number): number {
  let delta = target - current;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

test('real-input recovery bot completes a seeded mission without a softlock', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chrome', 'Bot playtest uses desktop keyboard input; mobile intent coverage is in visual.spec.ts.');
  test.setTimeout(90_000);

  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.__PLANETFALL_TEST_HOOKS__));
  await page.evaluate(() => {
    const hooks = window.__PLANETFALL_TEST_HOOKS__;
    hooks?.seed(4219);
    hooks?.setCheckpoint('surface-exploration');
  });
  await expect.poll(() => page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.state)).toBe('exploration');

  const start = await page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.frame ?? 0);
  let distanceTravelled = 0;
  let softlockWindows = 0;
  let scannerPulses = 0;
  let previousPosition = await page.evaluate(() => window.__PLANETFALL_TEST_HOOKS__?.getEntities().rover);
  let stagnantSamples = 0;

  const driveTo = async (target: { x: number; z: number }, maxSamples = 180): Promise<void> => {
    let heldSteer: 'KeyA' | 'KeyD' | null = null;
    await page.keyboard.down('KeyW');
    await page.keyboard.down('ShiftLeft');
    try {
      for (let sample = 0; sample < maxSamples; sample += 1) {
        const state = await page.evaluate(() => ({
          snapshot: window.__PLANETFALL_DIAGNOSTICS__,
          entities: window.__PLANETFALL_TEST_HOOKS__?.getEntities(),
        }));
        const rover = state.entities?.rover;
        if (!rover) throw new Error('Bot could not read rover diagnostics.');
        const dx = target.x - rover.x;
        const dz = target.z - rover.z;
        const distance = Math.hypot(dx, dz);
        if (distance < 1.18) break;

        const desiredHeading = Math.atan2(dx, -dz);
        const delta = angleDelta(desiredHeading, rover.heading);
        const steer = delta > 0.12 ? 'KeyA' : delta < -0.12 ? 'KeyD' : null;
        if (steer !== heldSteer) {
          if (heldSteer) await page.keyboard.up(heldSteer);
          if (steer) await page.keyboard.down(steer);
          heldSteer = steer;
        }

        if (previousPosition) {
          const stepDistance = Math.hypot(rover.x - previousPosition.x, rover.z - previousPosition.z);
          distanceTravelled += stepDistance;
          if (stepDistance < 0.025 && distance > 1.5) stagnantSamples += 1;
          else stagnantSamples = 0;
          if (stagnantSamples >= 8) {
            softlockWindows += 1;
            stagnantSamples = 0;
          }
        }
        previousPosition = rover;
        await page.waitForTimeout(100);
      }
    } finally {
      if (heldSteer) await page.keyboard.up(heldSteer);
      await page.keyboard.up('KeyW');
      await page.keyboard.up('ShiftLeft');
    }
  };

  const artifactCount = async (): Promise<number> => page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.artifactsCollected ?? 0);
  for (let index = 0; index < 5; index += 1) {
    const artifact = await page.evaluate((artifactIndex) => window.__PLANETFALL_TEST_HOOKS__?.getEntities().artifacts[artifactIndex], index);
    if (!artifact) throw new Error(`Bot could not read artifact ${index + 1}.`);
    const cooldown = await page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.scannerCooldown ?? 1);
    if (cooldown < 0.02) {
      await page.keyboard.press('KeyQ');
      scannerPulses += 1;
    }
    await driveTo(artifact);
    await page.keyboard.press('KeyE');
    await expect.poll(artifactCount, { timeout: 3_000 }).toBe(index + 1);
  }

  await expect.poll(() => page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.state)).toBe('returnToShip');
  const ship = await page.evaluate(() => window.__PLANETFALL_TEST_HOOKS__?.getEntities().ship);
  if (!ship) throw new Error('Bot could not read landed ship diagnostics.');
  await driveTo(ship, 120);
  await page.keyboard.press('KeyE');
  await expect.poll(() => page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.state), { timeout: 3_000 }).toBe('boarding');
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyE');
  await expect.poll(() => page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.state), { timeout: 3_000 }).toBe('launch');
  await expect.poll(() => page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.state), { timeout: 12_000 }).toBe('victory');

  const report: BotReport = {
    seed: 4219,
    framesAdvanced: (await page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.frame ?? 0)) - start,
    distanceTravelled: Number(distanceTravelled.toFixed(2)),
    softlockWindows,
    scannerPulses,
    artifactsRecovered: await artifactCount(),
    finalState: await page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.state ?? 'unknown'),
    errors,
  };
  console.warn(`BOT_PLAYTEST_REPORT ${JSON.stringify(report)}`);
  await testInfo.attach('bot-playtest.json', { body: JSON.stringify(report, null, 2), contentType: 'application/json' });
  expect(report.framesAdvanced).toBeGreaterThan(100);
  expect(report.distanceTravelled).toBeGreaterThan(10);
  expect(report.softlockWindows).toBeLessThanOrEqual(1);
  expect(report.artifactsRecovered).toBe(5);
  expect(report.finalState).toBe('victory');
  expect(errors).toEqual([]);
});
