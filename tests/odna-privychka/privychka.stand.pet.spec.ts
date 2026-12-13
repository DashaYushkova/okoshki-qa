import { test, expect } from '../../src/fixtures/test';
import type { Page } from '@playwright/test';
import { axeViolations } from '../../src/utils/a11y';
import { readStorage } from '../../src/utils/storage';
import { day, habit, KEY, noonOf, openAt, type Mark } from './helpers';

/**
 * The tamagotchi's three buttons (9627794, 13efa2f, d449692; Dasha, 13 Dec 2026, 21:15–21:51), as on the original toy:
 *  - left (data-pb 0, «Выбрать»): the next icon on top, framed (rect.pet-sel): sprout → heart → sun → star → sprout;
 *  - middle (data-pb 1, «Нажать»): what the framed icon does; with nothing framed it frames the first one:
 *    sprout — a status screen with only «Шаг N из 25» («Все 25 шагов» at the end), the pet hidden, 2.6 s;
 *    heart — hearts beside the pet (.fx-hug), 1.9 s; sun — a game, arrows (.fx-arr), left or right is the guess, then
 *    «Угадал!» or «Мимо» (.fx-t2), never a third «Мимо» in a row; star — a doughnut eaten in three bites (.fx-food f0–f3);
 *  - right (data-pb 2, «Назад»): clears the frame and stops what is going on; in the game it guesses right.
 * A hidden aria-live line (span.sr) names the icon and the result. Nothing here touches the growth or the storage.
 * The on-screen texts and the button names still wait for Dasha's «да»: they are read as the stand shows them.
 * With «reduce motion» nothing moves, so the timers alone decide what is shown: the clock is driven by hand.
 */
test.use({ reducedMotion: 'reduce' });

const T = {
  ru: { pb: ['Выбрать', 'Нажать', 'Назад'], step: (n: number) => `Шаг ${n} из 25`, done: 'Все 25 шагов', win: 'Угадал!', lose: 'Мимо', icons: ['Как он', 'Обнять', 'Поиграть: влево или вправо?', 'Угостить'] },
  en: { pb: ['Select', 'Press', 'Back'], step: (n: number) => `Step ${n} of 25`, done: 'All 25 steps' },
};
const START = day(1, 1);
/** A tamagotchi on step `n` (n − 1 days done), shown on its own day; the clock is installed so the timers can be run. */
async function petOn(page: Page, n: number, lang: 'ru' | 'en' = 'ru', marks: Mark[] = Array(n - 1).fill('d')) {
  await page.clock.install();
  const h = habit(marks, { start: START, design: 'pet' });
  const p = await openAt(page, noonOf(h.w[h.w.length - 1].d), { lang, state: { h } });
  await expect(page.locator('#stage svg[role=img]')).toBeVisible();
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000); // from here only runFor moves the timers
  return p;
}
const pb = (page: Page, i: 0 | 1 | 2) => page.locator(`#stage button.pbtn[data-pb="${i}"]`);
const opacity = (page: Page, sel: string) => page.locator(`#stage svg ${sel}`).first().evaluate((e) => (e as SVGElement).style.opacity || '0');
const framed = (page: Page) => page.locator('#stage svg rect.pet-sel').evaluateAll((rs) => rs.map((r) => (r as SVGElement).style.opacity === '1'));
const petShown = (page: Page) => page.locator('#stage svg .pet-bob').evaluate((e) => (e as SVGElement).style.visibility !== 'hidden');
const say = (page: Page) => page.locator('#stage svg .fx-t1, #stage svg .fx-t2').evaluateAll((ts) => ts.map((t) => ((t as SVGElement).style.opacity === '1' ? (t.textContent ?? '') : '')));
const live = (page: Page) => page.locator('#stage span.sr[aria-live=polite]');

test.describe('Одна привычка · the tamagotchi buttons (9627794) @e2e', () => {
  test('three real buttons named «Выбрать», «Нажать», «Назад» / Select, Press, Back, only on the tamagotchi', async ({ page }) => {
    await petOn(page, 4);
    await expect(page.locator('#stage button.pbtn')).toHaveCount(3);
    for (const i of [0, 1, 2] as const) await expect(pb(page, i)).toHaveAccessibleName(T.ru.pb[i]);
    await expect(live(page)).toHaveCount(1);
    await page.goto('/test/odna-privychka/?lang=en', { waitUntil: 'load' });
    for (const i of [0, 1, 2] as const) await expect(pb(page, i)).toHaveAccessibleName(T.en.pb[i]);
  });

  for (const design of ['crystal', 'camellia'] as const)
    test(`no tamagotchi buttons on the ${design}`, async ({ page }) => {
      await openAt(page, noonOf(day(1, 4)), { state: { h: habit(['d', 'd', 'd'], { start: START, design }) } });
      await expect(page.locator('#stage svg[role=img]')).toBeVisible();
      await expect(page.locator('button.pbtn')).toHaveCount(0);
    });

  test('«Выбрать» frames the icons in turn, sprout → heart → sun → star → sprout, and says which one', async ({ page }) => {
    await petOn(page, 4);
    expect(await framed(page)).toEqual([false, false, false, false]);
    for (const k of [0, 1, 2, 3, 0]) {
      await pb(page, 0).click();
      expect(await framed(page)).toEqual([0, 1, 2, 3].map((i) => i === k));
      await expect(live(page)).toHaveText(T.ru.icons[k]);
    }
  });

  test('«Нажать» with nothing framed frames the sprout; «Назад» clears the frame', async ({ page }) => {
    await petOn(page, 4);
    await pb(page, 1).click();
    expect(await framed(page)).toEqual([true, false, false, false]);
    expect(await petShown(page), 'nothing happens yet').toBe(true);
    await pb(page, 2).click();
    expect(await framed(page)).toEqual([false, false, false, false]);
  });

  for (const [n, lang, want] of [[4, 'ru', T.ru.step(4)], [26, 'ru', T.ru.done], [12, 'en', T.en.step(12)], [26, 'en', T.en.done]] as const)
    test(`sprout, ${n === 26 ? 'the end' : `step ${n}`}, ${lang.toUpperCase()}: the status screen says only «${want}», the pet back after 2.6 s`, async ({ page }) => {
      await petOn(page, n, lang);
      await pb(page, 1).click(); // frames the sprout
      await pb(page, 1).click(); // and shows it
      expect(await petShown(page), 'the pet steps aside').toBe(false);
      expect(await say(page), 'one line only, no stage (13efa2f)').toEqual([want, '']);
      await expect(live(page)).toHaveText(want);
      await page.clock.runFor(2500);
      expect(await petShown(page)).toBe(false);
      await page.clock.runFor(200);
      expect(await petShown(page), 'back after 2.6 s').toBe(true);
      expect(await say(page)).toEqual(['', '']);
    });

  test('heart: hearts beside the pet for 1.9 s', async ({ page }) => {
    await petOn(page, 4);
    for (let i = 0; i < 2; i++) await pb(page, 0).click();
    await pb(page, 1).click();
    expect(await opacity(page, '.fx-hug')).toBe('1');
    expect(await petShown(page), 'the pet stays').toBe(true);
    await page.clock.runFor(2000);
    expect(await opacity(page, '.fx-hug')).toBe('0');
  });

  test('star: a doughnut eaten in three bites, whole → bitten → half → crumbs, every 0.55 s', async ({ page }) => {
    await petOn(page, 4);
    for (let i = 0; i < 4; i++) await pb(page, 0).click();
    await expect(live(page)).toHaveText(T.ru.icons[3]);
    await pb(page, 1).click();
    const food = async () => { const o: number[] = []; for (const k of [0, 1, 2, 3]) if ((await opacity(page, `.fx-food.f${k}`)) === '1') o.push(k); return o; };
    expect(await food()).toEqual([0]);
    for (const k of [1, 2, 3]) {
      await page.clock.runFor(550);
      expect(await food(), `bite ${k}`).toEqual([k]);
    }
    await page.clock.runFor(800);
    expect(await food(), 'all gone after 2.4 s').toEqual([]);
  });

  test('sun: arrows, the left and right buttons guess, «Угадал!» or «Мимо»; never a third «Мимо» in a row', async ({ page }) => {
    await petOn(page, 4);
    for (let i = 0; i < 3; i++) await pb(page, 0).click();
    await expect(live(page)).toHaveText(T.ru.icons[2]);
    const play = async (guess: 0 | 2) => {
      await pb(page, 1).click();
      expect(await opacity(page, '.fx-arr'), 'the arrows').toBe('1');
      await pb(page, 1).click(); // the middle button does nothing in the game
      expect(await opacity(page, '.fx-arr')).toBe('1');
      await pb(page, guess).click();
      expect(await opacity(page, '.fx-arr'), 'the guess is made').toBe('0');
      await page.clock.runFor(750);
      const r = (await say(page))[1];
      await expect(live(page)).toHaveText(r);
      await page.clock.runFor(1600);
      expect(await petShown(page), 'the pet is back after 2.3 s').toBe(true);
      return r;
    };
    // the pet always goes left: a guess «right» misses, «left» wins
    await page.evaluate(() => { Math.random = () => 0.1; });
    expect(await play(0)).toBe(T.ru.win);
    expect([await play(2), await play(2), await play(2)], 'two misses, then the guess wins').toEqual([T.ru.lose, T.ru.lose, T.ru.win]);
    expect(await play(2), 'the count starts again').toBe(T.ru.lose);
  });

  test('sun without a guess: the game ends by itself after 8 s', async ({ page }) => {
    await petOn(page, 4);
    for (let i = 0; i < 3; i++) await pb(page, 0).click();
    await pb(page, 1).click();
    await page.clock.runFor(7900);
    expect(await opacity(page, '.fx-arr')).toBe('1');
    await page.clock.runFor(200);
    expect(await opacity(page, '.fx-arr')).toBe('0');
    expect(await petShown(page)).toBe(true);
  });

  test('«Назад» stops what is going on at once', async ({ page }) => {
    await petOn(page, 4);
    await pb(page, 1).click();
    await pb(page, 1).click(); // the status screen
    expect(await petShown(page)).toBe(false);
    await pb(page, 2).click();
    expect(await petShown(page)).toBe(true);
    expect(await say(page)).toEqual(['', '']);
    expect(await framed(page)).toEqual([false, false, false, false]);
  });

  test('a long run of presses never changes the saved habit, and the pet is always back within 3 s', async ({ page }) => {
    await petOn(page, 7, 'ru', ['d', 'x', 'm', 'd', 'd', 'm', 'd']);
    const before = JSON.stringify(await readStorage(page, KEY, { stand: true }));
    for (const i of [0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 2, 1, 1, 0, 1, 2] as const) { await pb(page, i).click(); await page.clock.runFor(120); }
    await pb(page, 2).click(); // out of a game, if one is on
    await page.clock.runFor(3000);
    expect(await petShown(page)).toBe(true);
    expect(JSON.stringify(await readStorage(page, KEY, { stand: true })), 'the storage key is never changed').toBe(before);
  });

  test('no WCAG violations while an icon is framed and during the game', async ({ page }, testInfo) => {
    await petOn(page, 4);
    await page.clock.resume(); // axe needs its own timers; the game ends by itself only after 8 s
    await pb(page, 0).click();
    expect(await axeViolations(page, testInfo, { exclude: ['#pStand'] })).toEqual([]);
    await pb(page, 0).click();
    await pb(page, 0).click();
    await pb(page, 1).click();
    expect(await axeViolations(page, testInfo, { exclude: ['#pStand'] })).toEqual([]);
  });
});

/** The line under the device (#note) sits halfway between the device and the card below, on any screen (33597b4). */
test.describe('Одна привычка · the tamagotchi line in the middle (33597b4) @ui', () => {
  for (const w of [320, 390, 608, 1280, 1440])
    test(`${w} px: as much air above #note as below it (±2 px), also after a resize`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await petOn(page, 4);
      const gaps = () => page.evaluate(() => {
        const sh = document.querySelector('#stage .pet-shell')!.getBoundingClientRect().bottom;
        const n = document.getElementById('note')!.getBoundingClientRect();
        const next = Math.min(...[...document.querySelectorAll('.card')].map((c) => c.getBoundingClientRect().top).filter((t) => t > sh), document.getElementById('stage')!.getBoundingClientRect().bottom);
        return [n.top - sh, next - n.bottom];
      });
      const [up, down] = await gaps();
      expect(Math.abs(up - down), `above ${up.toFixed(1)}, below ${down.toFixed(1)}`).toBeLessThanOrEqual(2);
      await page.setViewportSize({ width: w === 320 ? 360 : w - 40, height: 900 });
      await page.clock.runFor(100);
      await expect.poll(async () => { const [a, b] = await gaps(); return Math.abs(a - b); }).toBeLessThanOrEqual(2);
    });
});

/** The footer buttons sit on the left, 10 px apart, like the text and the share buttons (33597b4). */
test.describe('Одна привычка · the footer buttons on the left (33597b4) @ui', () => {
  for (const w of [320, 390, 1280])
    test(`${w} px: every row of footer chips starts at the same left edge`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await petOn(page, 4);
      // the footer's own buttons (the share row has a label of its own: share.spec)
      const rows = await page.locator('footer button.chip[data-act]').evaluateAll((cs) => {
        const m = new Map<number, number[]>();
        for (const c of cs) { const r = c.getBoundingClientRect(); if (!r.width) continue; const k = Math.round(r.top); m.set(k, [...(m.get(k) ?? []), Math.round(r.left)]); }
        return [...m.values()].map((l) => Math.min(...l));
      });
      expect(rows.length).toBeGreaterThan(0);
      expect(new Set(rows).size, `row starts: ${rows.join(', ')}`).toBe(1);
      const text = await page.locator('footer').evaluate((f) => Math.round(f.getBoundingClientRect().left + parseFloat(getComputedStyle(f).paddingLeft)));
      expect(Math.abs(rows[0] - text), 'flush with the footer’s content edge').toBeLessThanOrEqual(1);
    });
});
