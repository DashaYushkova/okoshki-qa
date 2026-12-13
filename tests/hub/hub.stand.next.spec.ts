import { test, expect } from '../../src/fixtures/test';
import type { Page } from '@playwright/test';
import { ROUTES } from '../../src/data/routes';
import { HubPage } from '../../src/pages/HubPage';
import { seedStorage } from '../../src/utils/storage';
import { TARGETS, isNext, type Target } from './targets';

/**
 * The stands' hub /test/ is built from god/hub-next: the next main page, stand only (the real hub and its next release
 * keep god/hub and god/hub-pending). Sections by date since c2d46ec (Dasha, 13 Dec 2026, 19:35–19:37: «таких пустот на
 * компьютере не должно быть 100%»), releases on the 1st and the 15th with the next one previewed since fb8f43c, the next
 * calendar joining the new ones when that makes an even number since 05a560a (Dasha, 21:42–21:44):
 *  - #rowNow «Идёт сейчас» (December) / «Последние дни» (1–10 January, «Итоги» highlighted: class hot);
 *  - #rowNew «Новые в <месяце>»; #rowNext «С 1 января» in December, then «Следующий календарь»; #rowAll «Все календари»;
 *  - rows inside a section: 1 = one wide card, 2 = 2, 3 = 3, 4 = 2+2, 5 = 2+3, 6 = 3+3; above 860 px no row has an empty place;
 *  - calendars of the plan without a page (cNew, cCr, cAi, cSs…) are cards that are not links;
 *  - «Скоро»: the next four of the plan that are not on the page.
 * Texts still waiting for Dasha's «да» are read as the stand shows them (05a560a, d449692).
 *
 * Production too, from the release of this main page (Dasha, 13 Dec 2026, 23:04: production unfrozen; the site build
 * tells whether it is out, src/utils/release.ts): the same checks on okoshki.space, its day set by the browser clock
 * (the stands' hub takes it from the stand panel's key). Before that release the production tests are skipped.
 */
const DAY_KEY = 'hub-stand-day';

const STAND = TARGETS.find((t) => t.env === 'stand')!;
/** Open the main page of `t` on `iso` (local time in Tbilisi): the stand by its day key, production by the clock. */
async function openOnDay(page: Page, iso: string, o: { lang?: 'ru' | 'en'; seed?: Record<string, unknown>; t?: Target } = {}) {
  const t = o.t ?? STAND;
  if (t.env === 'stand') await seedStorage(page, { [DAY_KEY]: iso, ...(o.seed ?? {}) }, { stand: true });
  else {
    await seedStorage(page, o.seed ?? {});
    await page.clock.install({ time: new Date(`${iso}:00+04:00`) });
  }
  const hub = new HubPage(page, t.route);
  await hub.open({ lang: o.lang });
  return hub;
}
/** Production runs these checks only once the next main page is out there. */
const onlyReleased = (t: Target) => test.beforeEach(async () => {
  test.skip(!(await isNext(t)), 'production still shows the old main page (hub.cards, hub.smoke…): this one comes with its release');
});
const soonHeads = (page: Page) => page.locator('#next .idea:not([hidden]) h3').evaluateAll((hs) => hs.map((h) => (h.textContent ?? '').replace(/\s+/g, ' ').trim()));
/** Every visible section: its id, heading and the visible cards of each of its rows, as `id[chip]`. */
const layout = (page: Page) => page.evaluate(() => {
  const vis = (e: Element | null) => !!e && !(e as HTMLElement).hidden && (e as HTMLElement).offsetParent !== null;
  return [...document.querySelectorAll('#rows section.row')].filter(vis).map((s) => ({
    id: s.id,
    head: (s.querySelector('h2')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
    rows: [...s.querySelectorAll('.live')].map((l) => [...l.querySelectorAll('.cal')].filter(vis).map((c) => `${c.id}[${(c.querySelector('.chip')?.textContent ?? '').replace(/\s+/g, ' ').trim()}]`)).filter((r) => r.length),
  }));
});

type Day = { iso: string; name: string; sections: { id: string; head: [string, string]; rows: [string[], string[]] }[]; soon: [string[], string[]]; hot: boolean };
const R = (ids: string[], ru: string[], en: string[]): [string[], string[]] => [ids.map((id, i) => `${id}[${ru[i]}]`), ids.map((id, i) => `${id}[${en[i]}]`)];
const Y = ['Весь 2027-й год', 'All of 2027'] as const, ANY = ['Старт в любой день', 'Start any day'] as const;
const DAYS: Day[] = [
  { iso: '2026-12-13T12:00', name: '13 December', hot: false,
    sections: [
      { id: 'rowNow', head: ['Идёт сейчас', 'Running now'], rows: R(['cItogi'], ['До 10 января'], ['Until January 10']) },
      { id: 'rowNext', head: ['С 1 января', 'Starting January 1'], rows: R(['aGod', 'aSlovo', 'aSub', 'aHab'], ['Доступен с 1 января', 'Доступен с 1 января', 'Первый рейс 2 января', 'Доступен с 1 января'], ['Available starting January 1', 'Available starting January 1', 'First flight: January 2', 'Available starting January 1']) },
    ],
    soon: [['Что-то новое', 'Креативность', 'ИИ в повседневной жизни', 'Самосострадание'], ['Something New', 'Creativity', 'AI in Everyday Life', 'Self-Compassion']] },
  { iso: '2027-01-01T12:00', name: '1 January', hot: true,
    sections: [
      { id: 'rowNow', head: ['Последние дни', 'Final days'], rows: R(['cItogi'], ['До 10 января'], ['Until January 10']) },
      { id: 'rowNew', head: ['Новые в январе', 'New in January'], rows: R(['aHab', 'aGod', 'aSlovo', 'aSub'], [ANY[0], Y[0], Y[0], 'Первый рейс 2 января'], [ANY[1], Y[1], Y[1], 'First flight: January 2']) },
      { id: 'rowNext', head: ['Следующий календарь', 'Up next'], rows: R(['cNew'], ['Доступен с середины января'], ['Available in mid-January']) },
    ],
    soon: [['Креативность', 'ИИ в повседневной жизни', 'Самосострадание', 'Расхламление'], ['Creativity', 'AI in Everyday Life', 'Self-Compassion', 'Decluttering']] },
  { iso: '2027-01-10T23:00', name: '10 January, late evening', hot: true,
    sections: [
      { id: 'rowNow', head: ['Последние дни', 'Final days'], rows: R(['cItogi'], ['До 10 января'], ['Until January 10']) },
      { id: 'rowNew', head: ['Новые в январе', 'New in January'], rows: R(['aHab', 'aGod', 'aSlovo', 'aSub'], [ANY[0], Y[0], Y[0], Y[0]], [ANY[1], Y[1], Y[1], Y[1]]) },
      { id: 'rowNext', head: ['Следующий календарь', 'Up next'], rows: R(['cNew'], ['Доступен с середины января'], ['Available in mid-January']) },
    ],
    soon: [['Креативность', 'ИИ в повседневной жизни', 'Самосострадание', 'Расхламление'], ['Creativity', 'AI in Everyday Life', 'Self-Compassion', 'Decluttering']] },
  { iso: '2027-01-11T12:00', name: '11 January', hot: false,
    sections: [
      { id: 'rowNew', head: ['Новые в январе', 'New in January'], rows: R(['aHab', 'aGod', 'aSlovo', 'aSub'], [ANY[0], Y[0], Y[0], Y[0]], [ANY[1], Y[1], Y[1], Y[1]]) },
      { id: 'rowNext', head: ['Следующий календарь', 'Up next'], rows: R(['cNew'], ['Доступен с середины января'], ['Available in mid-January']) },
    ],
    soon: [['Креативность', 'ИИ в повседневной жизни', 'Самосострадание', 'Расхламление'], ['Creativity', 'AI in Everyday Life', 'Self-Compassion', 'Decluttering']] },
  { iso: '2027-01-15T12:00', name: '15 January (six new, no «Следующий»)', hot: false,
    sections: [
      { id: 'rowNew', head: ['Новые в январе', 'New in January'], rows: R(['aHab', 'cNew', 'aGod', 'aSlovo', 'aSub', 'cCr'], [ANY[0], ANY[0], Y[0], Y[0], Y[0], 'Доступен с 1 февраля'], [ANY[1], ANY[1], Y[1], Y[1], Y[1], 'Available starting February 1']) },
    ],
    soon: [['ИИ в повседневной жизни', 'Самосострадание', 'Расхламление', 'Чтение'], ['AI in Everyday Life', 'Self-Compassion', 'Decluttering', 'Reading']] },
  { iso: '2027-02-01T12:00', name: '1 February', hot: false,
    sections: [
      { id: 'rowNew', head: ['Новые в феврале', 'New in February'], rows: R(['cCr', 'cAi'], [ANY[0], 'Доступен с 15 февраля'], [ANY[1], 'Available starting February 15']) },
      { id: 'rowAll', head: ['Все календари', 'All calendars'], rows: R(['aGod', 'aSlovo', 'aSub', 'cNew', 'aHab'], [Y[0], Y[0], Y[0], ANY[0], ANY[0]], [Y[1], Y[1], Y[1], ANY[1], ANY[1]]) },
    ],
    soon: [['Самосострадание', 'Расхламление', 'Чтение', 'Сон'], ['Self-Compassion', 'Decluttering', 'Reading', 'Sleep']] },
  { iso: '2027-02-15T12:00', name: '15 February', hot: false,
    sections: [
      { id: 'rowNew', head: ['Новые в феврале', 'New in February'], rows: R(['cCr', 'cAi'], [ANY[0], ANY[0]], [ANY[1], ANY[1]]) },
      { id: 'rowNext', head: ['Следующий календарь', 'Up next'], rows: R(['cSs'], ['Доступен с начала марта'], ['Available in early March']) },
      { id: 'rowAll', head: ['Все календари', 'All calendars'], rows: R(['aGod', 'aSlovo', 'aSub', 'cNew', 'aHab'], [Y[0], Y[0], Y[0], ANY[0], ANY[0]], [Y[1], Y[1], Y[1], ANY[1], ANY[1]]) },
    ],
    soon: [['Расхламление', 'Чтение', 'Сон', 'Границы и «нет»'], ['Decluttering', 'Reading', 'Sleep', 'Boundaries and saying no']] },
];
/** How the cards of a section fall into rows: 1, 2, 3, 2+2, 2+3, 3+3, 2+2+3… (c2d46ec). */
const split = (n: number) => (n <= 3 ? [n] : n === 4 ? [2, 2] : n === 5 ? [2, 3] : n === 6 ? [3, 3] : [2, 2, 3]);

for (const t of TARGETS)
test.describe(`${t.title} · sections by date (god/hub-next; c2d46ec, fb8f43c, 05a560a) @e2e`, () => {
  onlyReleased(t);
  for (const d of DAYS)
    for (const [i, lang] of (['ru', 'en'] as const).entries())
      test(`${d.name}, ${lang.toUpperCase()}: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»`, async ({ page }) => {
        await openOnDay(page, d.iso, { lang, t });
        const got = await layout(page);
        expect(got.map((s) => [s.id, s.head]), 'the sections and their headings').toEqual(d.sections.map((s) => [s.id, s.head[i]]));
        for (const [k, s] of d.sections.entries()) {
          expect(got[k].rows.flat(), `${s.id}: the cards in order, with their chips`).toEqual(s.rows[i]);
          expect(got[k].rows.map((r) => r.length), `${s.id}: cards a row`).toEqual(split(s.rows[i].length));
        }
        if (!d.sections.some((s) => s.rows[0].some((c) => c.startsWith('cItogi[')))) await expect(page.locator('#cItogi'), '«Итоги» hidden').toBeHidden();
        else {
          await expect(page.locator('#cItogi'), d.hot ? '«Итоги» highlighted in their last days' : 'not highlighted').toHaveClass(d.hot ? /\bhot\b/ : /^(?!.*\bhot\b)/);
          await expect(page.locator('#sItogi')).toHaveClass(d.hot ? /\bhot\b/ : /^(?!.*\bhot\b)/);
        }
        expect(await soonHeads(page), '«Скоро»: the next four of the plan, none of them on the page').toEqual(d.soon[i]);
      });

  test('calendars of the plan without a page are not links: «Скоро откроется» before their day, «Открыть календарь →» from it', async ({ page }) => {
    await openOnDay(page, '2027-01-15T12:00', { t });
    for (const id of ['cNew', 'cCr']) {
      const card = page.locator(`#${id}`);
      expect(await card.evaluate((c) => c.tagName), `${id}: not a link`).not.toBe('A');
      await expect(card.locator('a[href]')).toHaveCount(0);
    }
    await expect(page.locator('#cCr .go')).toHaveText('Скоро откроется');
    await expect(page.locator('#cNew .go')).toHaveText(/^Открыть календарь\s*→$/);
    for (const id of ['aHab', 'aGod', 'aSlovo', 'aSub']) expect(await page.locator(`#${id}`).evaluate((c) => c.tagName), `${id}: a link`).toBe('A');
  });

  for (const iso of ['2026-12-13T12:00', '2027-01-01T12:00', '2027-01-15T12:00', '2027-02-01T12:00'])
    test(`${iso.slice(0, 10)}: above 860 px (1280, 870) every row is full (as many cards as columns), one card is wide with its picture beside the text; at 860 px and below one a row`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await openOnDay(page, iso, { t });
      const rows = () => page.locator('#rows .live').evaluateAll((ls) => ls.map((l) => {
        const cards = [...l.querySelectorAll('.cal')].filter((c) => (c as HTMLElement).offsetParent !== null) as HTMLElement[];
        const cols = new Set(cards.map((c) => Math.round(c.getBoundingClientRect().left))).size;
        const tracks = getComputedStyle(l).gridTemplateColumns.split(' ').filter(Boolean).length;
        const one = cards.length === 1 ? (() => { const pic = cards[0].querySelector('.pic, img, svg')!.getBoundingClientRect(), h = cards[0].querySelector('h3')!.getBoundingClientRect(); return { side: pic.right <= h.left + 1 }; })() : null;
        return { n: cards.length, cols, tracks, one, cls: l.className };
      }).filter((r) => r.n));
      // 1280 px and 870 px, just above the edge
      for (const width of [1280, 870]) {
        await page.setViewportSize({ width, height: 900 });
        for (const r of await rows()) {
          expect(r.tracks, `${width} px, ${r.cls}: no empty place in the row`).toBe(r.n);
          expect(r.cols, `${width} px, ${r.cls}: all its cards side by side`).toBe(r.n);
          if (r.one) expect(r.one.side, `${width} px, ${r.cls}: the picture beside the text`).toBe(true);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width} px: nothing wider than the screen`).toBe(true);
      }
      await page.setViewportSize({ width: 860, height: 900 });
      for (const r of await rows()) expect(r.cols, `${r.cls} at 860 px: one a row`).toBe(1);
    });

  // a98b34d (Dasha, 13 Dec 2026, 21:58–22:00): a line under the rule on every card; a closed calendar of the plan counts
  // the days to its opening. The other lines (descriptions, «Без трат…») still wait for her «да»: only «not empty» here.
  const OPENS: Record<string, string> = { cNew: '2027-01-15', cCr: '2027-02-01', cAi: '2027-02-15', cSs: '2027-03-01' };
  const ruDays = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'день' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'дня' : 'дней'}`;
  for (const iso of ['2026-12-13T12:00', '2027-01-01T12:00', '2027-01-13T12:00', '2027-01-14T12:00', '2027-01-15T12:00', '2027-01-31T12:00', '2027-02-01T12:00', '2027-02-15T12:00'])
    test(`${iso.slice(0, 10)}: a line under the rule on every card; a closed one says when it opens, RU and EN (a98b34d)`, async ({ page }) => {
      for (const lang of ['ru', 'en'] as const) {
        await openOnDay(page, iso, { lang, t });
        const cards = await page.locator('#rows .cal').evaluateAll((cs) => cs.filter((c) => (c as HTMLElement).offsetParent !== null && !(c as HTMLElement).hidden)
          .map((c) => ({ id: c.id, mine: (c.querySelector('.mine')?.textContent ?? '').replace(/\s+/g, ' ').trim(), link: c.tagName === 'A' })));
        for (const c of cards) {
          const opens = OPENS[c.id];
          const left = opens ? Math.round((Date.parse(`${opens}T12:00`) - Date.parse(iso)) / 864e5) : 0;
          if (opens && left > 0) {
            const want = left === 1 ? (lang === 'ru' ? 'Откроется завтра' : 'Opens tomorrow') : lang === 'ru' ? `Откроется через ${ruDays(left)}` : `Opens in ${left} days`;
            expect(c.mine, `${lang} ${c.id}: ${left} days to go`).toBe(want);
          } else if (c.id === 'cAi' && iso >= '2027-02-15') {
            // the open «ИИ» has no line yet: it waits for a text (a98b34d)
          } else expect(c.mine, `${lang} ${c.id}: a line under the rule`).not.toBe('');
        }
      }
    });

  test('every card title is an h3 under the section headings (h2)', async ({ page }) => {
    await openOnDay(page, '2027-02-15T12:00', { t });
    await expect(page.locator('#rows section.row:visible > h2')).toHaveText(['Новые в феврале', 'Следующий календарь', 'Все календари']);
    for (const c of await page.locator('#rows .cal:visible').all()) {
      await expect(c.locator('h3')).toHaveCount(1);
      await expect(c.locator('h2')).toHaveCount(0);
    }
  });
});

for (const t of TARGETS)
test.describe(`${t.title} · the «Одна привычка» card counts steps @e2e`, () => {
  onlyReleased(t);
  const habitState = (marks: ('d' | 'm' | 'x')[]) => ({
    privychka: { v: 1, later: [], past: [], draft: { name: '', mini: '', design: null, cols: {} }, h: { id: 'h1', name: 'читать', mini: '', design: 'crystal', color: 'aqua', w: [...marks.map((m, i) => ({ d: `2027-01-${String(i + 1).padStart(2, '0')}`, m })), ...(marks.filter((m) => m !== 'x').length < 25 ? [{ d: `2027-01-${String(marks.length + 1).padStart(2, '0')}`, m: null }] : [])] } },
  });

  test('«25 шагов»; a habit under way: «Твоя привычка: шаг N из 25», «не вышло» days repeat a step', async ({ page }) => {
    await openOnDay(page, '2027-01-08T12:00', { seed: habitState(['d', 'x', 'm', 'x', 'd', 'd', 'x']), t });
    await expect(page.locator('#aHab [data-t=n25s]')).toHaveText('25 шагов');
    await expect(page.locator('#mHab .mh')).toHaveText('Твоя привычка:');
    await expect(page.locator('#mHab ul.ml > li')).toHaveText(['шаг 5 из 25']);
    await page.locator('#lang button[data-l="en"]').click();
    await expect(page.locator('#aHab [data-t=n25s]')).toHaveText('25 steps');
    await expect(page.locator('#mHab ul.ml > li')).toHaveText(['step 5 of 25']);
  });

  test('a finished habit: «все 25 шагов позади»', async ({ page }) => {
    await openOnDay(page, '2027-01-30T12:00', { seed: habitState([...Array(24).fill('d'), 'x', 'm'] as ('d' | 'm' | 'x')[]), t });
    await expect(page.locator('#mHab ul.ml > li')).toHaveText(['все 25 шагов позади']);
  });
});

test.describe('Stands hub /test/ · the strip of dates @e2e', () => {
  test('«Главная на дату»: 13 December, 1, 11 and 15 January, 1 February and «Сейчас»; a button moves the page to its day', async ({ page }) => {
    // opened without a seeded day: a seeding script would put the key back after «Сейчас» removes it
    const hub = new HubPage(page, ROUTES.standHub);
    await hub.open({});
    const days = page.locator('#tStand [data-day]');
    await expect(days).toHaveText(['13 декабря', '1 января', '11 января', '15 января', '1 февраля', 'Сейчас']);
    await days.filter({ hasText: '11 января' }).click();
    await page.waitForLoadState('load');
    expect(await page.evaluate(() => localStorage.getItem('hub-stand-day'))).toMatch(/^2027-01-11T12:00/);
    await expect(page.locator('#cNew')).toBeVisible();
    await expect(page.locator('#cItogi')).toBeHidden();
    await page.locator('#lang button[data-l="en"]').click();
    await expect(days).toHaveText(['December 13', 'January 1', 'January 11', 'January 15', 'February 1', 'Now']);
    await days.filter({ hasText: 'Now' }).click();
    await page.waitForLoadState('load');
    expect(await page.evaluate(() => localStorage.getItem('hub-stand-day')), '«Сейчас»: the stand’s own clock again').toBeNull();
  });
});

/** Б-59 (13 Dec 2026): the stands' hub lost the footer's opening tag in 929c585; fixed in 395f1b6, an ordinary check. */
for (const t of TARGETS)
test.describe(`${t.title} · the footer (Б-59) @ui`, () => {
  onlyReleased(t);
  test('the project, author and contacts sections sit in a <footer>, as on the real hub', async ({ page }) => {
    await openOnDay(page, '2027-01-01T12:00', { t });
    const inFooter = await page.evaluate(() => ['section.project', 'section.about', 'section.contacts'].map((sel) => !!document.querySelector(sel)?.closest('footer')));
    expect(inFooter, 'project, about, contacts inside <footer>').toEqual([true, true, true]);
    await expect(page.locator('footer')).toHaveCount(1);
  });
});
