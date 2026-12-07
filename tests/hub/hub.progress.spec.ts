import { test, expect } from '../../src/fixtures/test';
import { HubPage } from '../../src/pages/HubPage';
import { at, plural } from '../../src/utils/dates';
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
});
