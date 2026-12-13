import { test, expect } from '../../src/fixtures/test';
import type { Page } from '@playwright/test';
import { captureDownload } from '../../src/utils/files';
import { ROUTES } from '../../src/data/routes';
import { addDays, countedOf, day, DAY_KEY, fresh, habit, KEY, noonOf, openAt, PrivychkaPage, startHabit, type Mark } from './helpers';

/**
 * Steps instead of windows (stand 929c585; Dasha's decisions of 12 Dec 2026, 23:14–23:39, rules 1–20 of the «служебное»
 * entry; Dasha, 23:36: «все эти edge-кейсы и обычные flow, чтобы всё было покрыто автотестами»). A record in w is one
 * day-attempt; the step of an attempt is 1 + the attempts before it that count («Сделано», «По минимуму»):
 *  - «Не вышло» does not count: the same step opens again the next day from 4:00, saying «Вчера не вышло…»;
 *  - today's check-in can be changed until 3:59 the next day: «не вышло» ↔ «сделано» / «по минимуму» moves the growth
 *    at once and decides whether tomorrow repeats the step; «сделано» ↔ «по минимуму» changes nothing in the growth;
 *  - a late «не вышло» for yesterday opens the same step again today, final; several unchecked days need one verdict;
 *  - step 25 ends the habit only once it counts; «не вышло» on it repeats step 25.
 * Rules 1–3 for «Сделано» and «По минимуму» (late check-ins, 3:59 / 4:00): privychka.stand.rules.spec.ts.
 * Texts waiting for Dasha's «да» are read as the stand shows them today (929c585); windows 1–3 hold her draft texts,
 * nothing here reads them.
 */
test.use({ reducedMotion: 'reduce' });

const T = {
  ru: {
    kick: (n: number) => `Утро · шаг ${n} из 25`,
    miss: 'Вчера не вышло. Бывает. Сегодня просто попробуй снова.',
    after: { d: 'Отмечено: сделано.', m: 'Отмечено: по минимуму. Это тоже считается.', x: 'Отмечено: не вышло. Завтра новый день.' },
    change: 'Поменять отметку можно до следующего шага. Он откроется завтра утром.',
    changeX: 'Поменять отметку можно до 4:00 ночи. Потом этот шаг откроется снова.', // 395f1b6, Dasha «да» 13 Dec, 14:32
    stale: (d: string) => `Этот шаг открылся ${d} и ещё ждёт отметки: как прошёл день?`, // 33597b4 (without «тот»)
    missLate: 'В прошлый раз не вышло. Бывает. Сегодня просто попробуй снова.', // 395f1b6 (П-10)
    last: 'Это последний шаг. Когда он будет засчитан, можно будет пройти ещё 25 шагов с этой привычкой или взять следующую из списка «На потом».',
    fin: 'Двадцать пять шагов позади',
    jan: (d: number) => `${d} января`,
  },
  en: {
    kick: (n: number) => `Morning · step ${n} of 25`,
    miss: 'Yesterday didn’t happen. That’s okay. Just try again today.',
    after: { d: 'Checked in: done.', m: 'Checked in: the minimum. It still counts.', x: 'Checked in: didn’t happen. Tomorrow is a new day.' },
    change: 'You can change it until the next step opens tomorrow morning.',
    changeX: 'You can change it until 4:00 a.m. After that, this step opens again.',
    stale: (d: string) => `This step opened on ${d} and is still waiting for a check-in: how did that day go?`,
    missLate: 'It didn’t happen last time. That’s okay. Just try again today.',
    last: 'This is the last step. Once it counts, you can do another 25 steps with this habit or pick the next one from your “For later” list.',
    fin: 'Twenty-five steps done',
    jan: (d: number) => `January ${d}`,
  },
};

/** Everything the picture draws (the ids that differ between drawings left out). */
const drawing = (page: Page) => page.evaluate(() => [...document.querySelectorAll('#stage svg *')]
  .filter((e) => !e.closest('.spark, .mote'))
  .map((e) => [e.tagName, ...['d', 'cx', 'cy', 'rx', 'ry', 'r', 'transform', 'points', 'x', 'y', 'width', 'height'].map((a) => e.getAttribute(a) ?? '')].join(','))
  .join('|'));
const marks = (p: PrivychkaPage) => p.state().then((s) => s?.h?.w.map((x) => [x.d, x.m]));
const cellClass = (p: PrivychkaPage, i: number) => p.cells.nth(i).getAttribute('class');
const p0 = (page: Page) => page.locator('#wK');

for (const lang of ['ru', 'en'] as const) {
  const t = T[lang];

  test.describe(`Одна привычка · «Не вышло» repeats the step · ${lang.toUpperCase()} @e2e`, () => {
    test('rule 4: «не вышло» does not count; the next morning from 4:00 the same step again, «Вчера не вышло…»; a reload keeps it', async ({ page }) => {
      const p = await openAt(page, noonOf(day(1, 5)), { lang, state: { h: habit(['d', 'd', 'm', 'd'], { start: day(1, 1), design: 'camellia' }) } });
      await expect(p.kicker).toHaveText(t.kick(5));
      await p.mark('x').click();
      await expect(p.after).toHaveText(`${t.after.x} ${t.changeX}`);
      await expect(p.cells.nth(4), 'the open step shows today’s «не вышло»').toHaveClass(/\bx\b/);
      await p.goTo(`${day(1, 6)}T03:59`);
      await expect(p.kicker, 'still the same day at 3:59').toHaveText(t.kick(5));
      await expect(p.mark('x')).toHaveAttribute('aria-pressed', 'true');
      await p.goTo(`${day(1, 6)}T04:00`);
      await expect(p.kicker, 'the same step again').toHaveText(t.kick(5));
      await expect(p.miss).toHaveText(t.miss);
      await expect(page.locator('button[data-mark][aria-pressed=true]'), 'the new attempt starts unchecked').toHaveCount(0);
      await expect(p.cells).toHaveCount(25);
      await expect(p.cells.nth(4), 'one cell per step: step 5 is open today').toHaveClass(/\bt\b/);
      expect(await marks(p)).toEqual([[day(1, 1), 'd'], [day(1, 2), 'd'], [day(1, 3), 'm'], [day(1, 4), 'd'], [day(1, 5), 'x'], [day(1, 6), null]]);
      await page.reload({ waitUntil: 'load' });
      await expect(p.kicker, 'after a reload').toHaveText(t.kick(5));
      await expect(p.miss).toHaveText(t.miss);
    });

    test('rule 6: a repeated step that counts opens the next step the next morning, without «Вчера не вышло»', async ({ page }) => {
      const p = await openAt(page, noonOf(day(1, 4)), { lang, state: { h: habit(['d', 'd', 'x'], { start: day(1, 1) }) } });
      await expect(p.kicker).toHaveText(t.kick(3));
      await p.mark('m').click();
      await expect(p.after).toHaveText(`${t.after.m} ${t.change}`);
      await p.goTo(`${day(1, 5)}T04:00`);
      await expect(p.kicker).toHaveText(t.kick(4));
      await expect(p.miss).toHaveCount(0);
      await expect(p.cells.nth(2)).toHaveClass(/\bm\b/);
      await expect(p.cells.nth(3)).toHaveClass(/\bt\b/);
    });

    test('rule 5: «не вышло» → «сделано» before 4:00 counts the step, the picture grows at once and the next step opens tomorrow', async ({ page }) => {
      const p = await openAt(page, noonOf(day(1, 5)), { lang, state: { h: habit(['d', 'd', 'd', 'd'], { start: day(1, 1), design: 'camellia' }) } });
      const before = await drawing(page);
      await p.mark('x').click();
      expect(await drawing(page), '«не вышло» grows nothing').toBe(before);
      await p.goTo(`${day(1, 5)}T23:00`);
      await p.mark('d').click();
      await expect(p.after).toHaveText(`${t.after.d} ${t.change}`);
      await expect.poll(() => drawing(page), 'counted: the camellia grows at once').not.toBe(before);
      await p.goTo(`${day(1, 6)}T04:00`);
      await expect(p.kicker).toHaveText(t.kick(6));
      await expect(p.miss).toHaveCount(0);
    });

    test('rule 5: «сделано» → «не вышло» before 4:00 takes the growth back, and tomorrow is the same step', async ({ page }) => {
      const p = await openAt(page, noonOf(day(1, 5)), { lang, state: { h: habit(['d', 'd', 'd', 'd'], { start: day(1, 1), design: 'camellia' }) } });
      const before = await drawing(page);
      await p.mark('d').click();
      await expect.poll(() => drawing(page)).not.toBe(before);
      await p.goTo(`${day(1, 6)}T03:59`);
      await p.mark('x').click();
      await expect(p.after).toHaveText(`${t.after.x} ${t.changeX}`);
      await expect.poll(() => drawing(page), 'the growth is taken back').toBe(before);
      await p.goTo(`${day(1, 6)}T04:00`);
      await expect(p.kicker).toHaveText(t.kick(5));
      await expect(p.miss).toHaveText(t.miss);
    });

    test('rule 5: «сделано» ↔ «по минимуму» changes nothing in the picture', async ({ page }) => {
      const p = await openAt(page, noonOf(day(1, 8)), { lang, state: { h: habit(['d', 'm', 'd', 'd', 'm', 'd', 'd'], { start: day(1, 1), design: 'crystal' }) } });
      await p.mark('d').click();
      const done = await drawing(page);
      await p.mark('m').click();
      await expect(p.mark('m')).toHaveAttribute('aria-pressed', 'true');
      expect(await drawing(page)).toBe(done);
      await p.mark('d').click();
      expect(await drawing(page)).toBe(done);
    });

    test('rules 8 and 10: a late «не вышло» for yesterday opens the same step again today; it is final, the buttons now check in today', async ({ page }) => {
      const p = await openAt(page, noonOf(day(1, 3)), { lang, state: { h: habit(['d'], { start: day(1, 1) }) } });
      await expect(p.kicker).toHaveText(t.kick(2));
      await p.goTo(`${day(1, 3)}T09:00`); // step 2 opened on 2 January and was not checked in
      await expect(p.miss, 'one grey hint at a time (П-10)').toHaveCount(1);
      await expect(p.miss).toHaveText(t.stale(t.jan(2)));
      await p.mark('x').click();
      await expect(p.kicker, 'the same step, as today’s attempt').toHaveText(t.kick(2));
      await expect(p.miss, 'the «не вышло» attempt opened yesterday: «Вчера не вышло…» only').toHaveCount(1);
      await expect(p.miss).toHaveText(t.miss);
      await expect(page.locator('button[data-mark][aria-pressed=true]')).toHaveCount(0);
      expect(await marks(p)).toEqual([[day(1, 1), 'd'], [day(1, 2), 'x'], [day(1, 3), null]]);
      // today's attempt keeps the usual rules: changeable until 3:59, from 4:00 the next step
      await p.mark('d').click();
      expect((await p.state())?.h?.w[1].m, 'the late «не вышло» stays').toBe('x');
      await p.goTo(`${day(1, 4)}T04:00`);
      await expect(p.kicker).toHaveText(t.kick(3));
    });

    test('rule 11: several days without a check-in, one late «не вышло»: the same step today, the days between add nothing', async ({ page }) => {
      const p = await openAt(page, noonOf(day(1, 2)), { lang, state: { h: habit(['m'], { start: day(1, 1) }) } });
      await p.goTo(noonOf(day(1, 6)));
      await expect(p.kicker).toHaveText(t.kick(2));
      await expect(p.miss, 'stale only, no «Вчера не вышло» (П-10)').toHaveCount(1);
      await expect(p.miss).toHaveText(t.stale(t.jan(2)));
      await p.mark('x').click();
      await expect(p.kicker).toHaveText(t.kick(2));
      // the «не вышло» attempt opened four days ago: «В прошлый раз не вышло…», also after today's check-in (395f1b6)
      await expect(p.miss).toHaveCount(1);
      await expect(p.miss).toHaveText(t.missLate);
      expect(await marks(p)).toEqual([[day(1, 1), 'm'], [day(1, 2), 'x'], [day(1, 6), null]]);
      await expect(p.cells.nth(0)).toHaveClass(/\bm\b/);
      await expect(p.cells.nth(1)).toHaveClass(/\bt\b/);
      await expect(p.cells.nth(2)).not.toHaveClass(/\b[dmxt]\b/);
      await p.mark('d').click();
      await expect(p.miss, 'the text stays after the repeat is checked in that day').toHaveText(t.missLate);
      await expect(p.miss).toHaveCount(1);
    });
  });

  test.describe(`Одна привычка · step 25 and the end · ${lang.toUpperCase()} @e2e`, () => {
    // 24 steps counted over 26 days: two «не вышло» days on the way
    const st: Mark[] = [...Array(10).fill('d'), 'x', ...Array(7).fill('m'), 'x', ...Array(7).fill('d')];

    test('rule 12: «не вышло» on step 25 repeats step 25, no end; the end comes once it counts', async ({ page }) => {
      const h = habit(st, { start: day(1, 1), design: 'pet' });
      expect(countedOf(h.w)).toBe(24);
      const p = await openAt(page, noonOf(day(1, 27)), { lang, state: { h } });
      await expect(p.kicker).toHaveText(t.kick(25));
      await expect(page.locator('p.last')).toHaveText(t.last);
      await p.mark('x').click();
      await expect(page.locator('p.last'), 'only before the check-in').toHaveCount(0);
      await p.goTo(`${day(1, 28)}T04:00`);
      await expect(p.kicker, 'step 25 again').toHaveText(t.kick(25));
      await expect(p.miss).toHaveText(t.miss);
      await expect(page.locator('p.last')).toHaveText(t.last);
      await p.mark('m').click();
      await expect(page.locator('h2', { hasText: t.fin })).toBeVisible();
      await expect(page.locator('button[data-mark]')).toHaveCount(0);
      // «Сделано» and «По минимуму»: the steps each counted (25 together); «Не вышло»: its days (three)
      await expect(page.locator('.stats > div')).toHaveText(lang === 'ru' ? ['17Сделано', '8По минимуму', '3Не вышло'] : ['17Done', '8The minimum', '3Didn’t happen']);
      await expect(p.cells).toHaveCount(25);
      expect(await p.cells.evaluateAll((c) => c.map((x) => x.className.match(/\b[dmxt]\b/)?.[0] ?? '')), 'the strip: the mark each step counted with').toEqual([...Array(10).fill('d'), ...Array(7).fill('m'), ...Array(7).fill('d'), 'm']);
      await page.reload({ waitUntil: 'load' });
      await expect(page.locator('h2', { hasText: t.fin }), 'after a reload').toBeVisible();
    });
  });
}

test.describe('Одна привычка · the strip and the step number from the records @e2e', () => {
  // the stand's data: a record per day-attempt; the step of each comes from the records before it
  for (const [what, st, open, cells] of [
    ['«не вышло» days in the middle', ['d', 'x', 'x', 'm', 'd', 'x'] as Mark[], 4, ['d', 'm', 'd', 't']],
    ['«не вышло» on the first day', ['x', 'd'] as Mark[], 2, ['d', 't']],
    ['all «по минимуму»', ['m', 'm', 'm'] as Mark[], 4, ['m', 'm', 'm', 't']],
  ] as const)
    test(`${what}: step ${open} open, ${cells.length - 1} cells counted`, async ({ page }) => {
      const h = habit([...st], { start: day(1, 1) });
      const p = await openAt(page, noonOf(addDays(day(1, 1), st.length)), { state: { h } });
      await expect(p.kicker).toHaveText(T.ru.kick(open));
      await expect(p.cells).toHaveCount(25);
      expect(await p.cells.evaluateAll((c) => c.slice(0, 5).map((x) => x.className.match(/\b[dmxt]\b/)?.[0] ?? ''))).toEqual([...cells, ...Array(5 - cells.length).fill('')]);
      if (st.at(-1) === 'x') await expect(p.miss).toHaveText(T.ru.miss);
      else await expect(p.miss).toHaveCount(0);
      expect(await cellClass(p, 24)).not.toMatch(/\b[dmxt]\b/);
    });
});

test.describe('Одна привычка · what a «не вышло» day leaves behind @e2e', () => {
  test('the answer typed on a step is carried into its repeat; changing it there leaves yesterday’s as it was', async ({ page }) => {
    // step 10 asks a question (a sample text on the stand)
    const p = await openAt(page, noonOf(day(1, 10)), { state: { h: habit(Array(9).fill('d'), { start: day(1, 1) }) } });
    await page.locator('#ans').fill('на балконе в 7 утра');
    await p.mark('x').click();
    await p.goTo(`${day(1, 11)}T04:00`);
    await expect(p.kicker).toHaveText(T.ru.kick(10));
    await expect(page.locator('#ans'), 'the same answer in the repeat').toHaveValue('на балконе в 7 утра');
    await page.locator('#ans').fill('после завтрака');
    await p.mark('d').click();
    const w = (await p.state())!.h!.w;
    expect([w[9].a, w[10].a]).toEqual(['на балконе в 7 утра', 'после завтрака']);
    await page.reload({ waitUntil: 'load' });
    await expect(page.locator('#ans')).toHaveValue('после завтрака');
  });

  test('crystal: no «Вчерашний» and no new crystal after a «не вышло» day; after a counted day there is', async ({ page }) => {
    const note = () => page.locator('#stage .note').innerText().then((t) => t.trim());
    await openAt(page, noonOf(day(1, 4)), { state: { h: habit(['d', 'd', 'd'], { start: day(1, 1), design: 'crystal' }) } });
    expect(await note()).toBe('Вчерашний');
    const grown = await drawing(page);
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify({ ...fresh(), h: habit(['d', 'd', 'x'], { start: day(1, 1), design: 'crystal' }) })] as const);
    await page.reload({ waitUntil: 'load' });
    await expect(p0(page)).toHaveText(T.ru.kick(3));
    expect(await note(), 'nothing grew yesterday').toBe('');
    expect(await drawing(page), 'two crystals, not three').not.toBe(grown);
  });
});

/**
 * The reminder (929c585, rules 16–18): one .ics event, 30 mornings. The download day goes to S.remD; from the 30th day
 * after it, while the habit is under way, the step card says the reminders have run out, with the same button; a new
 * download counts 30 days anew. Never without a download and never after the end.
 */
test.describe('Одна привычка · the reminder runs out after 30 days @e2e', () => {
  const T2 = {
    ru: 'Напоминания из календаря закончились. Если они помогали, скачай ещё на 30 дней.',
    en: 'Your calendar reminders have run out. If they helped, download another 30 days.',
  };
  const remend = (page: Page) => page.locator('.remend');
  const withRem = (marks: Mark[], remD: string) => ({ h: habit(marks, { start: day(1, 1) }), remD } as Record<string, unknown>);

  test('no line without a download, however long the habit takes', async ({ page }) => {
    await openAt(page, noonOf(day(2, 20)), { state: { h: habit(['d', 'd'], { start: day(1, 1) }) } });
    await expect(remend(page)).toHaveCount(0);
  });

  test('a download keeps its day; the line is not there on day 29, it is there from day 30, with the same button', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 3)), { state: { h: habit(['d', 'd'], { start: day(1, 1) }) } });
    const { name, text } = await captureDownload(page, () => page.locator('button[data-act=rem]').first().click());
    expect(name).toBe('odna-privychka.ics');
    expect(text).toContain('RRULE:FREQ=DAILY;COUNT=30');
    expect(text).toContain('SUMMARY:Одна привычка: шаг на сегодня');
    expect((await p.state() as Record<string, unknown> | null)?.remD, 'the download day is kept').toBe(day(1, 3));
    await p.goTo(noonOf(addDays(day(1, 3), 29)));
    await expect(remend(page), 'day 29: not yet').toHaveCount(0);
    // days are the calendar's own: a day starts at 4:00, so day 30 begins at 4:00 too
    await p.goTo(`${addDays(day(1, 3), 30)}T03:59`);
    await expect(remend(page), 'day 30 at 3:59: still day 29').toHaveCount(0);
    await p.goTo(`${addDays(day(1, 3), 30)}T04:00`);
    await expect(remend(page), 'day 30').toHaveCount(1);
    await expect(remend(page).locator('.p')).toHaveText(T2.ru);
    await expect(remend(page).locator('button[data-act=rem]')).toHaveText('Скачать напоминание');
  });

  test('downloading from the line counts 30 days anew: the line goes, the focus moves to the reminder button of «Копия и напоминание»', async ({ page }) => {
    const p = await openAt(page, noonOf(day(2, 5)), { state: withRem(['d', 'm', 'd'], day(1, 6)) as never });
    await expect(remend(page)).toHaveCount(1);
    await captureDownload(page, () => remend(page).locator('button[data-act=rem]').click());
    await expect(remend(page)).toHaveCount(0);
    expect((await p.state() as Record<string, unknown> | null)?.remD).toBe(day(2, 5));
    const focused = await page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a ? { act: a.getAttribute('data-act'), inStep: !!a.closest('.remend') } : null; });
    expect(focused, 'the focus is on the reminder button that stays').toEqual({ act: 'rem', inStep: false });
    await p.goTo(noonOf(addDays(day(2, 5), 29)));
    await expect(remend(page), '29 days after the new download').toHaveCount(0);
    await p.goTo(noonOf(addDays(day(2, 5), 30)));
    await expect(remend(page), '30 days after it').toHaveCount(1);
  });

  test('a download before 4:00 belongs to the day before', async ({ page }) => {
    const p = await openAt(page, `${day(1, 3)}T02:00`, { state: { h: habit(['d'], { start: day(1, 1) }) } });
    await captureDownload(page, () => page.locator('button[data-act=rem]').first().click());
    expect((await p.state() as Record<string, unknown> | null)?.remD).toBe(day(1, 2));
  });

  test('in English', async ({ page }) => {
    await openAt(page, noonOf(day(2, 5)), { lang: 'en', state: withRem(['d'], day(1, 6)) as never });
    await expect(remend(page).locator('.p')).toHaveText(T2.en);
    await expect(remend(page).locator('button[data-act=rem]')).toHaveText('Download the reminder');
  });

  test('never after the end of the habit', async ({ page }) => {
    await openAt(page, noonOf(day(3, 1)), { state: withRem(Array(25).fill('d'), day(1, 2)) as never });
    await expect(page.locator('.stats')).toBeVisible();
    await expect(remend(page)).toHaveCount(0);
  });
});

/**
 * The stand panel for testing by hand (929c585): a status line «Шаг N · попытка K · засчитано M · рост M из 25 ·
 * напоминание …», «+1 день», «→ 3:59» and «→ 4:00» (the next morning of the calendar), «Напоминание: 30 дней назад» /
 * «сбросить», «К 25-му шагу», «Сначала», «Свернуть» / «Развернуть» (kept in privychka-stand-fold). The reminder buttons
 * and «К 25-му шагу» only once a habit has started.
 */
test.describe('Одна привычка · the stand panel @e2e', () => {
  const state = (page: Page) => page.locator('#pState');

  test('before a habit: the status says so, the habit buttons are hidden; RU and EN labels', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await expect(state(page)).toHaveText('Привычка ещё не начата · напоминание не скачано');
    for (const id of ['#pRem30', '#pRem0', '#pEnd']) await expect(page.locator(id), id).toBeHidden();
    await expect(page.locator('#pDay, #p359, #p400, #pReset')).toHaveText(['+1 день', '→ 3:59', '→ 4:00', 'Сначала']);
    await p.lang('en').click();
    await expect(state(page)).toHaveText('No habit started yet · reminder not downloaded');
    await expect(page.locator('#pDay, #p359, #p400, #pReset')).toHaveText(['+1 day', '→ 3:59', '→ 4:00', 'Start over']);
    await startHabit(p);
    await expect(page.locator('#pRem30, #pRem0, #pEnd')).toHaveText(['Reminder: 30 days ago', 'Reminder: reset', 'To step 25']);
    await p.lang('ru').click();
    await expect(page.locator('#pRem30, #pRem0, #pEnd')).toHaveText(['Напоминание: 30 дней назад', 'Напоминание: сбросить', 'К 25-му шагу']);
  });

  test('the status follows the step, the attempt and the counted steps, with every check-in', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 6)), { state: { h: habit(['d', 'x', 'x', 'm', 'd'], { start: day(1, 1) }) } });
    await expect(state(page)).toHaveText('Шаг 4 · попытка 1 · засчитано 3 · рост 3 из 25 · напоминание не скачано');
    await p.mark('x').click();
    await expect(state(page)).toHaveText('Шаг 4 · попытка 1 · засчитано 3 · рост 3 из 25 · напоминание не скачано');
    await page.locator('#p400').click();
    await page.waitForLoadState('load');
    await expect(state(page), 'the second attempt at step 4').toHaveText('Шаг 4 · попытка 2 · засчитано 3 · рост 3 из 25 · напоминание не скачано');
    await p.mark('d').click();
    await expect(state(page)).toHaveText('Шаг 4 · попытка 2 · засчитано 4 · рост 4 из 25 · напоминание не скачано');
    await p.lang('en').click();
    await expect(state(page)).toHaveText('Step 4 · attempt 2 · counted 4 · growth 4 of 25 · reminder not downloaded');
  });

  test('«→ 3:59» and «→ 4:00» go to the next morning of the calendar; «+1 день» keeps the time', async ({ page }) => {
    const p = await openAt(page, `${day(1, 5)}T22:15`);
    await startHabit(p);
    await p.mark('d').click();
    await page.locator('#p359').click();
    await page.waitForLoadState('load');
    expect(await page.evaluate(() => localStorage.getItem('privychka-stand-day'))).toBe(`${day(1, 6)}T03:59`);
    await expect(p.kicker).toHaveText(T.ru.kick(1));
    await page.locator('#p400').click();
    await page.waitForLoadState('load');
    expect(await page.evaluate(() => localStorage.getItem('privychka-stand-day'))).toBe(`${day(1, 6)}T04:00`);
    await expect(p.kicker).toHaveText(T.ru.kick(2));
    await page.locator('#pDay').click();
    await page.waitForLoadState('load');
    expect(await page.evaluate(() => localStorage.getItem('privychka-stand-day'))).toBe(`${day(1, 7)}T04:00`);
  });

  test('«Напоминание: 30 дней назад» shows the line in the step card, «сбросить» takes it away; the status counts the days', async ({ page }) => {
    await openAt(page, noonOf(day(1, 3)), { state: { h: habit(['d', 'd'], { start: day(1, 1) }) } });
    await page.locator('#pRem30').click();
    await page.waitForLoadState('load');
    await expect(page.locator('.remend')).toHaveCount(1);
    await expect(state(page)).toHaveText(/\s·\sнапоминание\sскачано\s30\sдн\.\sназад$/);
    await page.locator('#pRem0').click();
    await page.waitForLoadState('load');
    await expect(page.locator('.remend')).toHaveCount(0);
    await expect(state(page)).toHaveText(/\s·\sнапоминание\sне\sскачано$/);
  });

  test('after the end the status says the habit is done; «Сначала» clears everything and goes to 1 January 2027, 12:00', async ({ page }) => {
    // seeded by hand, not with openAt: its seeding script would put the data back after «Сначала» clears it
    await page.goto(ROUTES.standPrivychka, { waitUntil: 'load' });
    await page.evaluate(([k, v, dk, dv]) => { localStorage.setItem(k, v); localStorage.setItem(dk, dv); },
      [KEY, JSON.stringify({ ...fresh(), h: habit([...Array(24).fill('d'), 'x', 'd'], { start: day(1, 1) }), later: [{ id: 'l1', t: 'бегать' }] }), DAY_KEY, noonOf(day(1, 27))] as const);
    await page.reload({ waitUntil: 'load' });
    const p = new PrivychkaPage(page);
    await expect(state(page)).toHaveText('Привычка пройдена · засчитано 25 · рост 25 из 25 · напоминание не скачано');
    await page.locator('#pReset').click();
    await page.waitForLoadState('load');
    expect(await page.evaluate(() => localStorage.getItem('privychka-stand-day'))).toBe('2027-01-01T12:00');
    expect(await p.state()).toBeNull();
    await expect(p.name).toBeVisible();
    await expect(state(page)).toHaveText('Привычка ещё не начата · напоминание не скачано');
  });

  test('«Свернуть» hides the buttons and keeps the date and the status; remembered after a reload; «Развернуть» brings them back', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)), { state: { h: habit(['d'], { start: day(1, 4) }) } });
    const fold = page.locator('#pFold');
    await expect(fold).toHaveText('Свернуть');
    await expect(fold).toHaveAttribute('aria-expanded', 'true');
    await fold.click();
    await expect(fold).toHaveText('Развернуть');
    await expect(fold).toHaveAttribute('aria-expanded', 'false');
    for (const id of ['#pDay', '#p359', '#p400', '#pRem30', '#pRem0', '#pEnd', '#pReset']) await expect(page.locator(id), id).toBeHidden();
    await expect(page.locator('#pNow')).toBeVisible();
    await expect(state(page)).toBeVisible();
    await page.reload({ waitUntil: 'load' });
    await expect(fold, 'remembered').toHaveText('Развернуть');
    await fold.click();
    await expect(page.locator('#pDay')).toBeVisible();
    await expect(fold).toHaveAttribute('aria-expanded', 'true');
  });
});
