import { test, expect } from '../../src/fixtures/test';
import type { Locator, Page } from '@playwright/test';
import { TARGETS, isNext, moveTo, openOn } from './targets';

/**
 * The hub cards, on the stands' hub /test/ and, since the release of 9 Dec 2026 (site 75e1982, «(stand 7e448fd)»), on
 * the real hub too: the same code, so every check runs on both (see ./targets.ts; tests name the day the page shows).
 * The progress lines under «Итоги года» and «Год с собой» are a heading and a list
 * (Б-25, site f3a840a), and the second item counts what is still waiting for an answer (site 81aa107):
 * windows whose day has come, opened or not, minus those with an answer, never below 0.
 * Since site c2be380 the block shows even at zero while a calendar runs, and a muted italic hint stands in for it
 * only before the start or out of season.
 */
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
// cards come in rows (three a row before 1a69620, two a row on the stand since): compare within each row
const rowsOf = (page: Page) => page.locator('.live a.cal:not([hidden])').evaluateAll((cs) => {
  const rows = new Map<number, { link: number; card: number }[]>();
  for (const c of cs) {
    const r = c.getBoundingClientRect(), top = Math.round(r.top);
    rows.set(top, [...(rows.get(top) ?? []), { link: Math.round(c.querySelector('.go')!.getBoundingClientRect().bottom), card: Math.round(r.bottom) }]);
  }
  return [...rows.values()];
});
async function expectProgress(m: Locator, head: string, items: string[]) {
  await expect(m.locator('.mh')).toHaveText(head);
  await expect(m.locator('ul.ml > li')).toHaveText(items);
}

for (const t of TARGETS) {
  test.describe(`${t.title} · progress lines: a heading and a list (Б-25) @ui`, () => {
    test('«Итоги»: how many are opened, and how many are still waiting (January: all 31 days have come)', async ({ page }) => {
      const hub = await openOn(page, t, '2027-01-02', itogi(7, 2));
      await expectProgress(hub.mineItogi, 'Твои итоги 2026:', ['открыто 7 окон из 31', 'ждут ответа: 29']);
    });

    test('«Год с собой»: the days of 2027 so far, minus the answered ones', async ({ page }) => {
      const hub = await openOn(page, t, '2027-01-02', god(2, 1));
      await expectProgress(hub.mineGod, 'Твой 2027:', ['открыто 2 окна', 'ждёт ответа: 1']);
    });

    test('a day that has come counts even if its window was never opened', async ({ page }) => {
      const hub = await openOn(page, t, '2027-01-05', god(1, 1)); // 5 January: one opened and answered, four days skipped
      await expectProgress(hub.mineGod, 'Твой 2027:', ['открыто 1 окно', 'ждут ответа: 4']);
    });

    test('when nothing is waiting: «на все есть ответы»', async ({ page }) => {
      const hub = await openOn(page, t, '2027-01-02', { ...god(2, 2), ...itogi(31, 31) });
      await expectProgress(hub.mineGod, 'Твой 2027:', ['открыто 2 окна', 'на все есть ответы']);
      await expectProgress(hub.mineItogi, 'Твои итоги 2026:', ['открыто 31 окно из 31', 'на все есть ответы']);
    });

    // site c2be380: «ждёт» only for exactly one window (21, 31 → «ждут ответа: 21»)
    for (const [answered, line] of [[10, 'ждут ответа: 21'], [20, 'ждут ответа: 11'], [30, 'ждёт ответа: 1'], [27, 'ждут ответа: 4'], [0, 'ждут ответа: 31']] as const)
      test(`Russian agreement: ${line}`, async ({ page }) => {
        const hub = await openOn(page, t, '2027-01-02', itogi(31, answered));
        await expect(hub.mineItogi.locator('ul.ml > li').nth(1)).toHaveText(line);
      });

    test('in December «Итоги» count only the days of December so far', async ({ page }) => {
      const hub = await openOn(page, t, '2026-12-08', itogi(2, 1));
      await expect(hub.chipItogi).toHaveText((await isNext(t)) ? 'До 10 января' : 'Идёт сейчас'); // the next main page (c2d46ec): «До 10 января» all December
      await expectProgress(hub.mineItogi, 'Твои итоги 2026:', ['открыто 2 окна из 31', 'ждут ответа: 7']);
    });

    test('more answers than days so far never goes below zero', async ({ page }) => {
      const hub = await openOn(page, t, '2026-12-08', itogi(12, 12)); // 12 answered
      await expect(hub.mineItogi.locator('ul.ml > li').nth(1)).toHaveText('на все есть ответы');
    });

    test('in English', async ({ page }) => {
      const hub = await openOn(page, t, '2027-01-02', { ...itogi(2, 0), ...god(12, 12) }, 'en');
      await expectProgress(hub.mineItogi, 'Your 2026 review:', ['2 of 31 windows opened', '31 waiting for an answer']);
      await expectProgress(hub.mineGod, 'Your 2027:', ['12 windows opened', 'all answered so far']);
    });

    test('the lines follow the language switch at once', async ({ page }) => {
      const hub = await openOn(page, t, '2027-01-02', { ...itogi(1, 0), ...god(1, 0) });
      await expectProgress(hub.mineGod, 'Твой 2027:', ['открыто 1 окно', 'ждут ответа: 2']);
      await page.locator('#lang button[data-l="en"]').click();
      await expectProgress(hub.mineGod, 'Your 2027:', ['1 window opened', '2 waiting for an answer']);
      await expectProgress(hub.mineItogi, 'Your 2026 review:', ['1 of 31 windows opened', '31 waiting for an answer']);
    });

    test('a real list: two items with a «•» marker in the card colour; «Слово дня» stays one line', async ({ page }) => {
      const hub = await openOn(page, t, '2027-01-02', { ...itogi(2, 1), ...god(2, 1), 'slovo-2027-fav': [0, 1] });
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


    // site 37d6e9f: «Открыть календарь» sits at the bottom of every card, with or without a progress block


    for (const [name, seed] of [
      ['only «Итоги» has progress', itogi(2, 1)],
      ['no card has progress', {}],
      ['every card has progress', { ...itogi(2, 1), ...god(2, 1), 'slovo-2027-fav': [0] }],
    ] as const)
      test(`on a wide screen the card links line up at the bottom: ${name} (37d6e9f)`, async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 1100 });
        await openOn(page, t, '2027-01-02', seed as Record<string, unknown>);
        const rows = await rowsOf(page);
        expect(rows.flat().length).toBeGreaterThanOrEqual(3);
        // cards in one row share their height, so their links end on one line, the same distance above each card's bottom
        for (const row of rows.filter((r) => r.length > 1)) {
          const links = row.map((x) => x.link), gaps = row.map((x) => x.card - x.link);
          expect(Math.max(...links) - Math.min(...links)).toBeLessThanOrEqual(1);
          expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(1);
        }
      });

    test('on a phone the link sits right under what is above it, text or hint (37d6e9f, b77e0bd)', async ({ page }) => {
      await page.setViewportSize({ width: 393, height: 852 });
      await openOn(page, t, '2027-01-02', itogi(2, 1));
      const gap = await page.locator('#aGod').evaluate((c) => {
        const g = c.querySelector('.go')!;
        let prev = g.previousElementSibling as HTMLElement | null;
        while (prev && !prev.getBoundingClientRect().height) prev = prev.previousElementSibling as HTMLElement | null;
        return Math.round(g.getBoundingClientRect().top - prev!.getBoundingClientRect().bottom);
      });
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThan(40);
    });

    // site c2be380 (replaces the hints of b77e0bd): while a calendar runs, its progress block shows even at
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
      const hub = await openOn(page, t, '2027-01-02', {});
      await expectProgress(await progressOf(hub.mineItogi), 'Твои итоги 2026:', ['открыто 0 окон из 31', 'ждут ответа: 31']);
      await expectProgress(await progressOf(hub.mineGod), 'Твой 2027:', ['открыто 0 окон', 'ждут ответа: 2']);
      await expect(await hintOf(hub.mineSlovo)).toHaveText('Сердечко на листке сохраняет его в избранное');
    });

    test('…the same in English (c2be380)', async ({ page }) => {
      const hub = await openOn(page, t, '2027-01-02', {}, 'en');
      await expectProgress(await progressOf(hub.mineItogi), 'Your 2026 review:', ['0 of 31 windows opened', '31 waiting for an answer']);
      await expectProgress(await progressOf(hub.mineGod), 'Your 2027:', ['0 windows opened', '2 waiting for an answer']);
      await expect(await hintOf(hub.mineSlovo)).toHaveText('Tap the heart on a page to keep it in your favorites');
    });

    test('…and the zero progress follows the language switch at once (c2be380)', async ({ page }) => {
      const hub = await openOn(page, t, '2027-01-02', {});
      await expectProgress(hub.mineGod, 'Твой 2027:', ['открыто 0 окон', 'ждут ответа: 2']);
      await page.locator('#lang button[data-l="en"]').click();
      await expectProgress(hub.mineGod, 'Your 2027:', ['0 windows opened', '2 waiting for an answer']);
      await expect(hub.mineSlovo).toHaveText('Tap the heart on a page to keep it in your favorites');
    });

    for (const [day, standDay, days, waiting] of [
      ['2026-12-01', 1, '31 день', 'ждёт ответа: 1'],
      ['2026-12-08', 8, '24 дня', 'ждут ответа: 8'],
      ['2026-12-11', 11, '21 день', 'ждут ответа: 11'],
      ['2026-12-16', 16, '16 дней', 'ждут ответа: 16'],
      ['2026-12-30', 30, '2 дня', 'ждут ответа: 30'],
    ] as const)
      test(`December ${standDay}: «Итоги» at zero (${waiting}), the 2027 calendars count down ${days} (c2be380)`, async ({ page }) => {
        const hub = await openOn(page, t, day, {});
        await expect(hub.chipItogi).toHaveText((await isNext(t)) ? 'До 10 января' : 'Идёт сейчас'); // the next main page (c2d46ec): «До 10 января» all December
        await expectProgress(await progressOf(hub.mineItogi), 'Твои итоги 2026:', ['открыто 0 окон из 31', waiting]);
        await expect(await hintOf(hub.mineGod)).toHaveText(`До старта ${days}`);
        await expect(await hintOf(hub.mineSlovo)).toHaveText(`До первого листка ${days}`);
      });

    test('December 31: «Старт завтра», «Первый листок завтра», all 31 windows waiting (c2be380)', async ({ page }) => {
      const hub = await openOn(page, t, '2026-12-31', {});
      await expectProgress(await progressOf(hub.mineItogi), 'Твои итоги 2026:', ['открыто 0 окон из 31', 'ждут ответа: 31']);
      await expect(await hintOf(hub.mineGod)).toHaveText('Старт завтра');
      await expect(await hintOf(hub.mineSlovo)).toHaveText('Первый листок завтра');
    });

    test('December in English: «N days to go», «Starts tomorrow» (c2be380)', async ({ page }) => {
      let hub = await openOn(page, t, '2026-12-08', {}, 'en');
      await expectProgress(hub.mineItogi, 'Your 2026 review:', ['0 of 31 windows opened', '8 waiting for an answer']);
      await expect(hub.mineGod).toHaveText('24 days to go');
      await expect(hub.mineSlovo).toHaveText('24 days to the first page');
      hub = await moveTo(page, t, '2026-12-31');
      await expect(hub.mineGod).toHaveText('Starts tomorrow');
      await expect(hub.mineSlovo).toHaveText('The first page tomorrow');
    });

    test('out of season «Итоги» say when the next review opens; the others keep counting (c2be380)', async ({ page }) => {
      test.skip(await isNext(t), '«Итоги» are hidden out of season on the next main page (god/hub-next; the stands’ hub since 929c585, production since its release): hub.stand.next.spec.ts');
      const hub = await openOn(page, t, '2026-10-26', {});
      await expect(hub.chipItogi).toHaveText('Каждый декабрь');
      await expect(await hintOf(hub.mineItogi)).toHaveText('Следующие итоги откроются 1 декабря');
      await expect(await hintOf(hub.mineGod)).toHaveText('До старта 67 дней');
      await expect(await hintOf(hub.mineSlovo)).toHaveText('До первого листка 67 дней');
      await page.locator('#lang button[data-l="en"]').click();
      await expect(await hintOf(hub.mineItogi)).toHaveText('The next review opens on December 1');
      await expect(hub.mineGod).toHaveText('67 days to go');
    });

    for (const [day, name] of [['2026-12-08', '8 December 2026'], ['2027-01-02', '2 January 2027']] as const)
      test(`the hints of b77e0bd are gone on ${name}: no «Сегодня открылось окно», no «Все 31 окно открыты» (c2be380)`, async ({ page }) => {
        const hub = await openOn(page, t, day, {});
        for (const lang of ['ru', 'en'] as const) {
          await page.locator(`#lang button[data-l="${lang}"]`).click();
          await expect(hub.mineItogi.locator('.mh')).toHaveText(lang === 'ru' ? 'Твои итоги 2026:' : 'Your 2026 review:');
          expect(await page.locator('main').innerText()).not.toMatch(/Сегодня открылось окно|Все 31 окно|opened today|All 31 windows are open/);
        }
      });

    test('as soon as there are favourites, «Слово дня» shows them in plain style instead of the hint (c2be380)', async ({ page }) => {
      const hub = await openOn(page, t, '2027-01-02', { ...itogi(1, 0), ...god(1, 0), 'slovo-2027-fav': [0] });
      for (const m of [hub.mineItogi, hub.mineGod, hub.mineSlovo]) await expect(m).not.toHaveClass(/\bhint\b/);
      await expect(hub.mineGod.locator('.mh')).toHaveText('Твой 2027:');
      await expect(hub.mineSlovo).toHaveText('В избранном 1 листок.');
      expect(await hub.mineSlovo.evaluate((e) => getComputedStyle(e).fontStyle)).toBe('normal');
    });

    test('a hint is muted and italic, with the same line on top as the progress block (c2be380)', async ({ page }) => {
      const hub = await openOn(page, t, '2026-12-08', {}); // 8 December: «Итоги» progress at zero, «Год с собой» a hint
      await expect(hub.mineGod).toHaveClass(/\bhint\b/);
      const [hint, prog] = await Promise.all([hub.mineGod, hub.mineItogi].map((m) => m.evaluate((e) => {
        const c = getComputedStyle(e);
        return { color: c.color, style: c.fontStyle, border: `${c.borderTopStyle} ${c.borderTopWidth}` };
      })));
      expect(hint.border).toBe(prog.border);
      expect(hint.border).not.toMatch(/^none/);
      // site 030179d (stand): the progress block is quieter, in the same muted colour as a hint; italics tell them apart
      expect(hint.color).toBe(prog.color); // production too since the release of 11 Dec 2026 (15d8711)
      expect(hint.style).toBe('italic');
      expect(prog.style).toBe('normal');
    });

    test('the new description of «Год с собой» (b77e0bd)', async ({ page }) => {
      await openOn(page, t, '2027-01-02', {});
      // the stands' hub since a98b34d: descriptions evened out in length, waiting for Dasha's «да» — read by key, not word for word
      if (await isNext(t)) expect(((await page.locator('#aGod p[data-t="gP"]').textContent()) ?? '').trim().length).toBeGreaterThan(60);
      else await expect(page.locator('#aGod p[data-t="gP"]')).toHaveText('Вопросы к себе на целый год. Окна по будням короткие, на пару минут, а воскресные побольше. У каждого месяца своя тема.');
    });
  });

  /**
   * The hub in 2028. «Год с собой» goes on by itself (a leap year, 366 windows); «Слово дня» has the 365 pages of 2027 only.
   */
  test.describe(`${t.title} · 2028 (c2be380) @ui`, () => {
    test('1 January 2028: «Твой 2028:» starts from zero, 2027 is not counted, the chips move on', async ({ page }) => {
      const hub = await openOn(page, t, '2028-01-01', { ...god(20, 20), 'slovo-2027-fav': [] });
      await expect(hub.chipItogi).toHaveText('До 10 января'); // production too since 15d8711
      await expect(hub.chipGod).toHaveText('Весь 2028-й год');
      await expect(hub.chipSlovo).toHaveText('2027');
      await expectProgress(hub.mineItogi, 'Твои итоги 2027:', ['открыто 0 окон из 31', 'ждут ответа: 31']);
      await expectProgress(hub.mineGod, 'Твой 2028:', ['открыто 0 окон', 'ждёт ответа: 1']);
    });

    test('…in English', async ({ page }) => {
      const hub = await openOn(page, t, '2028-01-01', {}, 'en');
      await expect(hub.chipItogi).toHaveText('Until January 10');
      await expect(hub.chipGod).toHaveText('All of 2028');
      await expect(hub.chipSlovo).toHaveText('2027');
      await expectProgress(hub.mineGod, 'Your 2028:', ['0 windows opened', '1 waiting for an answer']);
    });

    test('in 2028 the favourites of 2027 are still counted', async ({ page }) => {
      const hub = await openOn(page, t, '2028-03-16', { 'slovo-2027-fav': [3, 4] });
      await expect(hub.mineSlovo).toHaveText('В избранном 2 листка.');
      await expect(hub.mineSlovo).not.toHaveClass(/\bhint\b/);
    });

    // Б-34, fixed in site 73d92e5 (production 75e1982): the last day of a leap year counts too (366 windows in 2028)
    test('on 31 December 2028 all 366 days of the year count, on 31 December 2027 all 365 (Б-34)', async ({ page }) => {
      const hub = await openOn(page, t, '2028-12-31', {});
      await expectProgress(hub.mineGod, 'Твой 2028:', ['открыто 0 окон', 'ждут ответа: 366']);
      await moveTo(page, t, '2027-12-31');
      await expectProgress(hub.mineGod, 'Твой 2027:', ['открыто 0 окон', 'ждут ответа: 365']);
    });

    // Б-35, fixed in site 73d92e5 (production 75e1982): after 2027 «Слово дня» has no pages, so no hint at all with no favourites
    test('in 2028 «Слово дня» shows nothing with no favourites, and the link sits at the bottom (Б-35)', async ({ page }) => {
      const hub = await openOn(page, t, '2028-06-01', {}); // 1 June 2028
      await expect(hub.chipSlovo).toHaveText('2027');
      await expect(hub.mineSlovo).toBeEmpty();
      // nothing shows: hidden, or (site 69346f7, cards in a subgrid) an empty row with a transparent line
      expect(await hub.mineSlovo.evaluate((e) => {
        const c = getComputedStyle(e);
        return c.display === 'none' || (c.borderTopColor === 'rgba(0, 0, 0, 0)' && e.getBoundingClientRect().height <= 1);
      }), 'the empty block shows nothing').toBe(true);
      await expect(hub.mineSlovo).not.toHaveClass(/\bhint\b/);
      await page.locator('#lang button[data-l="en"]').click();
      await expect(hub.chipSlovo).toHaveText('2027');
      await expect(hub.mineSlovo).toBeEmpty();
    });

    test('…and the heart hint stays for the whole of 2027 (Б-35)', async ({ page }) => {
      const hub = await openOn(page, t, '2027-12-31', {}); // 31 December 2027
      await expect(hub.mineSlovo).toHaveText('Сердечко на листке сохраняет его в избранное');
      await expect(hub.mineSlovo).toHaveClass(/\bhint\b/);
    });

    test('in 2028 with no favourites the card links still line up at the bottom on a wide screen (Б-35)', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 1100 });
      await openOn(page, t, '2028-06-01', {});
      for (const row of (await rowsOf(page)).filter((r) => r.length > 1)) {
        const bottoms = row.map((x) => x.link);
        expect(Math.max(...bottoms) - Math.min(...bottoms)).toBeLessThanOrEqual(1);
      }
    });
  });

  /**
   * Status chips (site dc776d7, Dasha's texts): the whole cycle, with the edges between years. Since site dfe4269
   * (stand only, Dasha 10 Dec 2026, 20:58) «Итоги» stay open until 10 January: the stand says «До 10 января» and moves
   * on to «Каждый декабрь» on the 11th; production keeps «Открыто до 31 января» until that release.
   */
  // the stands' hub since c2d46ec / 05a560a (Dasha, 13 Dec 2026): «Доступен с 1 января» before the start, and «Итоги»
  // say «До 10 января» all December; production keeps «Старт 1 января 2027» and «Идёт сейчас» until that release
  // production follows with its release (src/utils/release.ts): `next` picks the chips of the page the target shows
  const START = (next: boolean): [string, string] => (next ? ['Доступен с 1 января', 'Available starting January 1'] : ['Старт 1 января 2027', 'Starts January 1, 2027']);
  const allOf = (y: number): [string, string] => [`Весь ${y}-й год`, `All of ${y}`];
  const EVERY_DEC: [string, string] = ['Каждый декабрь', 'Every December'];
  // production too since the release of 11 Dec 2026 (15d8711)
  const JAN: [string, string] = ['До 10 января', 'Until January 10'];
  const LATE_JAN: [string, string] = EVERY_DEC;
  const DEC = (next: boolean): [string, string] => (next ? JAN : ['Идёт сейчас', 'Running now']);
  const CHIPS = (n: boolean): { day: string; itogi: [string, string]; god: [string, string]; slovo: [string, string] }[] => [
    { day: '2026-11-30', itogi: EVERY_DEC, god: START(n), slovo: START(n) },
    { day: '2026-12-01', itogi: DEC(n), god: START(n), slovo: START(n) },
    { day: '2026-12-31', itogi: DEC(n), god: START(n), slovo: START(n) },
    { day: '2027-01-01', itogi: JAN, god: allOf(2027), slovo: allOf(2027) },
    { day: '2027-01-10', itogi: JAN, god: allOf(2027), slovo: allOf(2027) },
    { day: '2027-01-11', itogi: LATE_JAN, god: allOf(2027), slovo: allOf(2027) },
    { day: '2027-01-31', itogi: LATE_JAN, god: allOf(2027), slovo: allOf(2027) },
    { day: '2027-02-01', itogi: EVERY_DEC, god: allOf(2027), slovo: allOf(2027) },
    { day: '2027-12-20', itogi: DEC(n), god: allOf(2027), slovo: allOf(2027) },
    { day: '2028-01-10', itogi: JAN, god: allOf(2028), slovo: ['2027', '2027'] },
    { day: '2028-06-01', itogi: EVERY_DEC, god: allOf(2028), slovo: ['2027', '2027'] },
    { day: '2029-01-05', itogi: JAN, god: allOf(2029), slovo: ['2027', '2027'] },
  ];
  test.describe(`${t.title} · «Итоги» in January (dfe4269 on the stand) @e2e`, () => {
    test('progress until 10 January; from the 11th the stand waits for the next December', async ({ page }) => {
      const hub = await openOn(page, t, '2027-01-10', itogi(3, 1));
      await expectProgress(hub.mineItogi, 'Твои итоги 2026:', ['открыто 3 окна из 31', 'ждут ответа: 30']);
      await moveTo(page, t, '2027-01-11');
      await expect(hub.mineItogi).toHaveText('Следующие итоги откроются 1 декабря');
      await expect(hub.mineItogi).toHaveClass(/\bhint\b/);
    });
  });

  test.describe(`${t.title} · status chips follow the calendar (dc776d7) @e2e`, () => {
    for (const [i, { day }] of CHIPS(false).entries())
      test(`${day}, RU and EN`, async ({ page }) => {
        const r = CHIPS(await isNext(t))[i];
        const hub = await openOn(page, t, r.day, {});
        for (const [li, lang] of (['ru', 'en'] as const).entries()) {
          if (lang === 'en') await page.locator('#lang button[data-l="en"]').click();
          await expect(hub.chipItogi).toHaveText(r.itogi[li]);
          await expect(hub.chipGod).toHaveText(r.god[li]);
          await expect(hub.chipSlovo).toHaveText(r.slovo[li]);
        }
      });
  });

  /** «Скоро» (site 9351392): a 2×2 grid on any screen wider than 860 px, one column up to 860 px. Same order. */
  test.describe(`${t.title} · «Coming soon» grid (9351392) @ui`, () => {
    const grid = (page: Page) => page.locator('section.soon .idea:not([hidden])').evaluateAll((els) => els.map((e) => {
      const r = e.getBoundingClientRect();
      return { x: Math.round(r.left), y: Math.round(r.top), h: Math.round(r.height) };
    }));
    for (const width of [861, 1100, 1280, 1920])
      test(`${width} px: two columns, two rows, cards of a row the same height, reading order kept`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await openOn(page, t, '2027-01-02', {});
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
        await openOn(page, t, '2027-01-02', {});
        const c = await grid(page);
        expect(c).toHaveLength(4);
        expect(new Set(c.map((q) => q.x)).size).toBe(1);
        expect(c.map((q) => q.y)).toEqual([...c.map((q) => q.y)].sort((a, b) => a - b));
      });
  });
}

/**
 * «Скоро», the «Одна привычка» card (site 809a919, stand only; text chosen by Dasha on 10 Dec 2026, 00:21–00:35): the last
 * sentence names the book it builds on. The real hub keeps the old sentence until the release. Since a98b34d the
 * description is new and waits for Dasha's «да»: only the book's name is checked, not the wording.
 */
test.describe('Stands hub /test/ · the «Одна привычка» card names its book (809a919) @ui', () => {
  const stand = TARGETS.find((x) => x.env === 'stand')!;
  test('RU', async ({ page }) => {
    await openOn(page, stand, '2027-01-02');
    await expect(page.locator('p[data-t=hbP]')).toContainText('«Атомные привычки»');
    await expect(page.locator('p[data-t=hbP]')).not.toContainText('С опорой на «Атомные привычки» и не только.');
  });
  test('EN, the title in italics', async ({ page }) => {
    await openOn(page, stand, '2027-01-02', {}, 'en');
    const p = page.locator('p[data-t=hbP]');
    await expect(p).toContainText('James Clear’s');
    await expect(p).toContainText('Atomic Habits');
    // Б-61 (lost in a98b34d, fixed in 7f757dc): the title in italics
    await expect(p.locator('i'), 'the book title in italics').toHaveText('Atomic Habits');
    await expect(p).not.toContainText('Based on “Atomic Habits” and more.');
  });
});

/**
 * The main page of the release of 11 Dec 2026 (site 1a69620, 68c3d69, ae0df2a, ce3b7d9, 08e4f63, 8025185; production
 * 15d8711 «(stand 8025185)»): four calendars two a row, a full «Офлайн-субботы» card, four cards in «Скоро» with
 * «Одна привычка» and «ИИ в повседневной жизни», «О проекте» with two tiles. On both hubs.
 */
const subData = (o: { started?: boolean; landed?: number }) => {
  const e: Record<number, unknown> = {};
  for (let i = 0; i < (o.landed ?? 0); i++) e[i] = { done: true, t1: 600, t2: 900 };
  return { 'subboty-2027': { started: !!o.started || (o.landed ?? 0) > 0, first: 0, e, list: [], tab: 'sat', step: -1, view: null, ui: {} } };
};
const sp = (s: string | null) => (s ?? '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
const SUB_P = {
  old: {
    ru: 'Каждую субботу 2027 года выключить интернет на телефоне и компьютере, а вечером ответить на несколько вопросов о том, как прошёл день. Всё, что захочется найти в интернете, можно записать в список на воскресенье.',
    en: 'Every Saturday of 2027, switch off the internet on your phone and computer, and in the evening answer a few questions about how the day went. Anything you want to look up online goes on a list for Sunday.',
  },
  b53: {
    ru: 'Каждая суббота 2027 года — рейс в режиме полёта: интернет выключен на телефоне и компьютере, а вечером несколько вопросов о том, как прошёл день. Всё, что захочется найти в интернете, сдаётся в багаж до воскресенья.',
    en: 'Every Saturday of 2027 is a flight in airplane mode: the internet is off on your phone and computer, and in the evening you answer a few questions about how the day went. Anything you want to look up online goes in your luggage until Sunday.',
  },
} as const;
/**
 * Bugs 53, 54 and 55 (site e49c70b, 12 Dec 2026): the Saturdays card in the flight theme, the new «Скоро» line and the
 * About icons centred on their headings. On the stands' hub since e49c70b, in production since the release 9b71511
 * «(stand e49c70b)», 12 Dec 2026, 22:40: both hubs have them.
 */
const hasBugs53to55 = (_t: { env: 'stand' | 'prod' }) => true;

for (const H of TARGETS) {
  test.describe(`${H.title} · the main page of this release @ui`, () => {
    test('four calendars, two a row above 860 px and one below; «Одна привычка» only in «Скоро»', async ({ page }) => {
      test.skip(await isNext(H), 'the next main page (god/hub-next; the stands’ hub since 929c585, production since its release): hub.stand.next.spec.ts');
      await page.setViewportSize({ width: 1280, height: 900 });
      await openOn(page, H, '2027-01-05', {});
      const cards = page.locator('section.live a.cal');
      expect(await cards.evaluateAll((cs) => cs.map((c) => c.id))).toEqual(['cItogi', 'aGod', 'aSlovo', 'aSub']);
      await expect(page.locator('#aHab')).toHaveCount(0);
      const xs = await cards.evaluateAll((cs) => cs.map((c) => Math.round(c.getBoundingClientRect().left)));
      expect(new Set(xs).size, 'two columns').toBe(2);
      await page.setViewportSize({ width: 860, height: 900 });
      const xs1 = await cards.evaluateAll((cs) => cs.map((c) => Math.round(c.getBoundingClientRect().left)));
      expect(new Set(xs1).size, 'one column at 860 px').toBe(1);
    });

    for (const [lang, soon] of [
      ['ru', { heads: ['Одна привычка', 'Что-то новое', 'Креативность', 'ИИ в повседневной жизни'], ai: 'Каждый день новый способ, как ИИ может помочь в обычной жизни: в делах, покупках, учёбе и отдыхе. Без программирования и технических знаний.', intro: 'Январь — время новых начинаний: одна привычка и что-то новое. А февраль — переходный месяц: самое время посмотреть на знакомое под новым углом и разобраться, как ИИ может помогать в обычной жизни.', intro54: 'Январь — время новых начинаний: одна привычка и эксперименты с новым. А февраль — переходный месяц: самое время посмотреть на знакомое под новым углом, а также разобраться, как ИИ может помогать в обычной жизни.' }],
      ['en', { heads: ['One Habit', 'Something New', 'Creativity', 'AI in Everyday Life'], ai: 'Each day, a new way to use AI for the little things: errands, shopping, learning and downtime. No coding or tech skills needed.', intro: 'January is a time for new beginnings: one habit and something new. And February is a month of transition, the right time to look at familiar things from a new angle and figure out how AI can help in everyday life.', intro54: 'January is a time for new beginnings: one habit and trying new things. And February is a month of transition, the right time to look at familiar things from a new angle, and also to figure out how AI can help in everyday life.' }],
    ] as const)
      test(`${lang.toUpperCase()}: «Скоро» has four cards, «ИИ в повседневной жизни» last, no «Офлайн-субботы»`, async ({ page }) => {
        test.skip(await isNext(H), 'the next main page (god/hub-next; the stands’ hub since 929c585, production since its release): hub.stand.next.spec.ts');
        await openOn(page, H, '2027-01-05', {}, lang);
        const heads = (await page.locator('.idea h3').allTextContents()).map(sp);
        expect(heads.slice(0, 1).concat(heads.slice(2))).toEqual([soon.heads[0], soon.heads[2], soon.heads[3]]);
        expect(heads).toHaveLength(4);
        expect(sp(await page.locator('[data-t=aiP]').textContent())).toBe(soon.ai);
        expect(sp(await page.locator('[data-t=soonP]').textContent()), 'the line above the cards (bug 54)').toBe(hasBugs53to55(H) ? soon.intro54 : soon.intro);
        await expect(page.locator('.idea [data-t=stH]')).toHaveCount(0);
      });

    for (const lang of ['ru', 'en'] as const)
      test(`${lang.toUpperCase()}: the «Офлайн-субботы» card — picture, chip, «52 рейса» / «52 окна», texts and a link with the language`, async ({ page }) => {
        await openOn(page, H, '2027-01-05', {}, lang);
        const card = page.locator('a.cal#aSub');
        await expect(card).toHaveAttribute('href', new RegExp(`subboty/\\?lang=${lang}$`));
        const pic = card.locator('.pic.sub');
        await expect(pic).toHaveAttribute('role', 'img');
        await expect(pic).toHaveAttribute('aria-label', lang === 'ru' ? 'Три иллюминатора самолёта: море с корабликом, облака на закате и горы ночью' : 'Three airplane windows: the sea with a little boat, clouds at sunset and mountains at night');
        const bg = await pic.evaluate((e) => getComputedStyle(e).backgroundImage);
        const src = /url\("?([^")]+)"?\)/.exec(bg)?.[1];
        expect(src, 'the picture is a CSS background').toMatch(/subboty-card\.jpg/);
        expect((await page.request.get(src!)).status()).toBe(200);
        const b53 = hasBugs53to55(H);
        await expect(card.locator('[data-t=n52]')).toHaveText(b53 ? (lang === 'ru' ? '52 рейса' : '52 flights') : (lang === 'ru' ? '52 окна' : '52 windows'));
        // the card titles are h3 under the row headings on the stands’ hub since 929c585
        await expect(card.locator((await isNext(H)) ? 'h3' : 'h2')).toHaveText(lang === 'ru' ? 'Офлайн-субботы' : 'Offline Saturdays');
        // the stands' hub since a98b34d: a new description waiting for Dasha's «да», read by key only
        if (await isNext(H)) expect(sp(await card.locator('[data-t=stP]').textContent()).length, 'a description').toBeGreaterThan(60);
        else expect(sp(await card.locator('[data-t=stP]').textContent()), 'the description (bug 53)').toBe(SUB_P[b53 ? 'b53' : 'old'][lang]);
      });

    // chip and #mSub by date and data (1a69620, 68c3d69), RU and EN; the hint wording of bug 53 (e49c70b) on the stand;
    // a Sunday at the end of a month and a Friday before a new month (audit item 16)
    // the shorter hint of 4f97719 (Dasha, 12 Dec 2026, 22:59: «убрать без сети… одной строчкой»): on the stands' hub;
    // production keeps the bug 53 wording until the release that names stand 4f97719 or later
    const nextSat = (short: boolean, lang: 'ru' | 'en', d: number, mRu: string, mEn: string) => (lang === 'ru'
      ? (short ? `Ближайший рейс в субботу, ${d} ${mRu}` : `Ближайший рейс без сети — в субботу, ${d} ${mRu}`)
      : (short ? `Next flight: Saturday, ${mEn} ${d}` : `Next offline flight: Saturday, ${mEn} ${d}`));
    const today = (b53: boolean, lang: 'ru' | 'en') => (lang === 'ru' ? (b53 ? 'Рейс без сети — сегодня' : 'Рейс сегодня') : (b53 ? 'Your offline flight is today' : 'Your flight is today'));
    type Mine = { hint: string } | { head: string; items: string[] } | { empty: true };
    // `short`: the next main page (the stands' hub, production since its release), picked in each test
    const subRows = (short: boolean, lang: 'ru' | 'en') => {
      const en = lang === 'en', b53 = hasBugs53to55(H);
      // the stands' hub since 05a560a: «Первый рейс 2 января» until the first flight; production «Старт 2 января 2027»
      const start = short ? (en ? 'First flight: January 2' : 'Первый рейс 2 января') : (en ? 'Starts January 2, 2027' : 'Старт 2 января 2027'), all = en ? 'All of 2027' : 'Весь 2027-й год';
      const rows: [string, string, unknown, string, Mine][] = [
        ['before 2 January', '2026-12-31', {}, start, { hint: en ? '2 days to the first flight' : 'До первого рейса 2 дня' }],
        ['the day before', '2027-01-01', {}, start, { hint: en ? 'The first flight is tomorrow' : 'Первый рейс завтра' }],
        ['a weekday of 2027, not joined', '2027-01-05', {}, all, { hint: nextSat(short, lang, 9, 'января', 'January') }],
        ['a Sunday at the end of a month', '2027-01-31', {}, all, { hint: nextSat(short, lang, 6, 'февраля', 'February') }],
        ['a Friday before a new month', '2027-04-30', {}, all, { hint: nextSat(short, lang, 1, 'мая', 'May') }],
        ['a Saturday, not joined', '2027-01-09', {}, all, { hint: today(b53, lang) }],
        ['joined (a boarding pass), no flights', '2027-01-05', subData({ started: true }), all, { head: en ? 'Your Saturdays in 2027:' : 'Твои субботы 2027:', items: [en ? '0 offline flights' : 'рейсов без сети: 0'] }],
        ['two landed flights', '2027-01-20', subData({ landed: 2 }), all, { head: en ? 'Your Saturdays in 2027:' : 'Твои субботы 2027:', items: [en ? '2 offline flights' : 'рейсов без сети: 2'] }],
        ['after the year, not joined', '2028-01-05', {}, '2027', { empty: true }],
      ];
      return rows;
    };
    for (const lang of ['ru', 'en'] as const)
      for (const [k, [when, day]] of subRows(false, lang).entries())
        test(`${lang.toUpperCase()}: «Офлайн-субботы» card ${when} (${day}): the chip and the line under it`, async ({ page }) => {
          const [, , data, chip, mine] = subRows(await isNext(H), lang)[k];
          await openOn(page, H, day, data as never, lang);
          await expect(page.locator('#sSub')).toHaveText(chip);
          const m = page.locator('#mSub');
          if ('hint' in mine) { await expect(m).toHaveText(mine.hint); await expect(m).toHaveClass(/\bhint\b/); }
          else if ('head' in mine) await expectProgress(m, mine.head, [...mine.items]);
          else await expect(m).toBeEmpty();
        });

    // 60560f4 (Dasha, 12 Dec 2026, 22:54: «попадала в тон голубого окошка»): the card's accent, its «Открыть календарь →»
    // included, is the blue of the sea porthole on the stands' hub; production keeps #6fd6c2 until the next release
    test('the «Открыть календарь» link of the card is in its accent colour: the porthole blue on the stand (60560f4)', async ({ page }) => {
      await openOn(page, H, '2027-01-05', {});
      await expect(page.locator('#aSub .go')).toHaveCSS('color', (await isNext(H)) ? 'rgb(122, 180, 236)' : 'rgb(111, 214, 194)');
      for (const [id, rgb] of [['#aItogi', 'rgb(255, 106, 76)'], ['#aGod', 'rgb(143, 176, 255)'], ['#aSlovo', 'rgb(240, 178, 122)']] as const)
        if (await page.locator(`${id} .go`).count()) await expect(page.locator(`${id} .go`), `${id} keeps its colour`).toHaveCSS('color', rgb);
    });

    test('EN: «Your Saturdays in 2027:» and «1 offline flight»', async ({ page }) => {
      await openOn(page, H, '2027-01-20', subData({ landed: 1 }), 'en');
      await expectProgress(page.locator('#mSub'), 'Your Saturdays in 2027:', ['1 offline flight']);
    });

    // what counts as a flight and when the block is empty (1a69620, 68c3d69; audit item 2): a flight counts when it is
    // done or has both a takeoff and a landing time; a landed flight joins even without a boarding pass; after 2027 the
    // block stays while there are flights; the hint stops at the last Saturday of 2027
    const raw = (e: Record<number, unknown>, started = false) => ({ 'subboty-2027': { started, first: 0, e, list: [], tab: 'sat', step: -1, view: null, ui: {} } });
    for (const [when, day, data, mine] of [
      ['a takeoff without a landing neither counts nor joins', '2027-01-05', raw({ 0: { t1: 600 } }), { hint: (short: boolean) => nextSat(short, 'ru', 9, 'января', 'January') }],
      ['a takeoff without a landing, with a boarding pass: joined, 0 flights', '2027-01-05', raw({ 0: { t1: 600 } }, true), { head: 'Твои субботы 2027:', items: ['рейсов без сети: 0'] }],
      ['takeoff and landing times without «done» count, and join without a boarding pass', '2027-01-05', raw({ 0: { t1: 600, t2: 900 } }), { head: 'Твои субботы 2027:', items: ['рейсов без сети: 1'] }],
      ['«done» alone counts', '2027-01-20', raw({ 0: { done: true }, 1: { t1: 600 } }), { head: 'Твои субботы 2027:', items: ['рейсов без сети: 1'] }],
      ['after 2027 the block stays while there are flights', '2028-01-05', subData({ landed: 2 }), { head: 'Твои субботы 2027:', items: ['рейсов без сети: 2'] }],
      ['after 2027 with a boarding pass but no flights: empty', '2028-01-05', subData({ started: true }), { empty: true }],
      ['25 December 2027, the last Saturday', '2027-12-25', {}, { hint: today(hasBugs53to55(H), 'ru') }],
      ['26 December 2027: no Saturday of 2027 is left, empty', '2027-12-26', {}, { empty: true }],
      ['31 December 2027, empty', '2027-12-31', {}, { empty: true }],
    ] as [string, string, unknown, Mine | { hint: (short: boolean) => string }][])
      test(`«Офлайн-субботы» card: ${when} (${day})`, async ({ page }) => {
        await openOn(page, H, day, data as never);
        const m = page.locator('#mSub');
        if ('hint' in mine) {
          await expect(m).toHaveText(typeof mine.hint === 'function' ? mine.hint(await isNext(H)) : mine.hint);
          await expect(m).toHaveClass(/\bhint\b/);
        }
        else if ('head' in mine) await expectProgress(m, mine.head, [...mine.items]);
        else await expect(m).toBeEmpty();
      });

    for (const [lang, t] of [
      ['ru', { p: ['Okoshki — бесплатные веб-календари для разговоров с собой. Каждый день открывается одно окошко, а за ним вопрос или маленькое дело: несколько минут, чтобы заметить, как ты, что для тебя важно и чего хочется дальше.', 'Календари помогают посмотреть на себя со стороны, завести новую привычку и наладить отношения с собой и с миром вокруг. У каждого своя тема, от рефлексии до повседневной жизни, и новые календари появляются регулярно.'], pvH: 'Личные данные', pvP: 'Сайт не собирает и не хранит личные данные: здесь нет регистрации, аккаунтов и рекламы. Ответы хранятся только в браузере на твоём устройстве. Если нужно сохранить копию ответов, то кнопка для этого есть внутри каждого календаря.', inH: 'Установка на телефон' }],
      ['en', { p: ['Okoshki (Russian for “little windows”) is a collection of free web calendars for conversations with yourself. Each day one window opens with a question or a small task: a few minutes to notice how you are, what matters and what you want next.', 'The calendars help with self-reflection, building new habits and a better relationship with yourself and the world around you. Every calendar has its own theme, from reflection to everyday life, and new ones arrive regularly.'], pvH: 'Personal data', pvP: 'The site doesn’t collect or store personal data: no sign-up, no accounts, no ads. Your answers are kept only in the browser on your device. If you want to save a copy of your answers, every calendar has a button for that.', inH: 'Install on your phone' }],
    ] as const)
      test(`${lang.toUpperCase()}: «О проекте» — two paragraphs and two tiles, «Личные данные» and «Установка на телефон» (ce3b7d9, 08e4f63)`, async ({ page }) => {
        await openOn(page, H, '2027-01-05', {}, lang);
        const box = page.locator('section.project');
        expect((await box.locator(':scope > p').allTextContents()).map(sp)).toEqual([...t.p]);
        await expect(page.locator('[data-t=prP3], [data-t=priv]')).toHaveCount(0);
        const tiles = box.locator('.pfacts > .pfact');
        await expect(tiles).toHaveCount(2);
        expect(sp(await tiles.nth(0).locator('h4[data-t=pvH]').textContent())).toBe(t.pvH);
        expect(sp(await tiles.nth(0).locator('[data-t=pvP]').textContent())).toBe(t.pvP);
        expect(sp(await tiles.nth(1).locator('h4[data-t=inH]').textContent())).toBe(t.inH);
        await expect(tiles.nth(1).locator('.inst[data-t=inst] li')).toHaveCount(2);
        for (const tile of await tiles.all()) await expect(tile.locator('.pfh svg.pic')).toHaveAttribute('aria-hidden', 'true');
      });

    // bug 55 (e49c70b): the round icon of each About tile is 34x34, centred on its heading (one line or two), 12 px before it
    for (const lang of ['ru', 'en'] as const)
      for (const w of [320, 390, 700, 701, 1280, 1920])
        test(`${lang.toUpperCase()} ${w} px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)`, async ({ page }) => {
          await page.setViewportSize({ width: w, height: 900 });
          await openOn(page, H, '2027-01-05', {}, lang);
          const rows = await page.locator('section.project .pfact .pfh').evaluateAll((hs) => hs.map((h) => {
            const i = h.querySelector('svg.pic')!.getBoundingClientRect(), t = h.querySelector('h4')!.getBoundingClientRect(), r = h.getBoundingClientRect();
            return { iw: i.width, ih: i.height, dy: (i.top + i.bottom) / 2 - (t.top + t.bottom) / 2, gap: t.left - i.right, box: r.height, head: t.height };
          }));
          expect(rows).toHaveLength(2);
          for (const [n, r] of rows.entries()) {
            const at = `tile ${n + 1}`;
            expect([r.iw, r.ih], `${at}: icon size`).toEqual([34, 34]);
            expect(Math.abs(r.dy), `${at}: icon centre vs heading centre`).toBeLessThanOrEqual(1);
            expect(Math.abs(r.gap - 12), `${at}: icon → heading (${r.gap.toFixed(1)} px)`).toBeLessThanOrEqual(1);
            expect(Math.abs(r.box - Math.max(34, r.head)), `${at}: the row is as tall as the icon or the heading`).toBeLessThanOrEqual(1);
          }
        });

    for (const [w, row] of [[1280, true], [701, true], [700, false], [390, false]] as const)
      test(`${w} px: the two tiles sit ${row ? 'side by side' : 'one under the other'}, nothing sticks out`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: 900 });
        await openOn(page, H, '2027-01-05', {});
        const [a, b] = await page.locator('section.project .pfact').evaluateAll((ts) => ts.map((x) => { const r = x.getBoundingClientRect(); return { top: Math.round(r.top), left: Math.round(r.left) }; }));
        if (row) { expect(a.top).toBe(b.top); expect(b.left).toBeGreaterThan(a.left); }
        else { expect(b.top).toBeGreaterThan(a.top); expect(b.left).toBe(a.left); }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      });
  });
}
