import { expect, test } from '@playwright/test';

async function stabilize(page: import('@playwright/test').Page, state: string): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.__PLANETFALL_TEST_HOOKS__));
  await page.evaluate((requestedState) => {
    const hooks = window.__PLANETFALL_TEST_HOOKS__;
    hooks?.seed(4219);
    hooks?.setReducedMotion(true);
    hooks?.hideDebugUi(true);
    hooks?.setState(requestedState);
    hooks?.setPausedForScreenshot(true);
  }, state);
  const expectedState = state === 'surface-exploration' ? 'exploration' : state === 'storm-encounter' ? 'stormEscalation' : state;
  await expect.poll(() => page.evaluate(() => window.__PLANETFALL_DIAGNOSTICS__?.state)).toBe(expectedState);
  await page.waitForTimeout(100);
}

test('active exploration baseline remains composed on desktop and mobile', async ({ page }) => {
  await stabilize(page, 'surface-exploration');
  await expect(page).toHaveScreenshot('active-exploration.png', {
    fullPage: true,
    animations: 'disabled',
    caret: 'hide',
    maxDiffPixelRatio: 0.02,
  });
});

test('storm encounter baseline preserves warning hierarchy', async ({ page }) => {
  await stabilize(page, 'storm-encounter');
  await expect(page).toHaveScreenshot('storm-encounter.png', {
    fullPage: true,
    animations: 'disabled',
    caret: 'hide',
    maxDiffPixelRatio: 0.02,
  });
});

test('failure state baseline keeps retry action reachable', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chrome', 'Failure baseline is covered on desktop; mobile failure copy is exercised by the shared HUD layout checks.');
  await stabilize(page, 'failure');
  await expect(page).toHaveScreenshot('failure.png', {
    fullPage: true,
    animations: 'disabled',
    caret: 'hide',
    maxDiffPixelRatio: 0.02,
  });
});
