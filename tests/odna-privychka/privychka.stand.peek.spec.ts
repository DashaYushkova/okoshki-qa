import { test, expect } from '../../src/fixtures/test';
import type { Page } from '@playwright/test';
import { horizontalOverflow } from '../../src/utils/layout';
import { ASKS, day, DAY_KEY, habit, KEY, noonOf, openAt, sample, type Design, type Mark, type PrivychkaPage } from './helpers';

/**
 * «Заглянуть в завтрашний шаг» (stand f2cefae, Dasha, 16 Dec 2026, 16:11: «хорошенько покрыть»): after «Сделано» or
 * «По минимуму» on steps 1–24 a quiet button opens tomorrow's step in place — a note, «Завтра · шаг N из 25», the
 * message and the task, no answer field. Only on a tap, nothing is stored, tomorrow the step opens as usual.
 * Stand only: production holds the real steps (CLAUDE.md, no spoilers). Steps 4–25 carry sample texts on the stand, so
 * the peeks here look at steps ≥ 5 (steps 1–3 hold Dasha's drafts).
 */
test.use({ reducedMotion: 'reduce' });

const RU = { peek: 'Заглянуть в завтрашний шаг', hide: 'Свернуть', note: 'Это шаг на завтра. Отметить его можно будет завтра вечером.', k: (n: number) => `Завтра · шаг ${n} из 25` };
const EN = { peek: 'Peek at tomorrow’s step', hide: 'Hide', note: 'This is tomorrow’s step. You’ll check in on it tomorrow evening.', k: (n: number) => `Tomorrow · step ${n} of 25` };

const btn = (page: Page) => page.locator('.pk > button.btn.ghost[data-act=peek]');
const box = (page: Page) => page.locator('.pkb#pkB');

/** A habit whose step `n` is open today (day `n` of January, all earlier steps «Сделано»). */
const onStep = (n: number, design: Design = 'crystal') => habit(Array<Mark>(n - 1).fill('d'), { design });
const openOnStep = (page: Page, n: number, o: { design?: Design; lang?: 'en'; at?: string } = {}) =>
  openAt(page, o.at ?? noonOf(day(1, n)), { state: { h: onStep(n, o.design) }, lang: o.lang });

/** The peek is closed: the button reads «Заглянуть…», aria-expanded=false, no aria-controls, no step under it. */
async function closed(page: Page, t = RU) {
  await expect(btn(page)).toHaveText(t.peek);
  await expect(btn(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(btn(page)).not.toHaveAttribute('aria-controls', /.*/);
  await expect(box(page)).toHaveCount(0);
}
/** The peek is open on step `n`: the note, the kicker, the sample message and task, no answer field. */
async function openOn(page: Page, n: number, t = RU, s = sample.ru) {
  await expect(btn(page)).toHaveText(t.hide);
  await expect(btn(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(btn(page)).toHaveAttribute('aria-controls', 'pkB');
  await expect(box(page)).toBeVisible();
  await expect(box(page).locator('.pkn')).toHaveText(t.note);
  await expect(box(page).locator('.k')).toHaveText(t.k(n));
  await expect(box(page).locator('.msg')).toHaveText(s.m(n));
  await expect(box(page).locator('.task')).toHaveText(s.t(n));
  await expect(box(page).locator('textarea, input'), 'no answer field in the peek').toHaveCount(0);
}

test.describe('Одна привычка · «Заглянуть в завтрашний шаг» @e2e', () => {
  test('no button before the evening check-in; there after «Сделано» and «По минимуму», gone after «Не вышло»', async ({ page }) => {
    const p = await openOnStep(page, 4);
    await expect(p.kicker).toContainText('шаг 4 из 25');
    await expect(page.locator('[data-act=peek]')).toHaveCount(0);
    await p.mark('d').click();
    await closed(page);
    await p.mark('m').click();
    await closed(page);
    await p.mark('x').click();
    await expect(page.locator('[data-act=peek], #pkB')).toHaveCount(0);
  });

  test('a tap opens step N+1 in place and «Свернуть» closes it; the focus stays on the button', async ({ page }) => {
    const p = await openOnStep(page, 4);
    await p.mark('d').click();
    await btn(page).click();
    await openOn(page, 5);
    await expect(btn(page)).toBeFocused();
    await expect(p.kicker, 'today is still step 4').toContainText('шаг 4 из 25');
    await btn(page).click();
    await closed(page);
    await expect(btn(page)).toBeFocused();
  });

  test('the keyboard: Enter opens it, Space closes it; the button is one Tab stop', async ({ page }) => {
    const p = await openOnStep(page, 6);
    await p.mark('m').click();
    await btn(page).focus();
    await page.keyboard.press('Enter');
    await openOn(page, 7);
    await expect(btn(page)).toBeFocused();
    await page.keyboard.press('Space');
    await closed(page);
    await expect(btn(page)).toBeFocused();
    await expect(btn(page)).toHaveAccessibleName(RU.peek);
    expect(await btn(page).evaluate((b) => b.tabIndex)).toBe(0);
  });

  test('changing the mark: «Сделано» ↔ «По минимуму» keeps step N+1 open; «Не вышло» removes the button and the step', async ({ page }) => {
    const p = await openOnStep(page, 5);
    await p.mark('d').click();
    await btn(page).click();
    await openOn(page, 6);
    await p.mark('m').click();
    await openOn(page, 6);
    await p.mark('d').click();
    await openOn(page, 6);
    await p.mark('x').click();
    await expect(page.locator('[data-act=peek], #pkB')).toHaveCount(0);
  });

  test('after yesterday’s «Не вышло» (the same step again) the peek shows the next step', async ({ page }) => {
    // steps 1–4 done, step 5 «Не вышло» on 5 January, step 5 again on the 6th
    const h = habit(['d', 'd', 'd', 'd', 'x']);
    const p = await openAt(page, noonOf(day(1, 6)), { state: { h } });
    await expect(p.kicker).toContainText('шаг 5 из 25');
    await p.mark('d').click();
    await btn(page).click();
    await openOn(page, 6);
  });

  test('after a late check-in on a stale step the peek shows the step after today’s', async ({ page }) => {
    // step 4 opened on 4 January and waits; on the 6th the late check-in opens step 5 for today
    const h = habit(['d', 'd', 'd']);
    const p = await openAt(page, noonOf(day(1, 6)), { state: { h } });
    await expect(p.kicker).toContainText('шаг 4 из 25');
    await p.mark('d').click();
    await expect(p.kicker).toContainText('шаг 5 из 25');
    await expect(page.locator('[data-act=peek]'), 'today’s step is not checked in yet').toHaveCount(0);
    await p.mark('m').click();
    await btn(page).click();
    await openOn(page, 6);
  });

  test('peeking stores nothing and changes no mark, picture or strip; a reload closes it; before 4:00 it is still that day, from 4:00 step N+1 opens as usual', async ({ page }) => {
    const p = await openOnStep(page, 4, { at: `${day(1, 4)}T23:00` });
    await p.mark('d').click();
    // a short fingerprint of the strip and the picture (each render gives the picture's ids a new prefix, u1_, u2_ …)
    const look = () => page.evaluate((k) => {
      const hash = (s = '') => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i); return `${s.length}:${h >>> 0}`; };
      return {
        stored: localStorage.getItem(k),
        marks: [...document.querySelectorAll('button[data-mark]')].map((b) => b.getAttribute('aria-pressed')).join(),
        strip: hash(document.querySelector('.strip')?.outerHTML),
        picture: hash(document.querySelector('#stage svg[role=img]')?.outerHTML.replace(/\bu\d+_/g, 'u_')),
      };
    }, KEY);
    const before = await look();
    expect(before.stored).toBeTruthy();
    await btn(page).click();
    await openOn(page, 5);
    expect(await look(), 'open').toEqual(before);
    await btn(page).click();
    await closed(page);
    expect(await look(), 'closed again').toEqual(before);
    await btn(page).click();
    await openOn(page, 5);
    // 5 January, 3:30: still the 4th — step 4 checked in, the peek closed after the reload
    await p.goTo(`${day(1, 5)}T03:30`);
    await expect(p.kicker).toContainText('шаг 4 из 25');
    await expect(p.mark('d')).toHaveAttribute('aria-pressed', 'true');
    await closed(page);
    // 4:00: step 5 opens as usual, not checked in, no peek; the storage holds no trace of the peek
    await p.goTo(`${day(1, 5)}T04:00`);
    await expect(p.kicker).toContainText('шаг 5 из 25');
    await expect(p.message).toHaveText(sample.ru.m(5));
    for (const m of ['d', 'm', 'x'] as const) await expect(p.mark(m)).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('[data-act=peek], #pkB')).toHaveCount(0);
    const stored = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY)) ?? '{}');
    expect(JSON.stringify(stored), 'no peek in storage').not.toMatch(/peek|pk/i);
    expect(stored.h.w.map((x: { m: string | null }) => x.m)).toEqual(['d', 'd', 'd', 'd', null]);
    expect(await page.evaluate((k) => localStorage.getItem(k), DAY_KEY)).toBe(`${day(1, 5)}T04:00`);
  });

  for (const n of ASKS.filter((x) => x >= 5))
    test(`tomorrow’s step ${n} asks a question: the peek shows its task with no answer field`, async ({ page }) => {
      const p = await openOnStep(page, n - 1);
      await p.mark('d').click();
      await btn(page).click();
      await openOn(page, n);
    });

  test('step 24 peeks at step 25; step 25 (the finale) has no button', async ({ page }) => {
    const p = await openOnStep(page, 24);
    await p.mark('d').click();
    await btn(page).click();
    await openOn(page, 25);
    await p.goTo(noonOf(day(1, 25)));
    await expect(p.kicker).toContainText('шаг 25 из 25');
    await p.mark('d').click();
    await expect(page.locator('[data-act=peek], #pkB')).toHaveCount(0);
  });
});

test.describe('Одна привычка · the peek in every design @ui @i18n', () => {
  for (const design of ['pet', 'crystal', 'camellia'] as const)
    test(`${design}: RU and EN at 320 px, nothing wider than the screen; the button at least 24 px tall`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      let p: PrivychkaPage = await openOnStep(page, 8, { design });
      await p.mark('d').click();
      await closed(page);
      expect((await btn(page).boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(24);
      await btn(page).click();
      await openOn(page, 9);
      expect(await horizontalOverflow(page), 'RU').toEqual([]);
      // the same day in English: the mark is kept, the peek starts closed
      p = await openOnStep(page, 8, { design, lang: 'en' });
      await expect(p.mark('d')).toHaveAttribute('aria-pressed', 'true');
      await closed(page, EN);
      expect((await btn(page).boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(24);
      await btn(page).click();
      await openOn(page, 9, EN, sample.en);
      expect(await horizontalOverflow(page), 'EN').toEqual([]);
    });
});
