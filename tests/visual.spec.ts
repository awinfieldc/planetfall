import { expect, test } from '@playwright/test';
import { PNG } from 'pngjs';

async function canvasSample(page: import('@playwright/test').Page): Promise<{ ok: boolean; variance: number; buckets: number }> {
  const canvas = page.locator('#game-canvas');
  const box = await canvas.boundingBox();
  if (!box || box.width < 32 || box.height < 32) return { ok: false, variance: 0, buckets: 0 };
  const image = PNG.sync.read(await canvas.screenshot());
  const colors = new Set<string>();
  let min = 255;
  let max = 0;
  for (let pixel = 0; pixel < image.width * image.height; pixel += Math.max(1, Math.floor((image.width * image.height) / 4096))) {
    const offset = pixel * 4;
    const r = image.data[offset];
    const g = image.data[offset + 1];
    const b = image.data[offset + 2];
    min = Math.min(min, r, g, b);
    max = Math.max(max, r, g, b);
    colors.add(`${r >> 4},${g >> 4},${b >> 4}`);
  }
  return { ok: max - min > 18 && colors.size > 8, variance: max - min, buckets: colors.size };
}

async function waitForGame(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => (window.__PLANETFALL_DIAGNOSTICS__?.frame ?? 0) > 10);
}

test('title, controls, settings, canvas, and mission start are readable', async ({ page }, testInfo) => {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  await waitForGame(page);
  await expect(page.locator('#title-heading')).toHaveText('PLANETFALL');
  await expect(page.locator('#begin-mission')).toBeVisible();
  const titleSample = await canvasSample(page);
  expect(titleSample, JSON.stringify(titleSample)).toMatchObject({ ok: true });

  await page.screenshot({ path: testInfo.outputPath('title-screen.png'), fullPage: true });
  await page.getByRole('button', { name: 'Controls' }).click();
  await expect(page.locator('#controls-modal')).toBeVisible();
  await expect(page.locator('#controls-title')).toHaveText('Control map');
  await page.locator('#close-controls').click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.locator('#settings-modal')).toBeVisible();
  await page.locator('#sensitivity-slider').fill('1.2');
  await page.locator('#close-settings').click();

  await page.locator('#begin-mission').click();
  await expect(page.locator('#briefing-title')).toHaveText('Drop into the quiet side.');
  await page.locator('#briefing-start').click();
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#objective-value')).toContainText('landing beacon');
  const before = await page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.player.position.z ?? 0);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyW');
  await expect.poll(() => page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.player.position.z ?? 0)).toBeLessThan(before - 0.2);
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause-menu')).toBeHidden();
  await page.screenshot({ path: testInfo.outputPath('orbital-flight.png'), fullPage: true });
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test('small viewport keeps title actions, touch controls, and HUD within the frame', async ({ page }, testInfo) => {
  await waitForGame(page);
  await expect(page.locator('#begin-mission')).toBeVisible();
  if (testInfo.project.name.includes('mobile')) {
    await page.locator('#begin-mission').click();
    await page.locator('#briefing-start').click();
    await expect(page.locator('#hud')).toBeVisible();
    await expect(page.locator('#touch-controls')).toBeVisible();
    const hudBox = await page.locator('#hud').boundingBox();
    expect(hudBox?.width).toBeGreaterThan(300);
    const stick = page.locator('#touch-stick');
    const box = await stick.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.1, { steps: 5 });
      await page.waitForTimeout(350);
      await page.mouse.up();
    }
    await page.screenshot({ path: testInfo.outputPath('mobile-orbital.png'), fullPage: true });
  }
  const sample = await canvasSample(page);
  expect(sample, JSON.stringify(sample)).toMatchObject({ ok: true });
});
