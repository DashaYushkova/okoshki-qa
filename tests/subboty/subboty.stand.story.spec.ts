import { test, expect } from '../../src/fixtures/test';
import type { Page } from '@playwright/test';
import { at } from '../../src/utils/dates';
import { noShareSheet, storyGrabber } from '../../src/utils/share';
import { openStarted, T } from './helpers';

/**
 * Stand 4fb7a09 (Dasha, 16 Dec 2026, 22:11–22:14): the Instagram story picture (1080×1920 PNG) always draws the full
 * boarding pass — the latest started flight with its own take-off, landing, time offline (running while it is in the
 * air), film and baggage, the «ПРИБЫЛ» stamp only once landed; before any flight a sample pass (10:00, 22:00, «12 ч 00»,
 * «Можно», «3 места», stamped). The picture is compared with a reference taken by CI (desktop Chrome: the picture does
 * not depend on the screen), and with itself as the minutes run.
 */
test.use({ reducedMotion: 'reduce' });
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chrome', 'the story picture is the same on every device: compared once');
});

const board = (page: Page) => page.locator('section.card.set .shr [data-sh=ig]');
async function grab(page: Page, tab: (n: RegExp) => Promise<void>) {
  await tab(/^(Табло|Board)$/);
  return (await storyGrabber(page, board(page)))();
}

test.describe('Офлайн-субботы · the story picture is a filled boarding pass @visual', () => {
  test('before any flight: the sample pass, in Russian and in English', async ({ page }) => {
    await noShareSheet(page);
    const s = await openStarted(page, T.firstSaturday);
    const tab = (n: RegExp) => s.tab(n).click();
    const ru = await grab(page, tab);
    expect(ru).toMatchSnapshot('subboty-story-sample-ru.png');
    await page.goto(page.url().replace(/[?#].*$/, '') + '?lang=en', { waitUntil: 'load' });
    const en = await grab(page, tab);
    expect(en).toMatchSnapshot('subboty-story-sample-en.png');
    expect(en.equals(ru), 'RU and EN differ').toBe(false);
  });

  test('a flight in the air shows its time so far and is remade as the minutes run; after landing, its times and the stamp', async ({ page }) => {
    await noShareSheet(page);
    await page.clock.install({ time: at(2027, 1, 2, 9, 40) });
    const s = await openStarted(page, 0);
    const tab = (n: RegExp) => s.tab(n).click();
    await s.pressStand(page.locator('#tLive')); // the device clock: Saturday 2 January, 9:40
    await expect(page.locator('#sbxNow')).toContainText('Сб, 2 января 2027 · 09:40');
    await s.button('Взлёт').click();
    await page.clock.runFor(95 * 60_000);
    const flying = await grab(page, tab);
    expect(flying).toMatchSnapshot('subboty-story-flight-ru.png');
    await page.clock.runFor(60_000);
    expect((await grab(page, tab)).equals(flying), 'a minute later the picture is remade').toBe(false);
    await tab(/^(Рейс|Flight)$/);
    await s.button('Посадка').click();
    const landed = await grab(page, tab);
    expect(landed).toMatchSnapshot('subboty-story-landed-ru.png');
    expect(landed.equals(flying)).toBe(false);
  });
});
