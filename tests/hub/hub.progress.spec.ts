import { test, expect, expectKnownBug } from '../../src/fixtures/test';
import { HubPage } from '../../src/pages/HubPage';
import { at, plural } from '../../src/utils/dates';
import { withoutKnownHanging } from '../../src/data/known-issues';
import { hangingWords } from '../../src/utils/layout';
import { seedStorage } from '../../src/utils/storage';

/**
 * The hub reads each calendar's progress from the browser (same origin) and shows a personal line
 * under the card. Progress is seeded straight into localStorage, so no calendar content is touched.
 */
/** «Итоги» progress: windows 1..opened opened, the first `answered` of them with an answer. */
const itogiState = (opened: number, answered = 0) => {
  const o: Record<number, number> = {}, a: Record<number, Record<number, string>> = {};
  for (let d = 1; d <= opened; d++) { o[d] = 1; if (d <= answered) a[d] = { 0: 'ответ' }; }
  return { opened: o, ans: a };
};

const godState = (opened: number, answered: number) => {
  const o: Record<string, number> = {}, a: Record<string, Record<string, string>> = {};
  for (let i = 0; i < opened; i++) {
    const k = `2027-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`;
    o[k] = 1;
    if (i < answered) a[k] = { 0: 'ответ' };
  }
  return { opened: o, ans: a, t: {}, start: '2027-01-01', letters: {}, lt: {} };
};

test.describe('Hub · personal progress lines @e2e', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: at(2027, 3, 1) });
  });

  test('no line when nothing has been opened yet', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    for (const m of [hub.mineItogi, hub.mineGod, hub.mineSlovo]) {
      await expect(m).toBeEmpty();
      await expect(m).toBeHidden();
    }
  });

  for (const [opened, answered] of [[1, 1], [2, 0], [5, 3], [11, 11], [21, 20], [22, 2], [100, 90], [111, 5]] as const) {
    test(`«Год с собой»: ${opened} opened, ${answered} answered · RU plural`, async ({ page }) => {
      await seedStorage(page, { 'god-2027': godState(opened, answered) });
      const hub = new HubPage(page);
      await hub.open({ lang: 'ru' });
      await expect(hub.mineGod).toHaveText(`Твой 2027: открыто ${opened} ${plural(opened, 'окно', 'окна', 'окон')}, с ответами ${answered}.`);
    });
  }

  for (const [opened, answered] of [[1, 0], [2, 2], [30, 1]] as const) {
    test(`«Год с собой»: ${opened} opened · EN wording`, async ({ page }) => {
      await seedStorage(page, { 'god-2027': godState(opened, answered) });
      const hub = new HubPage(page);
      await hub.open({ lang: 'en' });
      await expect(hub.mineGod).toHaveText(`Your 2027: ${opened} ${opened === 1 ? 'window' : 'windows'} opened, ${answered} with answers.`);
    });
  }

  test('blank answers are not counted as answered', async ({ page }) => {
    await seedStorage(page, { 'god-2027': { opened: { '2027-01-01': 1, '2027-01-02': 1 }, ans: { '2027-01-01': { 0: '   ' }, '2027-01-02': { 0: '', 1: 'да' } } } });
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.mineGod).toHaveText('Твой 2027: открыто 2 окна, с ответами 1.');
  });

  test('from 2028 «Год с собой» counts the new year only, and lights only its windows', async ({ page }) => {
    await page.clock.setSystemTime(at(2028, 3, 1));
    const y28 = godState(2, 1);
    const shift = (s: ReturnType<typeof godState>) => JSON.parse(JSON.stringify(s).replaceAll('2027-', '2028-'));
    await seedStorage(page, { 'god-2027': godState(40, 30), 'god-2028': shift(y28), 'slovo-2027-fav': [1, 2] });
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.mineGod).toHaveText('Твой 2028: открыто 2 окна, с ответами 1.');
    await expect(hub.picGod.locator('.doors i.on')).toHaveCount(2);
    await expect(hub.mineSlovo).toHaveText('В избранном 2 листка.');
  });

  test('in 2027 a stray 2028 year is not counted', async ({ page }) => {
    const shift = (s: ReturnType<typeof godState>) => JSON.parse(JSON.stringify(s).replaceAll('2027-', '2028-'));
    await seedStorage(page, { 'god-2027': godState(3, 0), 'god-2028': shift(godState(9, 9)) });
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.mineGod).toHaveText('Твой 2027: открыто 3 окна, с ответами 0.');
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

  test('corrupted stored data does not break the page', async ({ page }) => {
    await seedStorage(page, { 'god-2027': '{not json', 'slovo-2027-fav': 'oops' });
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.mineGod).toBeEmpty();
    await expect(hub.mineSlovo).toBeEmpty();
    await expect(hub.cards).toHaveCount(3);
  });

  test.describe('in December the «Итоги» line counts this year', () => {
    test('shows opened and answered windows out of 31', async ({ page }) => {
      await page.clock.setSystemTime(at(2026, 12, 12));
      await seedStorage(page, { 'itogi-2026': { opened: { 1: 1, 2: 1, 3: 1 }, ans: { 1: { 0: 'x' }, 2: { 0: 'y' } } } });
      const hub = new HubPage(page);
      await hub.open();
      await expect(hub.mineItogi).toHaveText('Твои итоги 2026: открыто 3 окна из 31, с ответами 2.');
      await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(3);
    });
    for (const [n, line] of [
      [1, 'Твои итоги 2026: открыто 1 окно из 31, с ответами 0.'],
      [4, 'Твои итоги 2026: открыто 4 окна из 31, с ответами 0.'],
      [12, 'Твои итоги 2026: открыто 12 окон из 31, с ответами 0.'],
      [31, 'Твои итоги 2026: открыто 31 окно из 31, с ответами 0.'],
    ] as const) {
      test(`${n} opened → ${n} lit windows in the card picture`, async ({ page }) => {
        await page.clock.setSystemTime(at(2026, 12, 31));
        await seedStorage(page, { 'itogi-2026': itogiState(n) });
        const hub = new HubPage(page);
        await hub.open();
        await expect(hub.mineItogi).toHaveText(line);
        await expect(hub.picItogi.locator('.doors i')).toHaveCount(32);
        await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(n);
        // the lit windows are the first ones, in reading order
        const on = await hub.picItogi.locator('.doors i').evaluateAll((is) => is.map((i) => i.classList.contains('on')));
        expect(on.slice(0, n).every(Boolean) && !on.slice(n).some(Boolean)).toBe(true);
      });
    }

    test('nothing opened → no line and no lit windows', async ({ page }) => {
      await page.clock.setSystemTime(at(2026, 12, 7));
      const hub = new HubPage(page);
      await hub.open();
      await expect(hub.mineItogi).toBeEmpty();
      await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(0);
    });

    test('answers do not light extra windows', async ({ page }) => {
      await page.clock.setSystemTime(at(2026, 12, 7));
      await seedStorage(page, { 'itogi-2026': itogiState(2, 2) });
      const hub = new HubPage(page);
      await hub.open();
      await expect(hub.mineItogi).toHaveText('Твои итоги 2026: открыто 2 окна из 31, с ответами 2.');
      await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(2);
    });

    test('the English hub lights the same windows', async ({ page }) => {
      await page.clock.setSystemTime(at(2026, 12, 7));
      await seedStorage(page, { 'itogi-2026': itogiState(4, 1) });
      const hub = new HubPage(page);
      await hub.open({ lang: 'en' });
      await expect(hub.mineItogi).toHaveText('Your 2026 review: 4 of 31 windows opened, 1 with answers.');
      await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(4);
    });

    test('in January the picture still shows last December', async ({ page }) => {
      await page.clock.setSystemTime(at(2027, 1, 20));
      await seedStorage(page, { 'itogi-2026': itogiState(5) });
      const hub = new HubPage(page);
      await hub.open();
      await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(5);
    });

    test('from February a new December starts dark', async ({ page }) => {
      await page.clock.setSystemTime(at(2027, 2, 1));
      await seedStorage(page, { 'itogi-2026': itogiState(5) });
      const hub = new HubPage(page);
      await hub.open();
      await expect(hub.mineItogi).toBeEmpty();
      await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(0);
    });

    test('in January it still counts last December', async ({ page }) => {
      await page.clock.setSystemTime(at(2027, 1, 12));
      await seedStorage(page, { 'itogi-2026': { opened: { 1: 1 }, ans: {} } });
      const hub = new HubPage(page);
      await hub.open();
      await expect(hub.mineItogi).toHaveText('Твои итоги 2026: открыто 1 окно из 31, с ответами 0.');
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
    test(`no word hangs at a line end, progress lines and all texts, ${lang.toUpperCase()}, 320–1920 px (fixed 8 Dec 2026, Б-18/Б-20)`, async ({ page }) => {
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

  // Б-22 (8 Dec 2026): «From January 2 · 52 ⏎ windows» on a wide screen (CI: 1280 and 1440 px; here from ~1460 px).
  test('known issue: the window counts of «Coming soon» keep the number with its word, RU / EN (Б-22)', async ({ page }) => {
    const hub = new HubPage(page);
    for (const lang of ['ru', 'en'] as const) {
      await hub.open({ lang });
      const kept = await hub.soonCountsKeepTogether();
      expect(kept.length, `${lang}: counts in «Coming soon»`).toBe(4);
      // Б-22: the counts keep a plain space after the number (8 Dec 2026)
      await expectKnownBug('Б-22', () => expect(kept, lang).not.toContain(false));
    }
  });
});
