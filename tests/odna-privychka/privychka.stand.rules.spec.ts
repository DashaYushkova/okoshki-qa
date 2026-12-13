import { test, expect } from '../../src/fixtures/test';
import { day, habit, noonOf, openAt, startHabit, type Mark } from './helpers';

/**
 * When a check-in can be changed (Dasha, 12 Dec 2026, 23:32, through the code chat: «чтобы это было всё покрыто
 * автотестами»), as the stand works since 4f97719:
 *  1. a check-in can be changed until 4:00 the next day (a day on the site starts at 4:00);
 *  2. from 4:00 the next step is on and yesterday's check-in can no longer be changed: there is no way back to it;
 *  3. an unchecked yesterday can still be checked in late today, and today's window opens at once (Б-41, 9ee65c8);
 *     the late check-in is final: from then on the buttons check in today's window (Dasha, 12 Dec 2026, 23:36, rule 10,
 *     which replaces «опоздавшую отметку тоже можно менять» of the 23:32 note).
 * Written on «Сделано» and «По минимуму»; «Не вышло» (the same step again the next day, stand 929c585) and the rest of
 * the rules of 12 Dec 2026, 23:36, are in privychka.stand.steps.spec.ts. «Window» is «step» since 929c585.
 * The stand's clock is the key privychka-stand-day; every move reloads the page, so a reload changes nothing either.
 */
test.use({ reducedMotion: 'reduce' });

const T = {
  ru: {
    kick: (n: number) => `Утро · шаг ${n} из 25`,
    after: { d: 'Отмечено: сделано.', m: 'Отмечено: по минимуму. Это тоже считается.' },
    change: 'Поменять отметку можно до следующего шага. Он откроется завтра утром.',
    stale: (d: string) => `Этот шаг открылся ${d}. Отметь, как прошёл тот день, и сразу откроется шаг на сегодня.`,
    jan5: '5 января',
  },
  en: {
    kick: (n: number) => `Morning · step ${n} of 25`,
    after: { d: 'Checked in: done.', m: 'Checked in: the minimum. It still counts.' },
    change: 'You can change it until the next step opens tomorrow morning.',
    stale: (d: string) => `This step opened on ${d}. Check in on how that day went, and today’s step will open right away.`,
    jan5: 'January 5',
  },
};
const other = (m: 'd' | 'm'): 'd' | 'm' => (m === 'd' ? 'm' : 'd');

for (const lang of ['ru', 'en'] as const)
  for (const mark of ['d', 'm'] as const) {
    const t = T[lang], word = mark === 'd' ? '«Сделано»' : '«По минимуму»';

    test.describe(`Одна привычка · when a check-in can be changed · ${lang.toUpperCase()}, ${word} @e2e`, () => {
      test('rule 1: the same evening and the next night until 3:59 the check-in can be changed, and the change is kept', async ({ page }) => {
        const p = await openAt(page, noonOf(day(1, 5)), { lang });
        await startHabit(p);
        await p.mark(mark).click();
        await expect(p.after).toHaveText(`${t.after[mark]} ${t.change}`);
        for (const [when, to] of [[`${day(1, 5)}T23:30`, other(mark)], [`${day(1, 6)}T03:59`, mark]] as const) {
          await p.goTo(when);
          await expect(p.kicker, when).toHaveText(t.kick(1));
          await expect(p.mark(to === mark ? other(mark) : mark), `${when}: the check-in made before is still pressed`).toHaveAttribute('aria-pressed', 'true');
          await p.mark(to).click();
          await expect(p.mark(to)).toHaveAttribute('aria-pressed', 'true');
          await expect(p.cells.first()).toHaveClass(new RegExp(`\\b${to}\\b`));
          expect((await p.state())?.h?.w[0].m, `${when}: stored`).toBe(to);
        }
        await page.reload({ waitUntil: 'load' });
        await expect(p.kicker, 'after a reload at 3:59').toHaveText(t.kick(1));
        await expect(p.mark(mark)).toHaveAttribute('aria-pressed', 'true');
      });

      test('rule 2: from 4:00 the next step is on, and yesterday’s check-in stays as it was, with no way back to it', async ({ page }) => {
        const p = await openAt(page, noonOf(day(1, 5)), { lang });
        await startHabit(p);
        await p.mark(mark).click();
        await p.goTo(`${day(1, 6)}T04:00`);
        await expect(p.kicker).toHaveText(t.kick(2));
        await expect(page.locator('button[data-mark][aria-pressed=true]'), 'today’s step starts unchecked').toHaveCount(0);
        await expect(p.after).toHaveCount(0);
        await expect(p.cells.nth(0)).toHaveClass(new RegExp(`\\b${mark}\\b`));
        await expect(p.cells.nth(1)).toHaveClass(/\bt\b/);
        await expect(p.strip.locator('button, a, [role=button], [tabindex]'), 'the days of the strip are not links back').toHaveCount(0);
        await p.cells.nth(0).click({ force: true });
        await expect(p.kicker, 'clicking yesterday on the strip changes nothing').toHaveText(t.kick(2));
        await p.mark(other(mark)).click();
        const w = (await p.state())?.h?.w;
        expect([w?.[0].m, w?.[1].m], 'the buttons now check in today; yesterday keeps its check-in').toEqual([mark, other(mark)]);
        await page.reload({ waitUntil: 'load' });
        await expect(p.kicker, 'after a reload').toHaveText(t.kick(2));
        await expect(p.cells.nth(0)).toHaveClass(new RegExp(`\\b${mark}\\b`));
      });

      test('rule 3: an unchecked yesterday can be checked in late today, today’s step opens at once, and the late check-in is final', async ({ page }) => {
        const p = await openAt(page, noonOf(day(1, 5)), { lang });
        await startHabit(p);
        await p.goTo(`${day(1, 6)}T09:00`);
        await expect(p.kicker).toHaveText(t.kick(1));
        await expect(p.miss).toHaveText(t.stale(t.jan5));
        await p.mark(mark).click();
        await expect(p.kicker).toHaveText(t.kick(2));
        await expect(page.locator('button[data-mark][aria-pressed=true]')).toHaveCount(0);
        await expect(p.cells.nth(0)).toHaveClass(new RegExp(`\\b${mark}\\b`));
        const w = (await p.state())?.h?.w;
        expect(w).toEqual([expect.objectContaining({ d: day(1, 5), m: mark, md: day(1, 6) }), expect.objectContaining({ d: day(1, 6), m: null })]);
        await p.cells.nth(0).click({ force: true });
        await expect(p.kicker, 'no way back to the late window').toHaveText(t.kick(2));
        // the buttons now check in today's window, which keeps rule 1: changeable until 3:59, the next one from 4:00
        await p.mark(mark).click();
        expect((await p.state())?.h?.w.map((x) => x.m), 'the late check-in did not change').toEqual([mark, mark]);
        await p.goTo(`${day(1, 7)}T03:59`);
        await expect(p.kicker).toHaveText(t.kick(2));
        await p.mark(other(mark)).click();
        expect((await p.state())?.h?.w[1].m).toBe(other(mark));
        await p.goTo(`${day(1, 7)}T04:00`);
        await expect(p.kicker).toHaveText(t.kick(3));
        expect((await p.state())?.h?.w.map((x) => x.m)).toEqual([mark, other(mark), null]);
      });

      test('several days unchecked: only the oldest step waits; one late check-in, and today’s step opens, the days between are not steps', async ({ page }) => {
        const p = await openAt(page, noonOf(day(1, 5)), { lang });
        await startHabit(p);
        await p.goTo(noonOf(day(1, 8)));
        await expect(p.kicker).toHaveText(t.kick(1));
        await expect(p.miss).toHaveText(t.stale(t.jan5));
        expect((await p.state())?.h?.w, 'no window was made for the 6th and 7th').toHaveLength(1);
        await page.reload({ waitUntil: 'load' });
        await expect(p.kicker, 'after a reload').toHaveText(t.kick(1));
        await p.mark(mark).click();
        await expect(p.kicker).toHaveText(t.kick(2));
        expect((await p.state())?.h?.w.map((x) => [x.d, x.m])).toEqual([[day(1, 5), mark], [day(1, 8), null]]);
        await expect(p.cells.nth(0)).toHaveClass(new RegExp(`\\b${mark}\\b`));
        await expect(p.cells.nth(1)).toHaveClass(/\bt\b/);
      });
    });
  }

test.describe('Одна привычка · when a check-in can be changed · a saved habit @e2e', () => {
  test.use({ reducedMotion: 'reduce' });
  // the same rules for a habit that was already going (seeded state, as after a visit days ago)
  test('a step checked in yesterday: at 3:59 still changeable, at 4:00 the next one, on any later day the next one waits', async ({ page }) => {
    const h = habit(['d', 'm'] as Mark[], { start: day(1, 1) }); // windows 1–2 checked in, window 3 open on 3 January
    h.w[2].m = 'd'; // window 3 checked in on its own day
    const p = await openAt(page, `${day(1, 4)}T03:59`, { state: { h } });
    await expect(p.kicker).toHaveText('Утро · шаг 3 из 25');
    await p.mark('m').click();
    expect((await p.state())?.h?.w[2].m).toBe('m');
    await p.goTo(`${day(1, 4)}T04:00`);
    await expect(p.kicker).toHaveText('Утро · шаг 4 из 25');
    await p.goTo(noonOf(day(1, 9)));
    await expect(p.kicker, 'window 4 waits for its check-in').toHaveText('Утро · шаг 4 из 25');
    await expect(p.miss).toHaveText('Этот шаг открылся 4 января. Отметь, как прошёл тот день, и сразу откроется шаг на сегодня.');
    expect((await p.state())?.h?.w.map((x) => x.m)).toEqual(['d', 'm', 'm', null]);
  });
});
