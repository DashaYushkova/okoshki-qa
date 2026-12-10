import { test, expect } from '../../src/fixtures/test';
import { ROUTES } from '../../src/data/routes';
import { at } from '../../src/utils/dates';
import { horizontalOverflow } from '../../src/utils/layout';
import { lostData, releasedStand, serveReleased, standStorage, unfitText, USER_TEXTS } from '../../src/utils/upgrade';
import { doorStates, openItogi, SPOILER_SAFE } from './helpers';

/**
 * Release gate (Dasha, 10 Dec 2026): what a visitor entered with the version in production must survive the release of
 * the stand, be shown in full and fit. On the «Итоги» stand (real questions, so the «Итоги» rules hold: traces,
 * screenshots and video off, window 1 only, state read from classes and counters, never from the page's text) every
 * field of window 1 is filled in with the released stand page (src/utils/upgrade.ts says which), then the same browser
 * opens the stand as it is now. Only our own answers are compared, and only as «same or not», so a failure prints
 * no text at all.
 */
test.use({ ...SPOILER_SAFE, serviceWorkers: 'block', reducedMotion: 'reduce' });
const FIELDS = '#sheet textarea[data-i], #sheet input[type=text][data-i]';

test.describe('Итоги · answers given in the released version survive the update @e2e @upgrade', () => {
  test('every field of window 1 is kept, shown and fits, in the window and in the book', async ({ page }, info) => {
    const { release, stand } = await releasedStand('itogi');
    info.annotations.push({ type: 'released', description: `site ${release.slice(0, 7)}, stand ${stand.slice(0, 7)}` });
    const back = await serveReleased(page, 'itogi', ROUTES.standItogi);
    const it = await openItogi(page, at(2026, 12, 10), { path: ROUTES.standItogi });

    // answered with the released code
    await it.openDoor(1);
    const fields = page.locator(FIELDS);
    const n = await fields.count();
    expect(n, 'window 1 has a field to answer in').toBeGreaterThan(0);
    const pool = [`${USER_TEXTS.long}\n\n${USER_TEXTS.lines}`, `${USER_TEXTS.symbols} ${USER_TEXTS.word}`, USER_TEXTS.link, USER_TEXTS.short];
    const typed: Record<string, string> = {};
    for (let i = 0; i < n; i++) {
      await fields.nth(i).fill(pool[i % pool.length]);
      typed[`field ${i + 1}`] = await fields.nth(i).inputValue();
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('#veil.on')).toHaveCount(0);
    const was = { doors: await doorStates(page), answered: await it.answered.textContent(), opened: await it.opened.textContent() };
    const before = await standStorage(page);

    // the stand as it is now
    await back();
    await it.reload();
    expect(lostData(before, await standStorage(page), typed), 'nothing answered is lost').toEqual([]);
    expect(await doorStates(page), 'the same windows are opened and answered').toBe(was.doors);
    await expect(it.answered).toHaveText(was.answered!);
    await expect(it.opened).toHaveText(was.opened!);

    await it.openDoor(1);
    for (let i = 0; i < n; i++) {
      const same = (await fields.nth(i).inputValue()) === typed[`field ${i + 1}`];
      expect(same, `field ${i + 1} of window 1 shows the answer as it was given`).toBe(true);
    }
    expect(await unfitText(page, '#sheet', typed), 'the answers fit in window 1').toEqual([]);
    expect(await horizontalOverflow(page), 'nothing sticks out with window 1 open').toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.locator('#veil.on')).toHaveCount(0);

    await it.bookOpen.click();
    await expect(it.bookVeil).toHaveClass(/\bon\b/);
    const heads = Object.values(typed).map((t) => t.replace(/\s+/g, ' ').trim().slice(0, 30));
    const inBook = await it.bookVeil.evaluate((b, hs) => hs.every((h) => b.textContent!.replace(/\s+/g, ' ').includes(h)), heads);
    expect(inBook, 'the book shows every answer of window 1').toBe(true);
    expect(await unfitText(page, '#bveil', typed), 'the answers fit in the book').toEqual([]);
    expect(await horizontalOverflow(page), 'nothing sticks out with the book open').toEqual([]);
  });
});

test.describe('Итоги · a half-answered window 1 stays half-answered after the update @e2e @upgrade', () => {
  test('only the first field of window 1 filled in: it is kept, the others stay empty, the counters are the same', async ({ page }) => {
    const back = await serveReleased(page, 'itogi', ROUTES.standItogi);
    const it = await openItogi(page, at(2026, 12, 10), { path: ROUTES.standItogi });
    await it.openDoor(1);
    const fields = page.locator(FIELDS);
    const n = await fields.count();
    await fields.first().fill(USER_TEXTS.lines);
    const typed = await fields.first().inputValue();
    await page.keyboard.press('Escape');
    await expect(page.locator('#veil.on')).toHaveCount(0);
    const was = { doors: await doorStates(page), answered: await it.answered.textContent(), opened: await it.opened.textContent() };
    const before = await standStorage(page);

    await back();
    await it.reload();
    expect(lostData(before, await standStorage(page), { 'field 1': typed }), 'nothing answered is lost').toEqual([]);
    expect(await doorStates(page), 'the same windows are opened and answered').toBe(was.doors);
    await expect(it.answered).toHaveText(was.answered!);
    await expect(it.opened).toHaveText(was.opened!);
    await it.openDoor(1);
    expect((await fields.first().inputValue()) === typed, 'field 1 shows the answer as it was given').toBe(true);
    for (let i = 1; i < n; i++) expect(await fields.nth(i).inputValue(), `field ${i + 1} is still empty`).toBe('');
  });
});
