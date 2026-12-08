import { test, expect } from '../../src/fixtures/test';
import { BASE_URL } from '../../src/config/env';
import { expectReleaseReachesReturningVisitor } from '../../src/utils/pwa';
import { openStand, openStarted, T } from './helpers';

test.describe('Офлайн-субботы · offline (the whole point of the calendar) @pwa', () => {
  test.use({ reducedMotion: 'reduce' });
  test.skip(({ browserName }) => browserName !== 'chromium', 'service worker checks run in Chromium');

  test('caches itself in a "test-subboty-" cache on the first visit', async ({ page }) => {
    await openStand(page, T.newYearsEve);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => caches.keys())).toEqual(expect.arrayContaining([expect.stringMatching(/^test-subboty-v\d+$/)]));
  });

  test('a whole flight works with the internet switched off', async ({ page, context }) => {
    const s = await openStarted(page, T.firstSaturday);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await context.setOffline(true);
    await s.reload();
    await s.button('Взлёт').click();
    await s.addHours(6);
    await s.button('Посадка').click();
    await expect(s.passValue('Без сети')).toHaveText('6 ч 00');
    await context.setOffline(false);
  });
});

test('Офлайн-субботы: a release reaches someone who already has the calendar: new page on the next visit, offline too @pwa', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'routing the service worker script needs Chromium');
  await expectReleaseReachesReturningVisitor(browser, BASE_URL, '/test/subboty/', 'test-subboty-');
});

