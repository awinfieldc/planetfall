import { expect, test } from '@playwright/test';

test('real keyboard flight reaches touchdown and deploys the rover', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chrome', 'Normal flight input is covered on desktop; mobile input is covered separately.');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/');
  await page.locator('#begin-mission').click();
  await page.locator('#briefing-start').click();
  await expect.poll(() => page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.state)).toBe('orbitalFlight');

  await page.keyboard.down('KeyW');
  await page.waitForTimeout(3_200);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(80);
  await page.keyboard.down('Space');
  await page.waitForTimeout(2_400);
  await page.keyboard.up('Space');
  await expect.poll(() => page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.state), { timeout: 8_000 }).toBe('landed');

  await page.keyboard.press('KeyE');
  await expect.poll(() => page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.state), { timeout: 4_000 }).toBe('exploration');
  expect(errors).toEqual([]);
});

test('deterministic mission checkpoint reaches victory and replay is valid', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chrome', 'Checkpoint control uses desktop test hooks; mobile layout is covered separately.');
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.__PLANETFALL_TEST_HOOKS__));
  await page.locator('#begin-mission').click();
  await page.locator('#briefing-start').click();
  await expect(page.locator('#hud')).toBeVisible();
  await page.evaluate(() => window.__PLANETFALL_TEST_HOOKS__?.setCheckpoint('surface-exploration'));
  await expect.poll(() => page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.state)).toBe('exploration');
  await page.evaluate(() => window.__PLANETFALL_TEST_HOOKS__?.collectAllArtifacts());
  await expect.poll(() => page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.artifactsCollected)).toBe(5);
  await page.evaluate(() => window.__PLANETFALL_TEST_HOOKS__?.completeMission());
  await expect(page.locator('#victory-screen')).toBeVisible();
  await expect(page.locator('#victory-title')).toHaveText('You made it out.');
  await page.screenshot({ path: testInfo.outputPath('victory-screen.png'), fullPage: true });
  await page.locator('#play-again').click();
  await expect(page.locator('#hud')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.state)).toBe('orbitalFlight');
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test('failure state explains the risk and retry returns to a valid mission', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chrome', 'Failure checkpoint uses desktop test hooks.');
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.__PLANETFALL_TEST_HOOKS__));
  await page.evaluate(() => window.__PLANETFALL_TEST_HOOKS__?.failMission());
  await expect(page.locator('#failure-screen')).toBeVisible();
  await expect(page.locator('#failure-copy')).toContainText('Hull integrity');
  await page.locator('#retry-mission').click();
  await expect(page.locator('#hud')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.health)).toBe(100);
});
