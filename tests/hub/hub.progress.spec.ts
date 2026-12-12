import { test, expect, expectKnownBug } from '../../src/fixtures/test';
import { withoutKnownHanging } from '../../src/data/known-issues';
import type { Locator } from '@playwright/test';
import { HubPage } from '../../src/pages/HubPage';
import { at, plural } from '../../src/utils/dates';
import { hangingWords, unGluedDashes } from '../../src/utils/layout';
import { seedStorage } from '../../src/utils/storage';

/**
 * The hub reads each calendar's progress from the browser (same origin) and shows it under the card. Progress is
 * seeded straight into localStorage, so no calendar content is touched. Since the release of 9 Dec 2026 (site 75e1982,
 * «(stand 7e448fd)») «Итоги» and «Год с собой» show a heading and a list: how many windows are opened, and how many
 * days that have come still wait for an answer (Б-25, 81aa107, c2be380). The same card checks run on the stands' hub
 * and here in hub.cards.spec.ts; this file keeps what only the real hub's data shows (the card pictures, plurals).
 */
async function expectProgress(m: Locator, head: string, items: string[]) {
  await expect(m.locator('.mh')).toHaveText(head);
  await expect(m.locator('ul.ml > li')).toHaveText(items);
}
const waitingRu = (n: number) => (n === 0 ? 'на все есть ответы' : n === 1 ? 'ждёт ответа: 1' : `ждут ответа: ${n}`);
const waitingEn = (n: number) => (n === 0 ? 'all answered so far' : `${n} waiting for an answer`);
const JUNE_1 = 152; // 1 June 2027 is day 152 of the year
/** «Итоги» progress: windows 1..opened opened, the first `answered` of them with an answer. */
const itogiState = (opened: number, answered = 0) => {
  const o: Record<number, number> = {}, a: Record<number, Record<number, string>> = {};
  for (let d = 1; d <= opened; d++) { o[d] = 1; if (d <= answered) a[d] = { 0: 'ответ' }; }
  return { opened: o, ans: a };
};

/** «Год с собой» progress: `opened` windows, the first `answered` with an answer; `daily` puts them on the real days
 * of 2027 from 1 January (otherwise 28 a month, as before). */
const godState = (opened: number, answered: number, daily = false) => {
  const o: Record<string, number> = {}, a: Record<string, Record<string, string>> = {};
  for (let i = 0; i < opened; i++) {
    const k = daily
      ? new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10)
      : `2027-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`;
    o[k] = 1;
    if (i < answered) a[k] = { 0: 'ответ' };
  }
  return { opened: o, ans: a, t: {}, start: '2027-01-01', letters: {}, lt: {} };
};

test.describe('Hub · personal progress lines @e2e', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: at(2027, 3, 1) });
  });

  test('nothing opened yet, 1 March 2027: «Год с собой» at zero, «Итоги» say when they open, «Слово дня» a hint', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await expectProgress(hub.mineGod, 'Твой 2027:', ['открыто 0 окон', 'ждут ответа: 60']);
    await expect(hub.mineItogi).toHaveText('Следующие итоги откроются 1 декабря');
    await expect(hub.mineItogi).toHaveClass(/\bhint\b/);
    await expect(hub.mineSlovo).toHaveText('Сердечко на листке сохраняет его в избранное');
    await expect(hub.mineSlovo).toHaveClass(/\bhint\b/);
  });

  for (const [opened, answered] of [[1, 1], [2, 0], [5, 3], [11, 11], [21, 20], [22, 2], [100, 90], [111, 5], [151, 151], [152, 151], [152, 152]] as const) {
    test(`«Год с собой» on 1 June 2027: ${opened} opened, ${answered} answered · RU plural`, async ({ page }) => {
      await page.clock.setSystemTime(at(2027, 6, 1));
      await seedStorage(page, { 'god-2027': godState(opened, answered, true) });
      const hub = new HubPage(page);
      await hub.open({ lang: 'ru' });
      await expectProgress(hub.mineGod, 'Твой 2027:', [`открыто ${opened} ${plural(opened, 'окно', 'окна', 'окон')}`, waitingRu(JUNE_1 - answered)]);
    });
  }

  for (const [opened, answered] of [[1, 0], [2, 2], [30, 1], [152, 151], [152, 152]] as const) {
    test(`«Год с собой» on 1 June 2027: ${opened} opened, ${answered} answered · EN wording`, async ({ page }) => {
      await page.clock.setSystemTime(at(2027, 6, 1));
      await seedStorage(page, { 'god-2027': godState(opened, answered, true) });
      const hub = new HubPage(page);
      await hub.open({ lang: 'en' });
      await expectProgress(hub.mineGod, 'Your 2027:', [`${opened} ${opened === 1 ? 'window' : 'windows'} opened`, waitingEn(JUNE_1 - answered)]);
    });
  }

  test('blank answers are not counted as answered', async ({ page }) => {
    await seedStorage(page, { 'god-2027': { opened: { '2027-01-01': 1, '2027-01-02': 1 }, ans: { '2027-01-01': { 0: '   ' }, '2027-01-02': { 0: '', 1: 'да' } } } });
    const hub = new HubPage(page);
    await hub.open();
    await expectProgress(hub.mineGod, 'Твой 2027:', ['открыто 2 окна', 'ждут ответа: 59']);
  });

  test('from 2028 «Год с собой» counts the new year only, and lights only its windows', async ({ page }) => {
    await page.clock.setSystemTime(at(2028, 3, 1));
    const y28 = godState(2, 1);
    const shift = (s: ReturnType<typeof godState>) => JSON.parse(JSON.stringify(s).replaceAll('2027-', '2028-'));
    await seedStorage(page, { 'god-2027': godState(40, 30), 'god-2028': shift(y28), 'slovo-2027-fav': [1, 2] });
    const hub = new HubPage(page);
    await hub.open();
    await expectProgress(hub.mineGod, 'Твой 2028:', ['открыто 2 окна', 'ждут ответа: 60']); // 1 March 2028 is day 61
    await expect(hub.picGod.locator('.doors i.on')).toHaveCount(2);
    await expect(hub.mineSlovo).toHaveText('В избранном 2 листка.');
  });

  test('in 2027 a stray 2028 year is not counted', async ({ page }) => {
    const shift = (s: ReturnType<typeof godState>) => JSON.parse(JSON.stringify(s).replaceAll('2027-', '2028-'));
    await seedStorage(page, { 'god-2027': godState(3, 0), 'god-2028': shift(godState(9, 9)) });
    const hub = new HubPage(page);
    await hub.open();
    await expectProgress(hub.mineGod, 'Твой 2027:', ['открыто 3 окна', 'ждут ответа: 60']);
  });

  test('lit windows in the card picture match the opened count', async ({ page }) => {
    await seedStorage(page, { 'god-2027': godState(7, 0) });
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.picGod.locator('.doors i')).toHaveCount(32);
    await expect(hub.picGod.locator('.doors i.on')).toHaveCount(7);
  });

  test('the card picture never lights more than its 32 windows', async ({ page }) => {
    await seedStorage(page, { 'god-2027': godState(200, 0) });
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.picGod.locator('.doors i.on')).toHaveCount(32);
  });

  for (const n of [1, 2, 5, 21, 104]) {
    test(`«Слово дня»: ${n} favourites · RU plural`, async ({ page }) => {
      await seedStorage(page, { 'slovo-2027-fav': Array.from({ length: n }, (_, i) => i) });
      const hub = new HubPage(page);
      await hub.open({ lang: 'ru' });
      await expect(hub.mineSlovo).toHaveText(`В избранном ${n} ${plural(n, 'листок', 'листка', 'листков')}.`);
    });
  }

  for (const n of [1, 3]) {
    test(`«Слово дня»: ${n} favourites · EN wording`, async ({ page }) => {
      await seedStorage(page, { 'slovo-2027-fav': Array.from({ length: n }, (_, i) => i) });
      const hub = new HubPage(page);
      await hub.open({ lang: 'en' });
      await expect(hub.mineSlovo).toHaveText(`${n} ${n === 1 ? 'sheet' : 'sheets'} in your favorites.`);
    });
  }

  test('corrupted stored data does not break the page: it counts as nothing yet', async ({ page }) => {
    await seedStorage(page, { 'god-2027': '{not json', 'slovo-2027-fav': 'oops' });
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.cards).toHaveCount(4);
    await expectProgress(hub.mineGod, 'Твой 2027:', ['открыто 0 окон', 'ждут ответа: 60']);
    await expect(hub.mineSlovo).toHaveText('Сердечко на листке сохраняет его в избранное');
  });

  test.describe('in December the «Итоги» line counts this year', () => {
    test('shows opened and answered windows out of 31', async ({ page }) => {
      await page.clock.setSystemTime(at(2026, 12, 12));
      await seedStorage(page, { 'itogi-2026': { opened: { 1: 1, 2: 1, 3: 1 }, ans: { 1: { 0: 'x' }, 2: { 0: 'y' } } } });
      const hub = new HubPage(page);
      await hub.open();
      await expectProgress(hub.mineItogi, 'Твои итоги 2026:', ['открыто 3 окна из 31', 'ждут ответа: 10']);
      await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(3);
    });
    for (const [n, line] of [
      [1, 'открыто 1 окно из 31'],
      [4, 'открыто 4 окна из 31'],
      [12, 'открыто 12 окон из 31'],
      [31, 'открыто 31 окно из 31'],
    ] as const) {
      test(`${n} opened → ${n} lit windows in the card picture`, async ({ page }) => {
        await page.clock.setSystemTime(at(2026, 12, 31));
        await seedStorage(page, { 'itogi-2026': itogiState(n) });
        const hub = new HubPage(page);
        await hub.open();
        await expectProgress(hub.mineItogi, 'Твои итоги 2026:', [line, 'ждут ответа: 31']);
        await expect(hub.picItogi.locator('.doors i')).toHaveCount(32);
        await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(n);
        // the lit windows are the first ones, in reading order
        const on = await hub.picItogi.locator('.doors i').evaluateAll((is) => is.map((i) => i.classList.contains('on')));
        expect(on.slice(0, n).every(Boolean) && !on.slice(n).some(Boolean)).toBe(true);
      });
    }

    test('nothing opened → progress at zero and no lit windows', async ({ page }) => {
      await page.clock.setSystemTime(at(2026, 12, 7));
      const hub = new HubPage(page);
      await hub.open();
      await expectProgress(hub.mineItogi, 'Твои итоги 2026:', ['открыто 0 окон из 31', 'ждут ответа: 7']);
      await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(0);
    });

    test('answers do not light extra windows', async ({ page }) => {
      await page.clock.setSystemTime(at(2026, 12, 7));
      await seedStorage(page, { 'itogi-2026': itogiState(2, 2) });
      const hub = new HubPage(page);
      await hub.open();
      await expectProgress(hub.mineItogi, 'Твои итоги 2026:', ['открыто 2 окна из 31', 'ждут ответа: 5']);
      await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(2);
    });

    test('the English hub lights the same windows', async ({ page }) => {
      await page.clock.setSystemTime(at(2026, 12, 7));
      await seedStorage(page, { 'itogi-2026': itogiState(4, 1) });
      const hub = new HubPage(page);
      await hub.open({ lang: 'en' });
      await expectProgress(hub.mineItogi, 'Your 2026 review:', ['4 of 31 windows opened', '6 waiting for an answer']);
      await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(4);
    });

    // «Итоги» stay open until 10 January since the release of 11 Dec 2026 (15d8711; stand 915fb0e, dfe4269)
    test('until 10 January the picture still shows last December', async ({ page }) => {
      await page.clock.setSystemTime(at(2027, 1, 10, 23, 50));
      await seedStorage(page, { 'itogi-2026': itogiState(5) });
      const hub = new HubPage(page);
      await hub.open();
      await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(5);
    });

    test('from 11 January a new December starts dark, and the card says when it opens', async ({ page }) => {
      await page.clock.setSystemTime(at(2027, 1, 11));
      await seedStorage(page, { 'itogi-2026': itogiState(5) });
      const hub = new HubPage(page);
      await hub.open();
      await expect(hub.mineItogi).toHaveText('Следующие итоги откроются 1 декабря');
      await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(0);
    });

    test('from February a new December starts dark, and the card says when it opens', async ({ page }) => {
      await page.clock.setSystemTime(at(2027, 2, 1));
      await seedStorage(page, { 'itogi-2026': itogiState(5) });
      const hub = new HubPage(page);
      await hub.open();
      await expect(hub.mineItogi).toHaveText('Следующие итоги откроются 1 декабря');
      await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(0);
    });

    test('until 10 January it still counts last December', async ({ page }) => {
      await page.clock.setSystemTime(at(2027, 1, 10));
      await seedStorage(page, { 'itogi-2026': { opened: { 1: 1 }, ans: {} } });
      const hub = new HubPage(page);
      await hub.open();
      await expectProgress(hub.mineItogi, 'Твои итоги 2026:', ['открыто 1 окно из 31', 'ждут ответа: 31']);
    });
  });

  test.describe('opened «Итоги» windows piece together one star', () => {
    /** What every cell of the «Итоги» preview shows, read from computed styles (no calendar content involved). */
    const pieces = (hub: HubPage) =>
      hub.picItogi.evaluate((pic) => {
        const doors = pic.querySelector('.doors') as HTMLElement;
        const varPic = getComputedStyle(doors).getPropertyValue('--pic').trim();
        const cells = [...doors.querySelectorAll('i')].map((c) => {
          const cs = getComputedStyle(c);
          return {
            on: c.classList.contains('on'),
            image: cs.backgroundImage,
            size: cs.backgroundSize,
            position: cs.backgroundPosition,
            left: (c as HTMLElement).offsetLeft,
            top: (c as HTMLElement).offsetTop,
          };
        });
        return { varPic, w: Math.round(pic.clientWidth), h: Math.round(pic.clientHeight), cells };
      });

    /** First layer of a computed background-image: the data-URL picture, decoded. */
    const firstLayer = (image: string) => {
      const m = image.match(/^url\("data:image\/svg\+xml;charset=utf-8,(.*?)"\)/);
      return m ? decodeURIComponent(m[1]) : null;
    };

    const expectLinedUp = (p: Awaited<ReturnType<typeof pieces>>) => {
      const on = p.cells.filter((c) => c.on);
      for (const c of on) {
        // one shared picture, the size of the whole preview, shifted by the cell's own offset
        expect(c.image.startsWith(p.varPic.replace(/^url\(\s*/, 'url('))).toBe(true);
        expect(c.size.startsWith(`${p.w}px ${p.h}px`)).toBe(true);
        expect(c.position.startsWith(`${-c.left}px ${-c.top}px`)).toBe(true);
      }
      for (const c of p.cells.filter((x) => !x.on)) expect(firstLayer(c.image)).toBeNull();
    };

    for (const n of [1, 12, 31]) {
      test(`${n} opened → ${n} pieces of the same picture, each in its own place`, async ({ page }) => {
        await page.clock.setSystemTime(at(2026, 12, 31));
        await seedStorage(page, { 'itogi-2026': itogiState(n) });
        const hub = new HubPage(page);
        await hub.open();
        await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(n);
        const p = await pieces(hub);
        expect(p.varPic).toMatch(/^url\(\s*"data:image\/svg\+xml/);
        expectLinedUp(p);
        // the pieces are all different parts of the picture
        const where = new Set(p.cells.filter((c) => c.on).map((c) => c.position));
        expect(where.size).toBe(n);
      });
    }

    test('the picture is a star drawn to the size of the preview', async ({ page }) => {
      await page.clock.setSystemTime(at(2026, 12, 31));
      await seedStorage(page, { 'itogi-2026': itogiState(3) });
      const hub = new HubPage(page);
      await hub.open();
      const p = await pieces(hub);
      const svg = firstLayer(p.cells[0].image)!;
      expect(svg).not.toBeNull();
      expect(svg).toContain(`width='${p.w}'`);
      expect(svg).toContain(`height='${p.h}'`);
      // a five-pointed star is a polygon of ten points
      const stars = [...svg.matchAll(/<polygon points='([^']+)'/g)].filter((m) => m[1].trim().split(/\s+/).length === 10);
      expect(stars.length).toBeGreaterThan(0);
    });

    test('after a window resize the pieces still line up', async ({ page }) => {
      await page.clock.setSystemTime(at(2026, 12, 31));
      await seedStorage(page, { 'itogi-2026': itogiState(12) });
      const hub = new HubPage(page);
      await hub.open();
      const before = await pieces(hub);
      const vp = page.viewportSize()!;
      // phones get wider (rotated), wide screens narrower, so the card really changes size
      await page.setViewportSize({ width: vp.width < 600 ? vp.height : Math.round(vp.width * 0.6), height: vp.width < 600 ? vp.width : vp.height });
      await expect.poll(async () => (await pieces(hub)).w).not.toBe(before.w);
      await expect.poll(async () => { try { expectLinedUp(await pieces(hub)); return true; } catch { return false; } }).toBe(true);
      await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(12);
    });

    test('nothing opened → no pieces of the star', async ({ page }) => {
      await page.clock.setSystemTime(at(2026, 12, 7));
      const hub = new HubPage(page);
      await hub.open();
      const p = await pieces(hub);
      expect(p.cells.every((c) => !c.on && firstLayer(c.image) === null)).toBe(true);
    });

    test('the English hub shows the same pieces', async ({ page }) => {
      await page.clock.setSystemTime(at(2026, 12, 31));
      await seedStorage(page, { 'itogi-2026': itogiState(4) });
      const hub = new HubPage(page);
      await hub.open({ lang: 'en' });
      await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(4);
      expectLinedUp(await pieces(hub));
    });
  });
});

/**
 * How the progress lines wrap (Dasha, 8 Dec 2026): no short word left at the end of a line («с ⏎ ответами»,
 * «из ⏎ 31»), no number cut off from its word, on phones and on a computer. Russian also forbids short
 * words at a line end; English only keeps numbers with their words.
 */
test.describe('Hub · progress lines wrap cleanly @ui', () => {
  const WIDTHS = [320, 360, 375, 390, 412, 430, 768, 1024, 1280, 1440, 1680, 1920];
  const seedAll = async (page: import('@playwright/test').Page) => {
    const o: Record<number, number> = {}, a: Record<number, Record<number, string>> = {};
    for (let d = 1; d <= 7; d++) { o[d] = 1; if (d <= 2) a[d] = { 0: 'ответ' }; }
    await seedStorage(page, { 'itogi-2026': { opened: o, ans: a }, 'god-2027': godState(12, 3), 'slovo-2027-fav': [1, 2, 3] });
  };
  for (const lang of ['ru', 'en'] as const) {
    test(`no word hangs at a line end, progress lines and all texts, ${lang.toUpperCase()}, 320–1920 px (Б-18, Б-20, Б-22)`, async ({ page }) => {
      await seedAll(page);
      await page.clock.install({ time: at(2026, 12, 8) });
      const hub = new HubPage(page);
      await hub.open({ lang });
      const found: string[] = [];
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(100);
        const texts = ['.lead', 'section.live', 'section.soon', 'section.about', 'footer'].map((sel) => [sel, page.locator(sel).first()] as const);
        for (const [name, l] of [['Итоги', hub.mineItogi], ['Год с собой', hub.mineGod], ['Слово дня', hub.mineSlovo], ...texts] as const) {
          if (!(await l.count()) || !(await l.isVisible())) continue;
          if (!(await l.textContent())?.trim()) continue;
          for (const h of await hangingWords(l, { shortWords: lang === 'ru' })) found.push(`${w}px ${name}: ${h}`);
        }
      }
      expect(withoutKnownHanging('hub', found)).toEqual([]);
    });
  }

  // Б-58 (13 Dec 2026): «А февраль ⏎ — переходный» in «Скоро» (412, 768 px), «а Okoshki ⏎ —» in «О проекте» and the
  // footer (320, 360 px). A markup check, the same on every machine: each spaced dash is glued to the word before it.
  test('RU: a dash never starts a line, it is glued to the word before it (Б-58)', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open({ lang: 'ru' });
    let n = 0;
    for (const sel of ['.lead', 'section.live', 'section.soon', 'section.about', 'footer']) {
      const l = page.locator(sel).first();
      if (await l.count()) n += await unGluedDashes(l);
    }
    await expectKnownBug('Б-58', () => expect(n, 'spaced dashes after a breakable space').toBe(0));
  });

  // Б-22, in production since 75e1982: the counts keep their number with the word, on any machine (markup check)
  test('the window counts of «Coming soon» keep the number with its word, RU / EN (Б-22)', async ({ page }) => {
    const hub = new HubPage(page);
    for (const lang of ['ru', 'en'] as const) {
      await hub.open({ lang });
      const kept = await hub.soonCountsKeepTogether();
      expect(kept.length, `${lang}: counts in «Coming soon»`).toBe(4);
      expect(kept, lang).not.toContain(false);
    }
  });
});
