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
 * Since site c2be380 the block shows even at zero while a calendar runs, and a muted italic hint stands in for it
 * only before the start or out of season.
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

  // site c2be380: «ждёт» only for exactly one window (21, 31 → «ждут ответа: 21»)
  for (const [answered, line] of [[10, 'ждут ответа: 21'], [20, 'ждут ответа: 11'], [30, 'ждёт ответа: 1'], [27, 'ждут ответа: 4'], [0, 'ждут ответа: 31']] as const)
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

  // site c2be380 (stand only, replaces the hints of b77e0bd): while a calendar runs, its progress block shows even at
  // zero; a muted italic hint only before the start or out of season
  const hintOf = async (m: Locator) => {
    await expect(m).toBeVisible();
    await expect(m).toHaveClass(/\bhint\b/);
    await expect(m.locator('.mh, ul.ml')).toHaveCount(0);
    return m;
  };
  const progressOf = async (m: Locator) => {
    await expect(m).toBeVisible();
    await expect(m).not.toHaveClass(/\bhint\b/);
    return m;
  };

  test('nothing yet, January 2027: «Итоги» and «Год с собой» show their progress at zero, «Слово дня» a hint (c2be380)', async ({ page }) => {
    const hub = await open(page, STAND_JAN_2, {});
    await expectProgress(await progressOf(hub.mineItogi), 'Твои итоги 2026:', ['открыто 0 окон из 31', 'ждут ответа: 31']);
    await expectProgress(await progressOf(hub.mineGod), 'Твой 2027:', ['открыто 0 окон', 'ждут ответа: 2']);
    await expect(await hintOf(hub.mineSlovo)).toHaveText('Сердечко на листке сохраняет его в избранное');
  });

  test('…the same in English (c2be380)', async ({ page }) => {
    const hub = await open(page, STAND_JAN_2, {}, 'en');
    await expectProgress(await progressOf(hub.mineItogi), 'Your 2026 review:', ['0 of 31 windows opened', '31 waiting for an answer']);
    await expectProgress(await progressOf(hub.mineGod), 'Your 2027:', ['0 windows opened', '2 waiting for an answer']);
    await expect(await hintOf(hub.mineSlovo)).toHaveText('Tap the heart on a page to keep it in your favorites');
  });

  test('…and the zero progress follows the language switch at once (c2be380)', async ({ page }) => {
    const hub = await open(page, STAND_JAN_2, {});
    await expectProgress(hub.mineGod, 'Твой 2027:', ['открыто 0 окон', 'ждут ответа: 2']);
    await page.locator('#lang button[data-l="en"]').click();
    await expectProgress(hub.mineGod, 'Your 2027:', ['0 windows opened', '2 waiting for an answer']);
    await expect(hub.mineSlovo).toHaveText('Tap the heart on a page to keep it in your favorites');
  });

  for (const [clock, standDay, days, waiting] of [
    ['2026-11-06', 1, '31 день', 'ждёт ответа: 1'],
    ['2026-11-13', 8, '24 дня', 'ждут ответа: 8'],
    ['2026-11-16', 11, '21 день', 'ждут ответа: 11'],
    ['2026-11-21', 16, '16 дней', 'ждут ответа: 16'],
    ['2026-12-05', 30, '2 дня', 'ждут ответа: 30'],
  ] as const)
    test(`December ${standDay}: «Итоги» at zero (${waiting}), the 2027 calendars count down ${days} (c2be380)`, async ({ page }) => {
      const hub = await open(page, at(clock), {});
      await expect(hub.chipItogi).toHaveText('Идёт сейчас');
      await expectProgress(await progressOf(hub.mineItogi), 'Твои итоги 2026:', ['открыто 0 окон из 31', waiting]);
      await expect(await hintOf(hub.mineGod)).toHaveText(`До старта ${days}`);
      await expect(await hintOf(hub.mineSlovo)).toHaveText(`До первого листка ${days}`);
    });

  test('December 31: «Старт завтра», «Первый листок завтра», all 31 windows waiting (c2be380)', async ({ page }) => {
    const hub = await open(page, at('2026-12-06'), {});
    await expectProgress(await progressOf(hub.mineItogi), 'Твои итоги 2026:', ['открыто 0 окон из 31', 'ждут ответа: 31']);
    await expect(await hintOf(hub.mineGod)).toHaveText('Старт завтра');
    await expect(await hintOf(hub.mineSlovo)).toHaveText('Первый листок завтра');
  });

  test('December in English: «N days to go», «Starts tomorrow» (c2be380)', async ({ page }) => {
    let hub = await open(page, at('2026-11-13'), {}, 'en');
    await expectProgress(hub.mineItogi, 'Your 2026 review:', ['0 of 31 windows opened', '8 waiting for an answer']);
    await expect(hub.mineGod).toHaveText('24 days to go');
    await expect(hub.mineSlovo).toHaveText('24 days to the first page');
    await page.clock.setSystemTime(at('2026-12-06'));
    hub = new HubPage(page, ROUTES.standHub);
    await page.reload();
    await expect(hub.mineGod).toHaveText('Starts tomorrow');
    await expect(hub.mineSlovo).toHaveText('The first page tomorrow');
  });

  test('out of season «Итоги» say when the next review opens; the others keep counting (c2be380)', async ({ page }) => {
    let hub = await open(page, at('2026-10-01'), {}); // the stands read it as 26 October 2026
    await expect(hub.chipItogi).toHaveText('Каждый декабрь');
    await expect(await hintOf(hub.mineItogi)).toHaveText('Следующие итоги откроются 1 декабря');
    await expect(await hintOf(hub.mineGod)).toHaveText('До старта 67 дней');
    await expect(await hintOf(hub.mineSlovo)).toHaveText('До первого листка 67 дней');
    await page.locator('#lang button[data-l="en"]').click();
    hub = new HubPage(page, ROUTES.standHub);
    await expect(await hintOf(hub.mineItogi)).toHaveText('The next review opens on December 1');
    await expect(hub.mineGod).toHaveText('67 days to go');
  });

  for (const [clock, name] of [['2026-11-13', '8 December 2026'], ['2026-12-08', '2 January 2027']] as const)
    test(`the hints of b77e0bd are gone on ${name}: no «Сегодня открылось окно», no «Все 31 окно открыты» (c2be380)`, async ({ page }) => {
      const hub = await open(page, at(clock), {});
      for (const lang of ['ru', 'en'] as const) {
        await page.locator(`#lang button[data-l="${lang}"]`).click();
        await expect(hub.mineItogi.locator('.mh')).toHaveText(lang === 'ru' ? 'Твои итоги 2026:' : 'Your 2026 review:');
        expect(await page.locator('main').innerText()).not.toMatch(/Сегодня открылось окно|Все 31 окно|opened today|All 31 windows are open/);
      }
    });

  test('as soon as there are favourites, «Слово дня» shows them in plain style instead of the hint (c2be380)', async ({ page }) => {
    const hub = await open(page, STAND_JAN_2, { ...itogi(1, 0), ...god(1, 0), 'slovo-2027-fav': [0] });
    for (const m of [hub.mineItogi, hub.mineGod, hub.mineSlovo]) await expect(m).not.toHaveClass(/\bhint\b/);
    await expect(hub.mineGod.locator('.mh')).toHaveText('Твой 2027:');
    await expect(hub.mineSlovo).toHaveText('В избранном 1 листок.');
    expect(await hub.mineSlovo.evaluate((e) => getComputedStyle(e).fontStyle)).toBe('normal');
  });

  test('a hint is muted and italic, with the same line on top as the progress block (c2be380)', async ({ page }) => {
    const hub = await open(page, at('2026-11-13'), {}); // 8 December: «Итоги» progress at zero, «Год с собой» a hint
    await expect(hub.mineGod).toHaveClass(/\bhint\b/);
    const [hint, prog] = await Promise.all([hub.mineGod, hub.mineItogi].map((m) => m.evaluate((e) => {
      const c = getComputedStyle(e);
      return { color: c.color, style: c.fontStyle, border: `${c.borderTopStyle} ${c.borderTopWidth}` };
    })));
    expect(hint.border).toBe(prog.border);
    expect(hint.border).not.toMatch(/^none/);
    expect(hint.color).not.toBe(prog.color);
    expect(hint.style).toBe('italic');
    expect(prog.style).toBe('normal');
  });

  test('the new description of «Год с собой» (b77e0bd)', async ({ page }) => {
    await open(page, STAND_JAN_2, {});
    await expect(page.locator('#aGod p[data-t="gP"]')).toHaveText('Вопросы к себе на целый год. Окна по будням короткие, на пару минут, а воскресные побольше. У каждого месяца своя тема.');
  });
});

/**
 * The hub in 2028. The stands' clock stops at the end of January 2027, so these tests lift that stop in the page they
 * receive (the site is untouched) and keep the 25-day shift: a browser clock of 7 December 2027 is 1 January 2028.
 * «Год с собой» goes on by itself (a leap year, 366 windows); «Слово дня» has the 365 pages of 2027 only.
 */
async function openLate(page: Page, clock: Date, seed: Record<string, unknown>, lang?: 'ru' | 'en') {
  await page.route((u) => u.pathname === '/test/' || u.pathname === '/test/index.html', async (route) => {
    const res = await route.fetch();
    const html = await res.text();
    const stop = 'END=new D(2027,1,1).getTime()-6e4';
    if (!html.includes(stop)) throw new Error('the stand hub clock stop has changed: update openLate()');
    await route.fulfill({ response: res, body: html.replace(stop, 'END=Infinity') });
  });
  return open(page, clock, seed, lang);
}
const late = (d: string) => at(d); // browser clock; the page reads it 25 days later

test.describe('Stands hub /test/ · 2028 (c2be380) @ui', () => {
  test('1 January 2028: «Твой 2028:» starts from zero, 2027 is not counted, the chips move on', async ({ page }) => {
    const hub = await openLate(page, late('2027-12-07'), { ...god(20, 20), 'slovo-2027-fav': [] });
    await expect(hub.chipItogi).toHaveText('Открыто до 31 января');
    await expect(hub.chipGod).toHaveText('Весь 2028-й год');
    await expect(hub.chipSlovo).toHaveText('2027');
    await expectProgress(hub.mineItogi, 'Твои итоги 2027:', ['открыто 0 окон из 31', 'ждут ответа: 31']);
    await expectProgress(hub.mineGod, 'Твой 2028:', ['открыто 0 окон', 'ждёт ответа: 1']);
  });

  test('…in English', async ({ page }) => {
    const hub = await openLate(page, late('2027-12-07'), {}, 'en');
    await expect(hub.chipItogi).toHaveText('Open until January 31');
    await expect(hub.chipGod).toHaveText('All of 2028');
    await expect(hub.chipSlovo).toHaveText('2027');
    await expectProgress(hub.mineGod, 'Your 2028:', ['0 windows opened', '1 waiting for an answer']);
  });

  test('in 2028 the favourites of 2027 are still counted', async ({ page }) => {
    const hub = await openLate(page, late('2028-02-20'), { 'slovo-2027-fav': [3, 4] });
    await expect(hub.mineSlovo).toHaveText('В избранном 2 листка.');
    await expect(hub.mineSlovo).not.toHaveClass(/\bhint\b/);
  });

  // Б-34, fixed on the stand (site 73d92e5): the last day of a leap year counts too (366 windows in 2028)
  test('on 31 December 2028 all 366 days of the year count, on 31 December 2027 all 365 (Б-34)', async ({ page }) => {
    const hub = await openLate(page, late('2028-12-06'), {});
    await expectProgress(hub.mineGod, 'Твой 2028:', ['открыто 0 окон', 'ждут ответа: 366']);
    await page.clock.setSystemTime(late('2027-12-06'));
    await page.reload();
    await expectProgress(hub.mineGod, 'Твой 2027:', ['открыто 0 окон', 'ждут ответа: 365']);
  });

  // Б-35, fixed on the stand (site 73d92e5): after 2027 «Слово дня» has no pages, so no hint at all with no favourites
  test('in 2028 «Слово дня» shows nothing with no favourites, and the link sits at the bottom (Б-35)', async ({ page }) => {
    const hub = await openLate(page, late('2028-05-07'), {}); // 1 June 2028
    await expect(hub.chipSlovo).toHaveText('2027');
    await expect(hub.mineSlovo).toBeEmpty();
    await expect(hub.mineSlovo).toBeHidden();
    await expect(hub.mineSlovo).not.toHaveClass(/\bhint\b/);
    await page.locator('#lang button[data-l="en"]').click();
    await expect(hub.chipSlovo).toHaveText('2027');
    await expect(hub.mineSlovo).toBeEmpty();
  });

  test('…and the heart hint stays for the whole of 2027 (Б-35)', async ({ page }) => {
    const hub = await openLate(page, late('2027-12-06'), {}); // 31 December 2027
    await expect(hub.mineSlovo).toHaveText('Сердечко на листке сохраняет его в избранное');
    await expect(hub.mineSlovo).toHaveClass(/\bhint\b/);
  });

  test('in 2028 with no favourites the card links still line up at the bottom on a wide screen (Б-35)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1100 });
    await openLate(page, late('2028-05-07'), {});
    const bottoms = await page.locator('section.live a.cal .go').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().bottom)));
    expect(Math.max(...bottoms) - Math.min(...bottoms)).toBeLessThanOrEqual(1);
  });
});

/**
 * Status chips of the stands hub (site dc776d7, Dasha's texts): the whole cycle, with the edges between years.
 * `day` is the date the stand shows; the browser clock is 25 days earlier, and the clock stop is lifted (openLate).
 */
const START: [string, string] = ['Старт 1 января 2027', 'Starts January 1, 2027'];
const allOf = (y: number): [string, string] => [`Весь ${y}-й год`, `All of ${y}`];
const CHIPS: { day: string; itogi: [string, string]; god: [string, string]; slovo: [string, string] }[] = [
  { day: '2026-11-30', itogi: ['Каждый декабрь', 'Every December'], god: START, slovo: START },
  { day: '2026-12-01', itogi: ['Идёт сейчас', 'Running now'], god: START, slovo: START },
  { day: '2026-12-31', itogi: ['Идёт сейчас', 'Running now'], god: START, slovo: START },
  { day: '2027-01-01', itogi: ['Открыто до 31 января', 'Open until January 31'], god: allOf(2027), slovo: allOf(2027) },
  { day: '2027-01-31', itogi: ['Открыто до 31 января', 'Open until January 31'], god: allOf(2027), slovo: allOf(2027) },
  { day: '2027-02-01', itogi: ['Каждый декабрь', 'Every December'], god: allOf(2027), slovo: allOf(2027) },
  { day: '2027-12-20', itogi: ['Идёт сейчас', 'Running now'], god: allOf(2027), slovo: allOf(2027) },
  { day: '2028-01-10', itogi: ['Открыто до 31 января', 'Open until January 31'], god: allOf(2028), slovo: ['2027', '2027'] },
  { day: '2028-06-01', itogi: ['Каждый декабрь', 'Every December'], god: allOf(2028), slovo: ['2027', '2027'] },
  { day: '2029-01-05', itogi: ['Открыто до 31 января', 'Open until January 31'], god: allOf(2029), slovo: ['2027', '2027'] },
];
test.describe('Stands hub /test/ · status chips follow the calendar (dc776d7) @e2e', () => {
  for (const r of CHIPS)
    test(`${r.day}, RU and EN`, async ({ page }) => {
      const clock = new Date(new Date(`${r.day}T12:00:00+04:00`).getTime() - 25 * 864e5);
      const hub = await openLate(page, clock, {});
      for (const [li, lang] of (['ru', 'en'] as const).entries()) {
        if (lang === 'en') await page.locator('#lang button[data-l="en"]').click();
        await expect(hub.chipItogi).toHaveText(r.itogi[li]);
        await expect(hub.chipGod).toHaveText(r.god[li]);
        await expect(hub.chipSlovo).toHaveText(r.slovo[li]);
      }
    });
});

/** «Скоро» (site 9351392): a 2×2 grid on any screen wider than 860 px, one column up to 860 px. Same order. */
test.describe('Stands hub /test/ · «Coming soon» grid (9351392) @ui', () => {
  const grid = (page: Page) => page.locator('section.soon .idea').evaluateAll((els) => els.map((e) => {
    const r = e.getBoundingClientRect();
    return { x: Math.round(r.left), y: Math.round(r.top), h: Math.round(r.height) };
  }));
  for (const width of [861, 1100, 1280, 1920])
    test(`${width} px: two columns, two rows, cards of a row the same height, reading order kept`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, STAND_JAN_2, {});
      const c = await grid(page);
      expect(c).toHaveLength(4);
      expect(new Set(c.map((q) => q.x)).size).toBe(2);
      expect(new Set(c.map((q) => q.y)).size).toBe(2);
      expect(c[0].x).toBeLessThan(c[1].x); // 1 2 / 3 4
      expect(c[0].y).toBe(c[1].y);
      expect(c[2].y).toBeGreaterThan(c[0].y);
      expect(c[2].x).toBe(c[0].x);
      expect(Math.abs(c[0].h - c[1].h)).toBeLessThanOrEqual(1);
      expect(Math.abs(c[2].h - c[3].h)).toBeLessThanOrEqual(1);
    });
  for (const width of [860, 390, 320])
    test(`${width} px: one column`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, STAND_JAN_2, {});
      const c = await grid(page);
      expect(c).toHaveLength(4);
      expect(new Set(c.map((q) => q.x)).size).toBe(1);
      expect(c.map((q) => q.y)).toEqual([...c.map((q) => q.y)].sort((a, b) => a - b));
    });
});
