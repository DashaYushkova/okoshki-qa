import { test, expect } from '../../src/fixtures/test';
import { settle } from '../../src/utils/layout';
import { addDays, day, habit, noonOf, openAt } from './helpers';

/**
 * Pixel snapshots of the «Одна привычка» stand (placeholder windows). The tamagotchi is set in Pixelify Sans with
 * patched Cyrillic letters (site 9ab1584): the heading and the window card catch a letter that changes again.
 * Baselines come from CI.
 */
test.describe('Одна привычка · visual snapshots @visual', () => {
  test.use({ reducedMotion: 'reduce' });
  // step 4, repeated after a «не вышло» day: steps 1–3 hold Dasha's draft texts, never in a snapshot (since 929c585 a
  // «не вышло» day repeats its step, so three check-ins with one «не вышло» would show step 3)
  const PET = { h: habit(['d', 'm', 'd', 'x'], { start: day(1, 1), design: 'pet', name: 'Прицепи одну привычку', mini: 'Крошечная: ы, ь, ъ' }) };
  /** The stand panel is fixed at the bottom and since 929c585 tall on a phone: out of every snapshot but its own. */
  const noPanel = (page: import('@playwright/test').Page) => page.evaluate(() => { const p = document.getElementById('pStand'); if (p) p.style.visibility = 'hidden'; });

  test('tamagotchi: the heading «Одна привычка»', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)), { state: PET });
    await settle(page);
    await noPanel(page);
    await expect(page.locator('h1')).toHaveScreenshot('privychka-pet-heading.png');
  });

  test('tamagotchi: the step card', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)), { state: PET });
    await expect(page.locator('#wK'), 'a step with a sample text, never 1–3').toHaveText(/\b4\b/);
    await settle(page);
    await noPanel(page);
    await expect(page.locator('section.card', { has: page.locator('.msg') })).toHaveScreenshot('privychka-pet-window.png');
  });

  // site 2791384: the patched pixel 5 next to an S, in the three weights the tamagotchi uses
  test('tamagotchi: «15 25 S» in Pixelify Sans 400, 500 and 600', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)), { state: PET });
    await page.evaluate(async () => {
      const box = document.createElement('div');
      box.id = 'qa-digits';
      box.style.cssText = 'position:fixed;left:0;top:0;z-index:99;background:#fff;color:#000;padding:8px;font:32px/1.2 "Pixelify Sans";letter-spacing:0';
      for (const w of [400, 500, 600]) { const line = document.createElement('div'); line.style.fontWeight = String(w); line.textContent = '15 25 S'; box.append(line); }
      document.body.append(box);
      await document.fonts.ready;
    });
    await expect(page.locator('#qa-digits')).toHaveScreenshot('privychka-pet-digits.png');
  });
});

/**
 * Every screen of «Одна привычка» as a pixel snapshot (Dasha, 10 Dec 2026, 19:59: «добавь максимально»), so a change
 * nobody announced shows up. Window cards are taken from window 4 on: windows 1–3 hold Dasha's draft texts, which are
 * never stored in this repository. The stand's clock line (#pNow) ticks, so it is masked. Baselines come from CI.
 */
test.describe('Одна привычка · every screen @visual', () => {
  test.use({ reducedMotion: 'reduce' });
  type Page = import('@playwright/test').Page;
  const COLORS = { camellia: ['cream', 'terra', 'sage', 'powder'], crystal: ['aqua', 'violet', 'pink', 'silver'], pet: ['aqua', 'pink', 'peach', 'violet'] } as const;
  const DESIGNS = ['camellia', 'crystal', 'pet'] as const;
  const shot = async (page: Page, target: 'page' | string, name: string) => {
    await settle(page);
    // the stand panel is fixed at the bottom and since 929c585 tall on a phone: out of every snapshot but its own
    if (target !== '#pStand') await page.evaluate(() => { const p = document.getElementById('pStand'); if (p) p.style.visibility = 'hidden'; });
    // the stand's clock line ticks: masked in the panel's own shot only (a mask is painted even over a hidden element)
    const mask = target === '#pStand' ? [page.locator('#pNow')] : [];
    if (target === 'page') await expect(page).toHaveScreenshot(name, { fullPage: true, mask, timeout: 30_000 });
    else await expect(page.locator(target).first()).toHaveScreenshot(name, { mask, timeout: 30_000 });
  };
  // since 929c585 a record is a day-attempt: with «не вышло» days in `marks` the page is shown the day after the last one
  const at = (n: number, design: (typeof DESIGNS)[number], o: { color?: string; fill?: 'd' | 'm' | 'x'; marks?: ('d' | 'm' | 'x')[] } = {}) =>
    ({ iso: noonOf(addDays(day(1, 1), o.marks ? o.marks.length : n - 1)), state: { h: habit(o.marks ?? Array(Math.min(n - 1, 25)).fill(o.fill ?? 'd'), { start: day(1, 1), design, color: o.color ?? COLORS[design][0] }) } });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: the start screen`, async ({ page }) => {
      await openAt(page, noonOf(day(1, 5)), { lang });
      await shot(page, 'page', `privychka-start-${lang}.png`);
    });

  test('«Откроется 1 января»', async ({ page }) => {
    await openAt(page, '2026-12-15T12:00');
    await shot(page, 'page', 'privychka-soon.png');
  });

  for (const [design, color] of [['camellia', 'terra'], ['crystal', 'silver'], ['pet', 'violet']] as const)
    test(`the start form with the ${design} chosen in ${color}`, async ({ page }) => {
      await openAt(page, noonOf(day(1, 5)), { state: { draft: { name: 'читать по вечерам', mini: '2 страницы', design, cols: { [design]: color } } } });
      await shot(page, 'form[data-form=setup]', `privychka-start-${design}.png`);
    });

  for (const design of DESIGNS)
    for (const n of [1, 8, 13, 17, 20, 25, 26])
      test(`${design}: the picture ${n === 26 ? 'on the final screen' : `in window ${n}`}`, async ({ page }) => {
        const { iso, state } = at(n, design);
        await openAt(page, iso, { state });
        await shot(page, '#stage', `privychka-${design}-${n === 26 ? 'final' : `w${n}`}.png`);
      });

  for (const design of DESIGNS)
    for (const color of COLORS[design].slice(1))
      test(`${design} in ${color}: the picture in window 13`, async ({ page }) => {
        const { iso, state } = at(13, design, { color });
        await openAt(page, iso, { state });
        await shot(page, '#stage', `privychka-${design}-${color}-w13.png`);
      });

  for (const design of DESIGNS)
    test(`${design}: step 10 with an answer, the strip and the legend`, async ({ page }) => {
      // nine steps counted over eleven days: two «не вышло» days repeat a step
      const { iso, state } = at(10, design, { marks: ['d', 'm', 'x', 'd', 'd', 'm', 'd', 'x', 'd', 'd', 'd'] });
      await openAt(page, iso, { state });
      await page.locator('#ans').fill('Каждый вечер в 22:00, в кресле у окна');
      await shot(page, 'section.card:has(.msg)', `privychka-${design}-card.png`);
    });

  for (const design of DESIGNS)
    test(`${design}: the whole page on the final screen`, async ({ page }) => {
      const { iso, state } = at(26, design, { marks: [...Array(20).fill('d'), 'm', 'm', 'x', 'd', 'd', 'd'] });
      await openAt(page, iso, { state: { ...state, later: [{ id: 'l1', t: 'бегать' }] } });
      await shot(page, 'page', `privychka-${design}-final-page.png`);
    });

  test('a step after «Не вышло» and a step opened on an earlier day', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)), { state: { h: habit(['d', 'd', 'd', 'x'], { start: day(1, 1), design: 'camellia' }) } });
    await shot(page, 'section.card:has(.msg)', 'privychka-after-miss.png');
    await p.goTo(noonOf(day(1, 7)));
    await shot(page, 'section.card:has(.msg)', 'privychka-late-window.png');
  });

  test('English: a tamagotchi window', async ({ page }) => {
    const { iso, state } = at(6, 'pet');
    await openAt(page, iso, { lang: 'en', state });
    await shot(page, 'page', 'privychka-pet-en.png');
  });

  test('«Как это работает»', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)));
    await page.locator('button[data-act=how]').click();
    await shot(page, '[role=dialog]', 'privychka-how.png');
  });

  test('«Изменить привычку» and its «Начать заново» question', async ({ page }) => {
    const { iso, state } = at(6, 'crystal');
    await openAt(page, iso, { state });
    await page.locator('button[data-act=edit]').click();
    await shot(page, '[role=dialog]', 'privychka-edit.png');
    await page.locator('[data-rs]').click();
    await shot(page, '[role=dialog]', 'privychka-restart.png');
  });

  test('«Стереть всё» and its question', async ({ page }) => {
    const { iso, state } = at(6, 'camellia');
    await openAt(page, iso, { state });
    await page.locator('footer [data-act=wipe]').click();
    await shot(page, 'footer', 'privychka-wipe.png');
  });

  test('«На потом», «Мои привычки» folded and unfolded', async ({ page }) => {
    const past = Array.from({ length: 7 }, (_, i) => habit(Array(i % 2 ? 25 : 9).fill(i % 3 ? 'd' : 'm'), { start: addDays(day(1, 1, 2025), i * 30), id: `p${i}`, name: `привычка ${i + 1}`, design: DESIGNS[i % 3], open: false }));
    await openAt(page, noonOf(day(1, 5)), { state: { past, later: [{ id: 'l1', t: 'бегать' }, { id: 'l2', t: 'учить испанский' }, { id: 'l3', t: 'рисовать каждый день' }] } });
    await shot(page, 'section[aria-labelledby=lH]', 'privychka-later.png');
    await shot(page, 'section[aria-labelledby=pH]', 'privychka-past.png');
    await page.locator('button[data-act=pastall]').click();
    await shot(page, 'section[aria-labelledby=pH]', 'privychka-past-all.png');
  });

  test('«Копия и напоминание» (only next to a habit since the start screen lost it)', async ({ page }) => {
    const { iso, state } = at(6, 'crystal');
    await openAt(page, iso, { state });
    await shot(page, 'section[aria-labelledby=sH]', 'privychka-settings.png');
  });

  test('the start screen with the way back to the results', async ({ page }) => {
    await openAt(page, noonOf(day(1, 26)), { state: { h: habit(Array(25).fill('d'), { start: day(1, 1), design: 'pet' }), later: [{ id: 'l1', t: 'бегать' }] } });
    await page.locator('button[data-act=next]').click();
    await shot(page, '.card:has([data-act=back])', 'privychka-back.png');
  });

  test('the stand panel', async ({ page }) => {
    const { iso, state } = at(6, 'crystal');
    await openAt(page, iso, { state });
    await shot(page, '#pStand', 'privychka-panel.png');
  });
});
