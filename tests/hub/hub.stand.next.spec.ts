import { test, expect, expectKnownBug } from '../../src/fixtures/test';
import type { Page } from '@playwright/test';
import { ROUTES } from '../../src/data/routes';
import { HubPage } from '../../src/pages/HubPage';
import { seedStorage } from '../../src/utils/storage';

/**
 * The stands' hub /test/ since 929c585 is built from god/hub-next: the next main page, stand only (the real hub and its
 * next release keep god/hub and god/hub-pending). Dasha's decisions of 12 Dec 2026, 23:00–23:14:
 *  - two rows: the month's calendars as big cards (#rowM: «Декабрь и январь» in December, then «Новые в январе»,
 *    «Новые в феврале»…), the year's as three smaller ones (#rowY «Весь 2027 год»);
 *  - December: «Итоги года» + «Одна привычка»; 1–10 January: «Одна привычка» + «Итоги года»; from 11 January «Одна
 *    привычка» + «Что-то новое» (#cNew, not a link, «Старт 15 января» — the date waits for Dasha); «Итоги» hidden after
 *    10 January; from 1 February the January calendars join the row of the year after the three yearly ones;
 *  - «Скоро»: the next four of the publication plan that are not on the page;
 *  - card titles are h3 under the row headings; a strip of dates at the bottom (key hub-stand-day).
 * Texts waiting for Dasha's «да» («Самосострадание», «Расхламление», the new «Скоро» line) are read as the stand shows them.
 */
const DAY_KEY = 'hub-stand-day';

async function openOnDay(page: Page, iso: string, o: { lang?: 'ru' | 'en'; seed?: Record<string, unknown> } = {}) {
  await seedStorage(page, { [DAY_KEY]: iso, ...(o.seed ?? {}) }, { stand: true });
  const hub = new HubPage(page, ROUTES.standHub);
  await hub.open({ lang: o.lang });
  return hub;
}
const idsIn = (page: Page, sel: string) => page.locator(`${sel} .cal:not([hidden])`).evaluateAll((cs) => cs.map((c) => c.id));
const soonHeads = (page: Page) => page.locator('#next .idea:not([hidden]) h3').evaluateAll((hs) => hs.map((h) => (h.textContent ?? '').replace(/\s+/g, ' ').trim()));

const DAYS = [
  { iso: '2026-12-13T12:00', name: '13 December', head: ['Декабрь и январь', 'December and January'], month: ['cItogi', 'aHab'], year: ['aGod', 'aSlovo', 'aSub'],
    soon: [['Что-то новое', 'Креативность', 'ИИ в повседневной жизни', 'Самосострадание'], ['Something New', 'Creativity', 'AI in Everyday Life', 'Self-Compassion']] },
  { iso: '2027-01-01T12:00', name: '1 January', head: ['Новые в январе', 'New in January'], month: ['aHab', 'cItogi'], year: ['aGod', 'aSlovo', 'aSub'],
    soon: [['Что-то новое', 'Креативность', 'ИИ в повседневной жизни', 'Самосострадание'], ['Something New', 'Creativity', 'AI in Everyday Life', 'Self-Compassion']] },
  { iso: '2027-01-10T23:00', name: '10 January, late evening', head: ['Новые в январе', 'New in January'], month: ['aHab', 'cItogi'], year: ['aGod', 'aSlovo', 'aSub'],
    soon: [['Что-то новое', 'Креативность', 'ИИ в повседневной жизни', 'Самосострадание'], ['Something New', 'Creativity', 'AI in Everyday Life', 'Self-Compassion']] },
  { iso: '2027-01-11T12:00', name: '11 January', head: ['Новые в январе', 'New in January'], month: ['aHab', 'cNew'], year: ['aGod', 'aSlovo', 'aSub'],
    soon: [['Креативность', 'ИИ в повседневной жизни', 'Самосострадание', 'Расхламление'], ['Creativity', 'AI in Everyday Life', 'Self-Compassion', 'Decluttering']] },
  { iso: '2027-02-01T12:00', name: '1 February', head: null, month: [], year: ['aGod', 'aSlovo', 'aSub', 'aHab', 'cNew'],
    soon: [['Креативность', 'ИИ в повседневной жизни', 'Самосострадание', 'Расхламление'], ['Creativity', 'AI in Everyday Life', 'Self-Compassion', 'Decluttering']] },
] as const;

test.describe('Stands hub /test/ · the next main page (god/hub-next, 929c585) @e2e', () => {
  for (const d of DAYS)
    for (const [i, lang] of (['ru', 'en'] as const).entries())
      test(`${d.name}, ${lang.toUpperCase()}: the rows, their cards and «Скоро»`, async ({ page }) => {
        await openOnDay(page, d.iso, { lang });
        if (d.head) {
          await expect(page.locator('#rowM')).toBeVisible();
          await expect(page.locator('#rowMH')).toHaveText(d.head[i]);
        } else await expect(page.locator('#rowM'), 'nothing new this month: the row is hidden').toBeHidden();
        await expect(page.locator('#rowYH')).toHaveText(lang === 'ru' ? 'Весь 2027 год' : 'All of 2027');
        expect(await idsIn(page, '#liveM'), 'the row of the month').toEqual([...d.month]);
        expect(await idsIn(page, '#liveY'), 'the row of the year').toEqual([...d.year]);
        if (!(d.month as readonly string[]).includes('cItogi') && !(d.year as readonly string[]).includes('cItogi')) await expect(page.locator('#cItogi'), '«Итоги» hidden').toBeHidden();
        expect(await soonHeads(page), '«Скоро»: the next four of the plan').toEqual([...d.soon[i]]);
        await expect(page.locator('#next .idea.wide'), 'four cards: none spans the row').toHaveCount(0);
      });

  test('every card title is an h3 under the row headings (h2)', async ({ page }) => {
    await openOnDay(page, '2027-01-11T12:00');
    await expect(page.locator('.row > h2')).toHaveText(['Новые в январе', 'Весь 2027 год']);
    const cards = page.locator('.live .cal:not([hidden])');
    await expect(cards).toHaveCount(5);
    for (const c of await cards.all()) {
      await expect(c.locator('h3')).toHaveCount(1);
      await expect(c.locator('h2')).toHaveCount(0);
    }
  });

  test('on a computer the month row has two big cards and the year row three; below 860 px one a row', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openOnDay(page, '2027-01-11T12:00');
    const cols = (sel: string) => page.locator(`${sel} .cal:not([hidden])`).evaluateAll((cs) => new Set(cs.map((c) => Math.round(c.getBoundingClientRect().left))).size);
    expect(await cols('#liveM')).toBe(2);
    expect(await cols('#liveY')).toBe(3);
    await page.setViewportSize({ width: 860, height: 900 });
    expect(await cols('#liveM')).toBe(1);
    expect(await cols('#liveY')).toBe(1);
  });
});

test.describe('Stands hub /test/ · «Что-то новое» from 11 January @e2e', () => {
  for (const [iso, ru, en] of [
    ['2027-01-11T12:00', /^До\sстарта\s4\sдня$/, /^4\sdays\sto\sgo$/],
    ['2027-01-14T12:00', /^Старт\sзавтра$/, /^Starts\stomorrow$/],
  ] as const)
    test(`${iso.slice(0, 10)}: «Старт 15 января», the hint «${ru.source.replace(/\\s/g, ' ').replace(/[\\^$]/g, '')}»; not a link`, async ({ page }) => {
      await openOnDay(page, iso);
      const card = page.locator('#cNew');
      await expect(card).toBeVisible();
      expect(await card.evaluate((c) => c.tagName), 'not a link: the calendar is not out yet').toBe('DIV');
      await expect(card.locator('a[href]')).toHaveCount(0);
      await expect(page.locator('#sNew')).toHaveText('Старт 15 января');
      await expect(page.locator('#mNew')).toHaveText(ru);
      await expect(card.locator('h3')).toHaveText('Что-то новое');
      await expect(card.locator('#pNew')).toHaveAttribute('role', 'img');
      await page.locator('#lang button[data-l="en"]').click();
      await expect(page.locator('#sNew')).toHaveText('Starts January 15');
      await expect(page.locator('#mNew')).toHaveText(en);
      await expect(card.locator('h3')).toHaveText('Something New');
      await expect(card.locator('#pNew')).toHaveAttribute('aria-label', 'A winter town with 25 closed windows');
    });
});

test.describe('Stands hub /test/ · the «Одна привычка» card counts steps @e2e', () => {
  const habitState = (marks: ('d' | 'm' | 'x')[]) => ({
    privychka: { v: 1, later: [], past: [], draft: { name: '', mini: '', design: null, cols: {} }, h: { id: 'h1', name: 'читать', mini: '', design: 'crystal', color: 'aqua', w: [...marks.map((m, i) => ({ d: `2027-01-${String(i + 1).padStart(2, '0')}`, m })), ...(marks.filter((m) => m !== 'x').length < 25 ? [{ d: `2027-01-${String(marks.length + 1).padStart(2, '0')}`, m: null }] : [])] } },
  });

  test('«25 шагов»; a habit under way: «Твоя привычка: шаг N из 25», «не вышло» days repeat a step', async ({ page }) => {
    await openOnDay(page, '2027-01-08T12:00', { seed: habitState(['d', 'x', 'm', 'x', 'd', 'd', 'x']) });
    await expect(page.locator('#aHab [data-t=n25s]')).toHaveText('25 шагов');
    await expect(page.locator('#mHab .mh')).toHaveText('Твоя привычка:');
    await expect(page.locator('#mHab ul.ml > li')).toHaveText(['шаг 5 из 25']);
    await page.locator('#lang button[data-l="en"]').click();
    await expect(page.locator('#aHab [data-t=n25s]')).toHaveText('25 steps');
    await expect(page.locator('#mHab ul.ml > li')).toHaveText(['step 5 of 25']);
  });

  test('a finished habit: «все 25 шагов позади»', async ({ page }) => {
    await openOnDay(page, '2027-01-30T12:00', { seed: habitState([...Array(24).fill('d'), 'x', 'm'] as ('d' | 'm' | 'x')[]) });
    await expect(page.locator('#mHab ul.ml > li')).toHaveText(['все 25 шагов позади']);
  });
});

test.describe('Stands hub /test/ · the strip of dates @e2e', () => {
  test('«Главная на дату»: 13 December, 1 January, 11 January, 1 February and «Сейчас»; a button moves the page to its day', async ({ page }) => {
    // opened without a seeded day: a seeding script would put the key back after «Сейчас» removes it
    const hub = new HubPage(page, ROUTES.standHub);
    await hub.open({});
    const days = page.locator('#tStand [data-day]');
    await expect(days).toHaveText(['13 декабря', '1 января', '11 января', '1 февраля', 'Сейчас']);
    await days.filter({ hasText: '11 января' }).click();
    await page.waitForLoadState('load');
    expect(await page.evaluate(() => localStorage.getItem('hub-stand-day'))).toMatch(/^2027-01-11T12:00/);
    await expect(page.locator('#cNew')).toBeVisible();
    await expect(page.locator('#cItogi')).toBeHidden();
    await page.locator('#lang button[data-l="en"]').click();
    await expect(days).toHaveText(['December 13', 'January 1', 'January 11', 'February 1', 'Now']);
    await days.filter({ hasText: 'Now' }).click();
    await page.waitForLoadState('load');
    expect(await page.evaluate(() => localStorage.getItem('hub-stand-day')), '«Сейчас»: the stand’s own clock again').toBeNull();
  });
});

/**
 * Б-59 (13 Dec 2026, stand 929c585): the stands' hub has the footer's closing tag but not its opening one, so the
 * project, author and contacts sections are no longer in a <footer>: the footer layout and the short-word glue
 * (`footer p, footer li…`) miss them. A markup check, the same on every machine; the line wrapping it causes is
 * checked in hub.stand.spec.ts.
 */
test.describe('Stands hub /test/ · the footer (Б-59) @ui', () => {
  test('the project, author and contacts sections sit in a <footer>, as on the real hub', async ({ page }) => {
    await openOnDay(page, '2027-01-01T12:00');
    const inFooter = await page.evaluate(() => ['section.project', 'section.about', 'section.contacts'].map((s) => !!document.querySelector(s)?.closest('footer')));
    await expectKnownBug('Б-59', () => expect(inFooter, 'project, about, contacts inside <footer>').toEqual([true, true, true]));
  });
});
