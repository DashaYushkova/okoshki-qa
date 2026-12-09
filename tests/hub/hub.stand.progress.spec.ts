import { test, expect } from '../../src/fixtures/test';
import type { Locator, Page } from '@playwright/test';
import { HubPage } from '../../src/pages/HubPage';
import { ROUTES } from '../../src/data/routes';
import { seedStorage } from '../../src/utils/storage';

/**
 * Stands hub /test/: the progress lines under «Итоги года» and «Год с собой» are a heading and a list
 * (Б-25, site f3a840a), and the second item counts what is still waiting for an answer (site 81aa107):
 * windows whose day has come, opened or not, minus those with an answer, never below 0.
 * The stands' clock adds 25 days to the real one and stops at the end of January 2027, so a browser clock in
 * November 2026 shows the December branch of «Итоги».
 */
const at = (d: string) => new Date(`${d}T12:00:00+04:00`);
const STAND_JAN_2 = at('2026-12-08'); // the stands read it as 2 January 2027

async function open(page: Page, clock: Date, seed: Record<string, unknown>, lang?: 'ru' | 'en') {
  await seedStorage(page, seed, { stand: true });
  await page.clock.install({ time: clock });
  const hub = new HubPage(page, ROUTES.standHub);
  await hub.open({ lang });
  return hub;
}
const itogi = (opened: number, answered: number) => {
  const o: Record<number, number> = {}, a: Record<number, Record<number, string>> = {};
  for (let d = 1; d <= opened; d++) { o[d] = 1; if (d <= answered) a[d] = { 0: 'ответ' }; }
  return { 'itogi-2026': { opened: o, ans: a } };
};
const god = (opened: number, answered: number) => {
  const o: Record<string, number> = {}, a: Record<string, Record<number, string>> = {};
  for (let d = 1; d <= opened; d++) { const k = `2027-01-${String(d).padStart(2, '0')}`; o[k] = 1; if (d <= answered) a[k] = { 0: 'а' }; }
  return { 'god-2027': { opened: o, ans: a } };
};
async function expectProgress(m: Locator, head: string, items: string[]) {
  await expect(m.locator('.mh')).toHaveText(head);
  await expect(m.locator('ul.ml > li')).toHaveText(items);
}

test.describe('Stands hub /test/ · progress lines: a heading and a list (Б-25) @ui', () => {
  test('«Итоги»: how many are opened, and how many are still waiting (January: all 31 days have come)', async ({ page }) => {
    const hub = await open(page, STAND_JAN_2, itogi(7, 2));
    await expectProgress(hub.mineItogi, 'Твои итоги 2026:', ['открыто 7 окон из 31', 'ждут ответа: 29']);
  });

  test('«Год с собой»: the days of 2027 so far, minus the answered ones', async ({ page }) => {
    const hub = await open(page, STAND_JAN_2, god(2, 1));
    await expectProgress(hub.mineGod, 'Твой 2027:', ['открыто 2 окна', 'ждёт ответа: 1']);
  });

  test('a day that has come counts even if its window was never opened', async ({ page }) => {
    const hub = await open(page, at('2026-12-11'), god(1, 1)); // 5 January: one opened and answered, four days skipped
    await expectProgress(hub.mineGod, 'Твой 2027:', ['открыто 1 окно', 'ждут ответа: 4']);
  });

  test('when nothing is waiting: «на все есть ответы»', async ({ page }) => {
    const hub = await open(page, STAND_JAN_2, { ...god(2, 2), ...itogi(31, 31) });
    await expectProgress(hub.mineGod, 'Твой 2027:', ['открыто 2 окна', 'на все есть ответы']);
    await expectProgress(hub.mineItogi, 'Твои итоги 2026:', ['открыто 31 окно из 31', 'на все есть ответы']);
  });

  for (const [answered, line] of [[10, 'ждёт ответа: 21'], [20, 'ждут ответа: 11'], [30, 'ждёт ответа: 1'], [27, 'ждут ответа: 4']] as const)
    test(`Russian agreement: ${line}`, async ({ page }) => {
      const hub = await open(page, STAND_JAN_2, itogi(31, answered));
      await expect(hub.mineItogi.locator('ul.ml > li').nth(1)).toHaveText(line);
    });

  test('in December «Итоги» count only the days of December so far', async ({ page }) => {
    const hub = await open(page, at('2026-11-13'), itogi(2, 1)); // the stands read it as 8 December 2026
    await expect(hub.chipItogi).toHaveText('Идёт сейчас');
    await expectProgress(hub.mineItogi, 'Твои итоги 2026:', ['открыто 2 окна из 31', 'ждут ответа: 7']);
  });

  test('more answers than days so far never goes below zero', async ({ page }) => {
    const hub = await open(page, at('2026-11-13'), itogi(12, 12)); // 8 December, 12 answered
    await expect(hub.mineItogi.locator('ul.ml > li').nth(1)).toHaveText('на все есть ответы');
  });

  test('in English', async ({ page }) => {
    const hub = await open(page, STAND_JAN_2, { ...itogi(2, 0), ...god(12, 12) }, 'en');
    await expectProgress(hub.mineItogi, 'Your 2026 review:', ['2 of 31 windows opened', '31 waiting for an answer']);
    await expectProgress(hub.mineGod, 'Your 2027:', ['12 windows opened', 'all answered so far']);
  });

  test('the lines follow the language switch at once', async ({ page }) => {
    const hub = await open(page, STAND_JAN_2, { ...itogi(1, 0), ...god(1, 0) });
    await expectProgress(hub.mineGod, 'Твой 2027:', ['открыто 1 окно', 'ждут ответа: 2']);
    await page.locator('#lang button[data-l="en"]').click();
    await expectProgress(hub.mineGod, 'Your 2027:', ['1 window opened', '2 waiting for an answer']);
    await expectProgress(hub.mineItogi, 'Your 2026 review:', ['1 of 31 windows opened', '31 waiting for an answer']);
  });

  test('a real list: two items with a «•» marker in the card colour; «Слово дня» stays one line', async ({ page }) => {
    const hub = await open(page, STAND_JAN_2, { ...itogi(2, 1), ...god(2, 1), 'slovo-2027-fav': [0, 1] });
    for (const m of [hub.mineItogi, hub.mineGod]) {
      await expect(m.locator('ul.ml > li')).toHaveCount(2);
      const [marker, acc] = await m.evaluate((el) => {
        const li = el.querySelector('ul.ml > li')!, b = getComputedStyle(li, '::before');
        const probe = document.createElement('i');
        probe.style.color = getComputedStyle(el).getPropertyValue('--acc');
        el.appendChild(probe);
        const c = getComputedStyle(probe).color;
        probe.remove();
        return [`${b.content}|${b.color}`, c];
      });
      expect(marker).toBe(`"•"|${acc}`);
      // the heading sits on its own line above the list
      const [h, l] = await Promise.all([m.locator('.mh').boundingBox(), m.locator('ul.ml').boundingBox()]);
      expect(h!.y + h!.height).toBeLessThanOrEqual(l!.y + 1);
    }
    await expect(hub.mineSlovo.locator('ul, li')).toHaveCount(0);
    await expect(hub.mineSlovo).toHaveText('В избранном 2 листка.');
  });


  // site 37d6e9f (stand only): «Открыть календарь» sits at the bottom of every card, with or without a progress block
  const linkBottoms = (page: Page) => page.locator('section.live a.cal .go').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().bottom)));
  const cardBottoms = (page: Page) => page.locator('section.live a.cal').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().bottom)));

  for (const [name, seed] of [
    ['only «Итоги» has progress', itogi(2, 1)],
    ['no card has progress', {}],
    ['every card has progress', { ...itogi(2, 1), ...god(2, 1), 'slovo-2027-fav': [0] }],
  ] as const)
    test(`on a wide screen the card links line up at the bottom: ${name} (37d6e9f)`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 1100 });
      await open(page, STAND_JAN_2, seed as Record<string, unknown>);
      const links = await linkBottoms(page), cards = await cardBottoms(page);
      expect(links.length).toBeGreaterThanOrEqual(3);
      // cards in one row share their height, so their links end on one line, the same distance above each card's bottom
      expect(Math.max(...links) - Math.min(...links)).toBeLessThanOrEqual(1);
      const gaps = links.map((l, i) => cards[i] - l);
      expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(1);
    });

  test('on a phone the link sits right under what is above it, text or hint (37d6e9f, b77e0bd)', async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 });
    await open(page, STAND_JAN_2, itogi(2, 1));
    const gap = await page.locator('#aGod').evaluate((c) => {
      const g = c.querySelector('.go')!;
      let prev = g.previousElementSibling as HTMLElement | null;
      while (prev && !prev.getBoundingClientRect().height) prev = prev.previousElementSibling as HTMLElement | null;
      return Math.round(g.getBoundingClientRect().top - prev!.getBoundingClientRect().bottom);
    });
    expect(gap).toBeGreaterThanOrEqual(0);
    expect(gap).toBeLessThan(40);
  });

  // site b77e0bd (stand only): a muted hint instead of empty space while a card has no progress yet
  const hintOf = async (m: Locator) => {
    await expect(m).toBeVisible();
    await expect(m).toHaveClass(/\bhint\b/);
    await expect(m.locator('.mh, ul.ml')).toHaveCount(0);
    return m;
  };

  test('nothing yet, January 2027: every card shows its hint (b77e0bd)', async ({ page }) => {
    const hub = await open(page, STAND_JAN_2, {});
    await expect(await hintOf(hub.mineItogi)).toHaveText('Все 31 окно открыты, можно начать');
    await expect(await hintOf(hub.mineGod)).toHaveText('Сегодня открылось окно 2');
    await expect(await hintOf(hub.mineSlovo)).toHaveText('Сердечко на листке сохраняет его в избранное');
  });

  test('…the same in English (b77e0bd)', async ({ page }) => {
    const hub = await open(page, STAND_JAN_2, {}, 'en');
    await expect(await hintOf(hub.mineItogi)).toHaveText('All 31 windows are open, you can still start');
    await expect(await hintOf(hub.mineGod)).toHaveText('Window 2 opened today');
    await expect(await hintOf(hub.mineSlovo)).toHaveText('Tap the heart on a page to keep it in your favorites');
  });

  for (const [clock, standDay, days] of [['2026-11-13', 8, '24 дня'], ['2026-11-16', 11, '21 день'], ['2026-11-21', 16, '16 дней'], ['2026-12-05', 30, '2 дня']] as const)
    test(`December ${standDay}: «Итоги» show today’s window, the 2027 calendars count down ${days} (b77e0bd)`, async ({ page }) => {
      const hub = await open(page, at(clock), {});
      await expect(await hintOf(hub.mineItogi)).toHaveText(`Сегодня открылось окно ${standDay}`);
      await expect(await hintOf(hub.mineGod)).toHaveText(`До старта ${days}`);
      await expect(await hintOf(hub.mineSlovo)).toHaveText(`До первого листка ${days}`);
    });

  test('December 31: «Старт завтра», «Первый листок завтра», window 31 (b77e0bd)', async ({ page }) => {
    const hub = await open(page, at('2026-12-06'), {});
    await expect(await hintOf(hub.mineItogi)).toHaveText('Сегодня открылось окно 31');
    await expect(await hintOf(hub.mineGod)).toHaveText('Старт завтра');
    await expect(await hintOf(hub.mineSlovo)).toHaveText('Первый листок завтра');
  });

  test('December in English: «N days to go», «Starts tomorrow» (b77e0bd)', async ({ page }) => {
    let hub = await open(page, at('2026-11-13'), {}, 'en');
    await expect(hub.mineItogi).toHaveText('Window 8 opened today');
    await expect(hub.mineGod).toHaveText('24 days to go');
    await expect(hub.mineSlovo).toHaveText('24 days to the first page');
    await page.clock.setSystemTime(at('2026-12-06'));
    hub = new HubPage(page, ROUTES.standHub);
    await page.reload();
    await expect(hub.mineGod).toHaveText('Starts tomorrow');
    await expect(hub.mineSlovo).toHaveText('The first page tomorrow');
  });

  test('outside December and January «Итоги» show no hint; the others keep counting (b77e0bd)', async ({ page }) => {
    const hub = await open(page, at('2026-10-01'), {}); // the stands read it as 26 October 2026
    await expect(hub.mineItogi).toBeHidden();
    await expect(hub.mineGod).toHaveText('До старта 67 дней');
    await expect(hub.mineSlovo).toHaveText('До первого листка 67 дней');
  });

  test('as soon as there is progress, the hint gives way to the progress lines (b77e0bd)', async ({ page }) => {
    const hub = await open(page, STAND_JAN_2, { ...itogi(1, 0), ...god(1, 0), 'slovo-2027-fav': [0] });
    for (const m of [hub.mineItogi, hub.mineGod, hub.mineSlovo]) await expect(m).not.toHaveClass(/\bhint\b/);
    await expect(hub.mineGod.locator('.mh')).toHaveText('Твой 2027:');
    await expect(hub.mineSlovo).toHaveText('В избранном 1 листок.');
  });

  test('a hint is muted, with the same line on top as the progress block (b77e0bd)', async ({ page }) => {
    const hub = await open(page, STAND_JAN_2, { ...itogi(1, 0) });
    const [hint, prog] = await Promise.all([hub.mineGod, hub.mineItogi].map((m) => m.evaluate((e) => { const c = getComputedStyle(e); return { color: c.color, border: `${c.borderTopStyle} ${c.borderTopWidth}` }; })));
    expect(hint.border).toBe(prog.border);
    expect(hint.border).not.toMatch(/^none/);
    expect(hint.color).not.toBe(prog.color);
  });

  test('the new description of «Год с собой» (b77e0bd)', async ({ page }) => {
    await open(page, STAND_JAN_2, {});
    await expect(page.locator('#aGod p[data-t="gP"]')).toHaveText('Вопросы к себе на целый год. Окна по будням короткие, на пару минут, а воскресные побольше. У каждого месяца своя тема.');
  });
});
