import { test, expect } from '../../src/fixtures/test';
import { captureDownload } from '../../src/utils/files';
import { readStorage, seedStorage } from '../../src/utils/storage';
import { addDays, ASKS, countedOf, day, DAY_KEY, DRAFT_WINDOWS, fresh, habit, KEY, noonOf, openAt, sample, startHabit, type Design } from './helpers';

/**
 * «Одна привычка» (One Habit) on its stand (site 40caa4a and later, placeholder windows): the screen before the start,
 * the start form, a window a day with an evening check-in, what grows, the final screen and the next habit.
 */
test.use({ reducedMotion: 'reduce' });

/** The label of a design card: its own text, without the text inside the preview picture. */
const labels = (page: import('@playwright/test').Page, sel: string) =>
  page.locator(sel).evaluateAll((b) => b.map((x) => [...x.childNodes].filter((n) => n.nodeName.toLowerCase() !== 'svg').map((n) => n.textContent).join('').trim()));

test.describe('Одна привычка · before the start @e2e', () => {
  test('before 31 December 2026, 12:00 it says when it opens and shows the three designs, with no way to start', async ({ page }) => {
    const p = await openAt(page, '2026-12-15T12:00');
    await expect(page.locator('h2')).toHaveText('Откроется 1 января');
    await expect(page.locator('.card .p').first()).toHaveText('Через 17 дней. Начать можно в любой удобный день.') // proofread in 809a919;
    expect(await labels(page, '#dzs [data-prev]')).toEqual(['Тамагочи', 'Кристалл', 'Камелия']);
    expect(await page.locator('#dzs [data-prev]').evaluateAll((b) => b.map((x) => x.getAttribute('data-prev')))).toEqual(['pet', 'crystal', 'camellia']);
    for (const d of await page.locator('#dzs [data-prev]').all()) await expect(d.locator('svg')).toHaveCount(1);
    await expect(p.name).toHaveCount(0);
    await expect(page.locator('button[data-design]')).toHaveCount(0);
  });

  for (const [iso, text] of [['2026-12-29T12:00', 'Через 3 дня.'], ['2026-12-30T12:00', 'Через 2 дня.'], ['2026-12-31T03:30', 'Уже завтра.']] as const)
    test(`${iso}: «${text}»`, async ({ page }) => {
      await openAt(page, iso);
      await expect(page.locator('h2')).toHaveText('Откроется 1 января');
      await expect(page.locator('.card .p').first()).toContainText(text);
    });

  test('in English', async ({ page }) => {
    await openAt(page, '2026-12-15T12:00', { lang: 'en' });
    await expect(page.locator('h2')).toHaveText('Opens on January 1');
    await expect(page.locator('.card .p').first()).toHaveText('In 17 days. You can start on any day that works for you.');
    expect(await labels(page, '#dzs [data-prev]')).toEqual(['Tamagotchi', 'Crystal', 'Camellia']);
  });

  // Б-66 (stand 3276734, Dasha 17 Dec 2026, 15:31): the start form opens on 31 December at 12:00 (it was 4:00); the
  // countdown before it still counts to 1 January
  test('Б-66: on 31 December at 11:59 it is still «Откроется 1 января»', async ({ page }) => {
    const p = await openAt(page, '2026-12-31T11:59');
    await expect(page.locator('h2')).toHaveText('Откроется 1 января');
    await expect(p.name).toHaveCount(0);
  });

  test('Б-66: it opens on 31 December 2026 at 12:00, half a day early, with the start form', async ({ page }) => {
    const p = await openAt(page, '2026-12-31T12:00');
    await expect(p.name).toBeVisible();
    await expect(page.locator('h2', { hasText: 'Откроется 1 января' })).toHaveCount(0);
  });

  for (const [iso, text] of [['2026-12-17T12:00', 'Через 15 дней.'], ['2026-12-31T09:00', 'Уже завтра.'], ['2026-12-31T11:59', 'Уже завтра.']] as const)
    test(`Б-66: the countdown on ${iso} still counts to 1 January: «${text}»`, async ({ page }) => {
      await openAt(page, iso);
      await expect(page.locator('h2')).toHaveText('Откроется 1 января');
      await expect(page.locator('.card .p').first()).toContainText(text);
    });
});

test.describe('Одна привычка · the start form @e2e', () => {
  test('«Начать» waits for a habit and a design; the two-minute version may stay empty', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await expect(p.start).toBeDisabled();
    await expect(page.locator('form[data-form=setup] .hint').last()).toHaveText('Напиши привычку и выбери, что будет расти вместе с ней.');
    await p.name.fill('читать');
    await expect(p.start).toBeDisabled();
    await p.design('camellia').click();
    await expect(p.start).toBeEnabled();
    await p.name.fill('   ');
    await expect(p.start).toBeDisabled();
    await p.name.fill('читать');
    await expect(p.start).toBeEnabled();
    await p.start.click();
    await expect(p.kicker).toHaveText('Утро · шаг 1 из 25');
    await expect(page.locator('.habit')).toHaveText(['Моя привычка: читать']); // no tiny version given, no second line
  });

  // Dasha, 13 Dec 2026, 23:23: «пока я не вписала привычку, начать не нажимается, но при этом поле, крошечный шаг, опционально»
  test('a design and a tiny version without a habit: «Начать» stays off, Enter does nothing; the habit alone turns it on', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await p.design('crystal').click();
    await p.mini.fill('2 страницы');
    await expect(p.start).toBeDisabled();
    await expect(page.locator('form[data-form=setup] .hint').last()).toHaveText('Напиши привычку и выбери, что будет расти вместе с ней.');
    await p.name.focus();
    await page.keyboard.press('Enter');
    await expect(p.name).toBeVisible(); // still the start form: nothing started
    expect((await p.state())?.h ?? null, 'no habit started').toBeNull();
    await p.name.fill('читать');
    await expect(p.start).toBeEnabled();
    // Б-62, fixed on the stand in e80b3f9: the hint follows the button on every keystroke — gone once «Начать» is on,
    // back when the habit is cleared, never two (production keeps the bug until its next release)
    const hints = page.locator('form[data-form=setup] .hint', { hasText: 'Напиши привычку' });
    await expect(hints).toHaveCount(0);
    await p.name.fill('');
    await expect(p.start).toBeDisabled();
    await expect(hints).toHaveCount(1);
    await p.name.fill('читать');
    await expect(hints).toHaveCount(0);
    await p.mini.fill('');
    await expect(p.start, 'the tiny version is optional').toBeEnabled();
    // after a reload the draft keeps the same rule, in English too
    await p.name.fill('');
    await page.goto('/test/odna-privychka/?lang=en', { waitUntil: 'load' });
    await expect(p.start).toBeDisabled();
    await expect(page.locator('form[data-form=setup] .hint').last()).toHaveText('Write down your habit and choose what will grow along with it.');
    await p.name.fill('read');
    await expect(p.start).toBeEnabled();
    await p.start.click();
    await expect(page.locator('.habit')).toHaveText(['My habit: read']);
  });

  test('designs are pressed one at a time, in the order Tamagotchi, Crystal, Camellia; the page takes the design’s theme', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    expect(await labels(page, 'button[data-design]')).toEqual(['Тамагочи', 'Кристалл', 'Камелия']);
    for (const d of ['pet', 'crystal', 'camellia'] as const) {
      await p.design(d).click();
      await expect(p.design(d)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('button[data-design][aria-pressed="true"]')).toHaveCount(1);
      await expect(page.locator('body')).toHaveAttribute('data-t', d);
    }
  });

  // four colours for every design, the first one by default (c5e3c61 camellia, 77f8c6e violet tamagotchi and silver crystal)
  const COLOURS = {
    pet: [['aqua', 'аква', 'aqua'], ['pink', 'розовый', 'pink'], ['peach', 'персик', 'peach'], ['violet', 'фиолетовый', 'violet']],
    crystal: [['aqua', 'аква', 'aqua'], ['violet', 'фиолетовый', 'violet'], ['pink', 'розовый', 'pink'], ['silver', 'серебристый', 'silver']],
    camellia: [['cream', 'кремовый', 'cream'], ['terra', 'терракота', 'terracotta'], ['sage', 'шалфей', 'sage'], ['powder', 'пудровый', 'blush']],
  } as const;

  for (const [design, list] of Object.entries(COLOURS) as [Design, (typeof COLOURS)[Design]][])
    test(`${design}: four colours ${list.map((c) => c[0]).join(' / ')}, the first by default, named in both languages (77f8c6e)`, async ({ page }) => {
      const p = await openAt(page, noonOf(day(1, 5)));
      await p.design(design).click();
      expect(await page.locator('button[data-color]').evaluateAll((b) => b.map((x) => x.getAttribute('data-color')))).toEqual(list.map((c) => c[0]));
      await expect(p.color(list[0][0])).toHaveAttribute('aria-pressed', 'true');
      for (const [c, ru] of list) await expect(p.color(c)).toHaveAccessibleName(ru);
      await p.lang('en').click();
      for (const [c, , en] of list) await expect(p.color(c)).toHaveAccessibleName(en);
    });

  test('a colour is pressed one at a time and paints the page; a colour the next design lacks falls back to its first', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await p.design('pet').click();
    await p.color('peach').click();
    await expect(p.color('peach')).toHaveAttribute('aria-pressed', 'true');
    await expect(p.color('aqua')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('body')).toHaveAttribute('data-c', 'peach');
    await p.design('crystal').click();
    await expect(page.locator('body')).toHaveAttribute('data-c', 'aqua'); // peach is not a crystal colour
    await p.color('violet').click();
    await expect(page.locator('body')).toHaveAttribute('data-c', 'violet');
  });

  // site ca1581a (Dasha, 9 Dec 2026, 21:55): on the start screen every design keeps its own colour
  test('each design keeps its own colour on the start screen; choosing one does not repaint the others (ca1581a)', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await p.design('pet').click();
    await p.color('peach').click();
    await p.design('crystal').click();
    await expect(p.color('aqua')).toHaveAttribute('aria-pressed', 'true');
    await p.color('silver').click();
    await p.design('camellia').click();
    await expect(p.color('cream')).toHaveAttribute('aria-pressed', 'true');
    await p.color('sage').click();
    await p.design('pet').click();
    await expect(p.color('peach')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('body')).toHaveAttribute('data-c', 'peach');
    await p.design('crystal').click();
    await expect(p.color('silver')).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(p.color('silver')).toHaveAttribute('aria-pressed', 'true'); // kept in the draft
    await p.design('camellia').click();
    await expect(p.color('sage')).toHaveAttribute('aria-pressed', 'true');
    await p.name.fill('читать');
    await p.start.click();
    await expect(page.locator('body')).toHaveAttribute('data-c', 'sage');
    expect((await p.state())?.h).toEqual(expect.objectContaining({ design: 'camellia', color: 'sage' }));
  });

  test('an old draft with one colour for all designs still opens, with each design on its first colour (ca1581a)', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)), { state: { draft: { name: 'читать', mini: '', design: 'pet', color: 'peach' } } });
    await expect(p.name).toHaveValue('читать');
    await expect(p.design('pet')).toHaveAttribute('aria-pressed', 'true');
    await expect(p.color('aqua')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('body')).toHaveAttribute('data-c', 'aqua');
    await p.design('camellia').click();
    await expect(p.color('cream')).toHaveAttribute('aria-pressed', 'true');
    await p.start.click();
    await expect(p.kicker).toHaveText('Утро · шаг 1 из 25');
    expect((await p.state())?.h?.color).toBe('cream');
  });

  // Dasha's request (ca1581a): a colour chosen for one design does not repaint the other cards nor change their colour.
  // A card's colours are the set of fill / stop-color values of its SVG (positions of the sparkles are random, colours not).
  const DESIGNS = ['pet', 'crystal', 'camellia'] as const;
  const NOT_FIRST = { pet: 'violet', crystal: 'silver', camellia: 'sage' } as const;
  for (const d of DESIGNS)
    test(`a ${d} colour repaints only the ${d} card; the other cards keep their colours and pressed colour (ca1581a)`, async ({ page }) => {
      const p = await openAt(page, noonOf(day(1, 5)));
      const paint = (x: Design) => page.locator(`[data-prev="${x}"] svg`).evaluate((svg) =>
        [...new Set([...svg.querySelectorAll('*')].flatMap((e) => ['fill', 'stop-color', 'stroke'].map((a) => e.getAttribute(a)).filter((v): v is string => !!v && !v.startsWith('url') && v !== 'none')))].sort().join(' '));
      const before = Object.fromEntries(await Promise.all(DESIGNS.map(async (x) => [x, await paint(x)] as const)));
      await p.design(d).click();
      await p.color(NOT_FIRST[d]).click();
      expect(await paint(d), `${d} card`).not.toBe(before[d]);
      for (const other of DESIGNS.filter((x) => x !== d)) {
        expect(await paint(other), `${other} card`).toBe(before[other]);
        await p.design(other).click();
        await expect(p.color(other === 'camellia' ? 'cream' : 'aqua')).toHaveAttribute('aria-pressed', 'true');
        await p.design(d).click();
      }
    });

  test('…and the colours are still there for the next habit (ca1581a)', async ({ page, browserName }) => {
    // the start, the end and the next habit: on the iPhones it ran out of the 45 s before its last check
    // (iphone-15 in run 49933292076, iphone-17-pro-max in run 49988800865, 17 Dec 2026)
    test.slow(browserName === 'webkit', 'a whole habit and the start of the next one in one test');
    const p = await openAt(page, noonOf(day(1, 5)));
    await p.design('pet').click();
    await p.color('violet').click();
    await p.design('crystal').click();
    await p.color('pink').click();
    await startHabit(p, { design: 'crystal' });
    await page.locator('#pEnd').click();
    await page.waitForLoadState('load');
    await p.mark('d').click();
    await p.act('next').click();
    await p.design('pet').click();
    await expect(p.color('violet')).toHaveAttribute('aria-pressed', 'true');
    await p.design('crystal').click();
    await expect(p.color('pink')).toHaveAttribute('aria-pressed', 'true');
  });

  for (const [design, colour] of [['pet', 'violet'], ['crystal', 'silver']] as const)
    test(`the new ${design === 'pet' ? 'tamagotchi' : 'crystal'} colour ${colour} is kept after the start and shown in the window (77f8c6e)`, async ({ page }) => {
      const p = await openAt(page, noonOf(day(1, 5)));
      await startHabit(p, { design, color: colour });
      await expect(page.locator('body')).toHaveAttribute('data-t', design);
      await expect(page.locator('body')).toHaveAttribute('data-c', colour);
      expect((await p.state())?.h?.color).toBe(colour);
      await p.goTo(`${day(1, 6)}T09:00`);
      await expect(page.locator('body')).toHaveAttribute('data-c', colour);
    });

  test('a camellia colour paints the page and stays after the start (c5e3c61)', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    const bg = () => page.locator('body').evaluate((b) => getComputedStyle(b).backgroundColor);
    await p.design('camellia').click();
    const cream = await bg();
    const seen = new Set([cream]);
    for (const c of ['terra', 'sage', 'powder']) {
      await p.color(c).click();
      await expect(page.locator('body')).toHaveAttribute('data-c', c);
      seen.add(await bg());
    }
    expect(seen.size).toBe(4); // four different page backgrounds
    await p.color('terra').click();
    await startHabit(p, { design: 'camellia', color: 'terra' });
    await expect(page.locator('body')).toHaveAttribute('data-t', 'camellia');
    await expect(page.locator('body')).toHaveAttribute('data-c', 'terra');
    expect((await p.state())?.h?.color).toBe('terra');
  });

  test('what is typed survives a reload', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await p.name.fill('бегать');
    await p.mini.fill('надеть кроссовки');
    await p.design('pet').click();
    await page.reload();
    await expect(p.name).toHaveValue('бегать');
    await expect(p.mini).toHaveValue('надеть кроссовки');
    await expect(p.design('pet')).toHaveAttribute('aria-pressed', 'true');
    await expect(p.start).toBeEnabled();
  });
});

test.describe('Одна привычка · a window a day @e2e', () => {
  test('window 1: the habit and its tiny version on top, the note and the task, three check-ins, a strip of 25 days', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p, { name: 'читать перед сном', mini: 'одна страница', design: 'crystal' });
    await expect(page.locator('.habit')).toHaveText(['Моя привычка: читать перед сном', 'Крошечная версия: одна страница']);
    await expect(p.act('edit')).toHaveText('Изменить привычку');
    await expect(p.kicker).toHaveText('Утро · шаг 1 из 25');
    // window 1 holds a draft text (a44876a): it must be there, what it says is never checked or printed
    await expect(p.message).not.toBeEmpty();
    await expect(p.task).not.toBeEmpty();
    // a44876a: the habit block opens the window card, «Изменить привычку» is a quiet link at its very bottom
    await expect(page.locator('section.card > .hb:first-child .habit')).toHaveCount(2);
    await expect(page.locator('#stage .habit')).toHaveCount(0);
    // 1b4278d / cd53649: «Изменить привычку» is a chip in the page footer, next to «Как это работает»; none in the card
    await expect(page.locator('section.card [data-act=edit]')).toHaveCount(0);
    await expect(page.locator('footer button.chip[data-act=edit]')).toHaveText('Изменить привычку');
    await expect(page.locator('.mini')).toHaveCount(0); // 77f8c6e: the tiny version is on top, no «Минимум» line in the window
    await expect(page.locator('button[data-mark]')).toHaveText(['Сделано', 'По минимуму', 'Не вышло']); // capitalised since cc6adc9
    for (const m of await page.locator('button[data-mark]').all()) await expect(m).toHaveAttribute('aria-pressed', 'false');
    await expect(p.cells).toHaveCount(25);
    await expect(p.cells.first()).toHaveClass(/\bt\b/);
    await expect(p.stage.locator('svg[role=img]'), 'one picture (the crystal adds its svg.fx layer since b202c46)').toHaveCount(1);
    await expect(p.stage.locator('svg:not(.fx)')).toHaveAttribute('role', 'img');
    await expect(p.stage.locator('svg:not(.fx)')).toHaveAttribute('aria-label', /^Кристалл на камне/);
    const st = await p.state();
    expect(st?.h?.w).toEqual([{ d: day(1, 5), m: null }]);
  });

  test('a check-in is pressed, keeps the focus, says what it means, and can be changed until the next window', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p);
    await p.mark('d').click();
    await expect(p.mark('d')).toHaveAttribute('aria-pressed', 'true');
    await expect(p.mark('d')).toBeFocused();
    await expect(p.after).toHaveAttribute('role', 'status');
    await expect(p.after).toHaveText('Отмечено: сделано. Поменять отметку можно до следующего шага. Он откроется завтра утром.');
    await expect(p.cells.first()).toHaveClass(/\bd\b/);
    await p.mark('m').click();
    await expect(p.mark('m')).toHaveAttribute('aria-pressed', 'true');
    await expect(p.mark('d')).toHaveAttribute('aria-pressed', 'false');
    await expect(p.after).toContainText('Отмечено: по минимуму. Это тоже считается.');
    await expect(p.cells.first()).toHaveClass(/\bm\b/);
    await p.mark('x').click();
    await expect(p.after).toContainText('Отмечено: не вышло. Завтра новый день.');
    expect((await p.state())?.h?.w[0].m).toBe('x');
  });

  test('the picture grows right after a check-in', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p, { design: 'camellia' });
    const before = await p.stage.locator('svg[role=img]').innerHTML();
    await p.mark('d').click();
    await expect.poll(() => p.stage.locator('svg[role=img]').innerHTML()).not.toBe(before);
  });

  test('the next window opens only on a new day, from 4:00, once this one is checked in', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p);
    await p.mark('d').click();
    await p.goTo(`${day(1, 5)}T23:30`);
    await expect(p.kicker).toHaveText('Утро · шаг 1 из 25');
    await p.goTo(`${day(1, 6)}T03:59`);
    await expect(p.kicker).toHaveText('Утро · шаг 1 из 25'); // the day starts at 4:00
    await p.goTo(`${day(1, 6)}T04:00`);
    await expect(p.kicker).toHaveText('Утро · шаг 2 из 25');
    await expect(p.message).not.toBeEmpty(); // a draft text (a44876a): never checked or printed
    await expect(p.after).toHaveCount(0);
    await expect(p.cells.nth(0)).toHaveClass(/\bd\b/);
    await expect(p.cells.nth(1)).toHaveClass(/\bt\b/);
  });

  test('a window not checked in waits and says when it opened', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p);
    await p.goTo(noonOf(day(1, 7)));
    await expect(p.kicker).toHaveText('Утро · шаг 1 из 25');
    await expect(p.miss).toHaveText('Этот шаг открылся 5 января и ещё ждёт отметки: как прошёл день?'); // 33597b4
    await p.goTo(noonOf(day(1, 9)));
    await expect(p.kicker).toHaveText('Утро · шаг 1 из 25');
    expect((await p.state())?.h?.w).toHaveLength(1);
  });

  // Dasha's decision (9 Dec 2026, 21:07; site 9ee65c8, replaces the Б-41 fix of 31a2b68): checking in a window whose day
  // has passed opens today's window right away, so no day is lost. A window checked in on its own day opens the next
  // one tomorrow from 4:00 (see «the next window opens only on a new day…»).
  test('a late check-in opens today’s window right away, and no day is lost (9ee65c8)', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p);
    await p.goTo(`${day(1, 6)}T09:00`); // not checked in last night: the same window waits
    await expect(p.kicker).toHaveText('Утро · шаг 1 из 25');
    await expect(p.miss).toHaveText('Этот шаг открылся 5 января и ещё ждёт отметки: как прошёл день?');
    await p.mark('m').click();
    await expect(p.kicker).toHaveText('Утро · шаг 2 из 25');
    await expect(p.message).not.toBeEmpty(); // a draft text (a44876a): never checked or printed
    await expect(p.cells.nth(0)).toHaveClass(/\bm\b/);
    await expect(p.cells.nth(1)).toHaveClass(/\bt\b/);
    const w = (await p.state())?.h?.w;
    expect(w).toEqual([expect.objectContaining({ d: day(1, 5), m: 'm', md: day(1, 6) }), expect.objectContaining({ d: day(1, 6), m: null })]);
    // today's window then works as usual: checked in today, the next one opens tomorrow from 4:00
    await p.mark('d').click();
    await p.goTo(`${day(1, 7)}T03:59`);
    await expect(p.kicker).toHaveText('Утро · шаг 2 из 25');
    await p.goTo(`${day(1, 7)}T04:00`);
    await expect(p.kicker).toHaveText('Утро · шаг 3 из 25');
  });

  test('…also after several missed days: one check-in, then today’s attempt; a late «не вышло» opens the same step again today (929c585)', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p);
    await p.goTo(noonOf(day(1, 9)));
    await expect(p.kicker).toHaveText('Утро · шаг 1 из 25');
    await p.mark('x').click();
    await expect(p.kicker).toHaveText('Утро · шаг 1 из 25');
    // the «не вышло» attempt opened on the 5th, not yesterday: «В прошлый раз…» (395f1b6, П-10), one grey hint only
    await expect(p.miss).toHaveText('В прошлый раз не вышло. Бывает. Сегодня просто попробуй снова.');
    await expect(p.miss).toHaveCount(1);
    expect((await p.state())?.h?.w.map((x) => [x.d, x.m])).toEqual([[day(1, 5), 'x'], [day(1, 9), null]]);
  });

  test('in English the waiting window says today’s window opens right away (9ee65c8)', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)), { lang: 'en' });
    await startHabit(p);
    await p.goTo(noonOf(day(1, 7)));
    await expect(p.miss).toHaveText('This step opened on January 5 and is still waiting for a check-in: how did that day go?');
  });

  test('after «не вышло» the same step opens again the next day and says to just try again (929c585)', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 2)), { state: { h: habit(['x'], { start: day(1, 1) }) } });
    await expect(p.kicker).toHaveText('Утро · шаг 1 из 25');
    await expect(p.miss).toHaveText('Вчера не вышло. Бывает. Сегодня просто попробуй снова.');
  });

  test('after «по минимуму» or «сделано» it does not, and the next step opens', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 3)), { state: { h: habit(['x', 'm'], { start: day(1, 1) }) } });
    await expect(p.kicker).toHaveText('Утро · шаг 2 из 25');
    await expect(p.miss).toHaveCount(0);
  });

  test('a habit name is shown as text, never as markup', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p, { name: '<b>жирно</b> & <img src=x>', mini: '<i>чуть</i>' });
    await expect(page.locator('.habit b')).toHaveText(['<b>жирно</b> & <img src=x>', '<i>чуть</i>']);
    await expect(page.locator('.habit img, .habit i')).toHaveCount(0);
  });
});

test.describe('Одна привычка · «На потом» @e2e', () => {
  test('a habit for later is added, kept after a reload and removed with «×»', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    const add = page.locator('form[data-form=later] input');
    await add.fill('медитировать');
    await add.press('Enter');
    await add.fill('   ');
    await add.press('Enter'); // nothing added
    await expect(page.locator('section[aria-labelledby=lH] li span')).toHaveText(['медитировать']);
    await expect(add).toBeFocused();
    await page.reload();
    await expect(page.locator('section[aria-labelledby=lH] li span')).toHaveText(['медитировать']);
    await page.getByRole('button', { name: 'Убрать: медитировать' }).click();
    await expect(page.locator('section[aria-labelledby=lH] .p')).toHaveText('Другие привычки, за которые хочется взяться позже. После 25-го шага следующую можно будет выбрать из этого списка.');
    await p.lang('en').click();
    await expect(page.locator('section[aria-labelledby=lH] .p')).toHaveText('Other habits you’d like to take on later. After step 25, you can pick your next one from this list.');
    expect((await p.state())?.later).toEqual([]);
  });
});

test.describe('Одна привычка · 25 windows and the next habit @e2e', () => {
  // 24 steps counted over 28 days (four «не вышло» days repeat a step): step 25 is open on 29 January
  const marks24 = [...Array(12).fill('d'), ...Array(4).fill('x'), ...Array(12).fill('m')] as ('d' | 'm' | 'x')[];

  test('the 25th check-in shows the final screen with the three counts and the full strip', async ({ page }) => {
    const h = habit(marks24, { start: day(1, 1), design: 'pet', color: 'pink' });
    const p = await openAt(page, noonOf(day(1, 29)), { state: { h } });
    await expect(p.kicker).toHaveText('Утро · шаг 25 из 25');
    await p.mark('d').click();
    await expect(page.locator('h2', { hasText: 'Двадцать пять шагов позади' })).toBeVisible();
    // «Сделано» and «По минимуму»: the steps each counted (25 together); «Не вышло»: the days it did not happen (929c585)
    await expect(page.locator('.stats > div')).toHaveText(['13Сделано', '12По минимуму', '4Не вышло']);
    await expect(p.cells).toHaveCount(25);
    await expect(page.locator('.strip > i.t')).toHaveCount(0);
    await expect(page.locator('button[data-mark]')).toHaveCount(0);
    await expect(page.locator('body')).toHaveAttribute('data-t', 'pet');
    await expect(page.locator('body')).toHaveAttribute('data-c', 'pink');
  });

  test('«Сохранить картинку» downloads odna-privychka.png', async ({ page }) => {
    const h = habit([...marks24, 'd'], { start: day(1, 1), design: 'crystal' });
    await openAt(page, noonOf(day(1, 30)), { state: { h } });
    const { name, download } = await captureDownload(page, () => page.locator('button[data-act=pic]').click());
    expect(name).toBe('odna-privychka.png');
    const path = await download.path();
    const { readFile } = await import('node:fs/promises');
    const buf = await readFile(path!);
    expect(buf.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  });

  test('«Начать следующую привычку» files it under «Мои привычки» and opens the start form again', async ({ page }) => {
    const h = habit([...marks24, 'd'], { start: day(1, 1), design: 'camellia', name: 'читать' });
    const p = await openAt(page, noonOf(day(1, 30)), { state: { h, later: [{ id: 'l1', t: 'бегать' }] } });
    await page.locator('button[data-act=next]').click();
    await expect(p.name).toBeVisible();
    await expect(page.locator('#past [data-pi]')).toHaveCount(1);
    await expect(page.locator('#past [data-pi] b')).toHaveText('читать');
    await expect(page.locator('#past [data-pi] .dt').first()).toHaveText('1 янв. — 29 янв.'); // short dates since ef4ce0f
    await expect(page.locator('#past [data-pi] .cnt')).toHaveAttribute('aria-label', 'Сделано 13, по минимуму 12, не вышло 4');
    await expect(page.locator('#past [data-pi] .cnt i')).toHaveClass(['d', 'm', 'x']);
    await expect(page.locator('#past [data-pi] svg')).toHaveCount(1);
    const st = await p.state();
    expect(st?.h).toBeNull();
    expect(st?.past.map((x) => x.name)).toEqual(['читать']);
  });
});

test.describe('Одна привычка · backup and reminder @e2e', () => {
  test('«Сохранить копию» downloads the whole state as odna-privychka-<date>.json', async ({ page }) => {
    const h = habit(['d', 'm'], { start: day(1, 1) });
    await openAt(page, noonOf(day(1, 3)), { state: { h, later: [{ id: 'l1', t: 'бегать' }] } });
    const { name, text } = await captureDownload(page, () => page.locator('button[data-act=bak]').click());
    expect(name).toBe(`odna-privychka-${day(1, 3)}.json`);
    const o = JSON.parse(text);
    expect(o.app).toBe('privychka');
    expect(o.data.h.name).toBe('читать перед сном');
    expect(o.data.later).toEqual([{ id: 'l1', t: 'бегать' }]);
    await expect(page.locator('#setMsg')).toHaveText('Копия скачивается.');
  });

  test('«Загрузить копию» merges check-ins of the same habit and the «for later» list', async ({ page }) => {
    const h = habit(['d'], { start: day(1, 1) });
    const p = await openAt(page, noonOf(day(1, 2)), { state: { h } });
    const newer = { ...habit(['d', 'm'], { start: day(1, 1), open: false }) };
    newer.w[1].at = 10;
    await page.locator('#impF').setInputFiles({ name: 'odna-privychka-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'privychka', v: 1, data: { ...fresh(), h: newer, later: [{ id: 'l9', t: 'рисовать' }] } })) });
    await expect(page.locator('#setMsg')).toHaveText('Копия загружена.');
    await expect(p.mark('m')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('section[aria-labelledby=lH] li span')).toHaveText(['рисовать']);
  });

  // Б-64 (stand 6d0375e, Dasha, 16 Dec 2026, 21:46): a step written in the copy replaces the one here, whatever the times;
  // an answer empty in the copy keeps the one here; a step empty in the copy keeps this one
  test('«Загрузить копию» (Б-64): the copy’s step replaces this one, an empty answer or step in the copy keeps what is here', async ({ page }) => {
    const h = habit(['d', 'd', 'm', 'd'], { start: day(1, 1) });
    Object.assign(h.w[0], { a: 'L1', at: 90 });
    Object.assign(h.w[1], { m: null, a: '', at: 90 });
    Object.assign(h.w[2], { a: 'L3', at: 90 });
    Object.assign(h.w[3], { a: 'L4', at: 1 });
    const p = await openAt(page, noonOf(day(1, 5)), { state: { h } });
    const copy = habit(['d', 'd', 'd'], { start: day(1, 1), open: false });
    copy.w.push({ d: day(1, 4), m: null, a: '', at: 99 });
    Object.assign(copy.w[0], { a: 'B1', at: 1 });
    Object.assign(copy.w[1], { a: 'B2', at: 1 });
    Object.assign(copy.w[2], { a: '', at: 1 });
    await page.locator('#impF').setInputFiles({ name: 'odna-privychka-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'privychka', v: 1, data: { ...fresh(), h: copy } })) });
    await expect(page.locator('#setMsg')).toHaveText('Копия загружена.');
    const w = (await p.state())!.h!.w;
    expect(w[0], 'newer here: still the copy’s').toMatchObject({ m: 'd', a: 'B1' });
    expect(w[1], 'typed in and wiped here: the copy’s mark and answer').toMatchObject({ m: 'd', a: 'B2' });
    expect(w[2], 'the copy’s mark, the answer from here').toMatchObject({ m: 'd', a: 'L3' });
    expect(w[3], 'a step empty in the copy keeps this one').toMatchObject({ m: 'd', a: 'L4' });
    expect(w[4]).toMatchObject({ d: day(1, 5), m: null });
  });

  test('«Загрузить копию» (Б-64): a copy of another app or broken JSON changes nothing', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 2)), { state: { h: habit(['d'], { start: day(1, 1) }) } });
    const before = await p.state();
    for (const bad of [JSON.stringify({ app: 'subboty', v: 1, data: {} }), '{"app":"privychka",']) {
      await page.locator('#impF').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(bad) });
      await expect(page.locator('#setMsg')).toHaveText('Не получилось прочитать файл.');
      expect(await p.state()).toEqual(before);
    }
  });

  test('a file that is not a backup of this calendar is refused with a message', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 2)), { state: { h: habit(['d'], { start: day(1, 1) }) } });
    await page.locator('#impF').setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'god', data: {} })) });
    await expect(page.locator('#setMsg')).toHaveText('Не получилось прочитать файл.');
    expect((await p.state())?.h?.w.length).toBe(2);
  });

  test('the reminder is a daily .ics event at the chosen time, 30 times, linking to the calendar', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)), { state: { h: habit([], { start: day(1, 5) }) } });
    await page.locator('#remT').fill('07:30');
    const { name, text } = await captureDownload(page, () => page.locator('button[data-act=rem]').click());
    expect(name).toBe('odna-privychka.ics');
    expect(text).toContain('BEGIN:VCALENDAR');
    expect(text).toContain(`DTSTART:20270106T073000`);
    expect(text).toContain('RRULE:FREQ=DAILY;COUNT=30');
    expect(text).toContain('SUMMARY:Одна привычка: шаг на сегодня'); // 809a919
    expect(text).toMatch(/URL:https?:\/\/[^\r\n]+\/test\/odna-privychka\//);
  });
});

/** The tiny version is optional (site 9ee65c8, Dasha's request of 9 Dec 2026, 20:59). */
test.describe('Одна привычка · the tiny version @e2e', () => {
  test('the field reads «Крошечная версия (необязательно)» with its example; EN «Tiny version (optional)»', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    // site c506dcb: a habit can also be something to quit, said in the hint under «Какая привычка?»
    await expect(page.locator('#q1 + .hint')).toHaveText('Одна, своими словами. Можно начать новое, например бегать, а можно бросить старое — скажем, бездумно скроллить соцсети.'); // 809a919
    await expect(page.locator('label[for=q2]')).toHaveText('Крошечная версия (необязательно)');
    await expect(p.mini).toHaveAttribute('placeholder', '2 страницы'); // 035c56e
    const opt = page.locator('label[for=q2] .opt');
    await expect(opt).toHaveText('(необязательно)');
    const [optW, labelW] = await opt.evaluate((e) => [getComputedStyle(e).fontWeight, getComputedStyle(e.parentElement!).fontWeight]);
    expect(Number(optW)).toBeLessThan(Number(labelW)); // «(необязательно)» in plain weight
    await p.lang('en').click();
    await expect(page.locator('#q1 + .hint')).toHaveText('Just one, in your own words. You can start something new, like running, or quit something old, like mindless scrolling.');
    await expect(page.locator('label[for=q2]')).toHaveText('Tiny version (optional)');
    await expect(p.mini).toHaveAttribute('placeholder', '2 pages');
  });

  test('with no tiny version there is no «Крошечная версия» line, and «по минимуму» still works and counts', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p, { mini: '', design: 'pet' });
    await expect(page.locator('.habit')).toHaveText(['Моя привычка: читать перед сном']);
    await expect(p.mark('m')).toBeVisible();
    await p.mark('m').click();
    await expect(p.mark('m')).toHaveAttribute('aria-pressed', 'true');
    await expect(p.after).toContainText('Отмечено: по минимуму.');
    await expect(p.cells.first()).toHaveClass(/\bm\b/);
    expect((await p.state())?.h?.w[0].m).toBe('m');
    await p.goTo(`${day(1, 6)}T04:00`);
    await expect(p.kicker).toHaveText('Утро · шаг 2 из 25');
    await expect(page.locator('.habit')).toHaveCount(1);
  });

  test('…and the final screen counts the minimum days of a habit with no tiny version', async ({ page }) => {
    await openAt(page, noonOf(day(1, 31)), { state: { h: habit([...Array(13).fill('d'), ...Array(5).fill('x'), ...Array(12).fill('m')], { start: day(1, 1), mini: '' }) } });
    await expect(page.locator('.stats')).toHaveText(/13\s*Сделано\s*12\s*По\s+минимуму\s*5\s*Не\s+вышло/);
  });
});

/** An answer field under a task that asks a question (site c5e3c61; on the stand: placeholder windows 3, 10 and 17). */
test.describe('Одна привычка · the answer field @e2e', () => {
  const at = (n: number) => ({ state: { h: habit(Array(n - 1).fill('d'), { start: day(1, 1) }) } });

  for (const n of ASKS)
    test(`window ${n} asks a question and has a field for the answer`, async ({ page }) => {
      const p = await openAt(page, noonOf(day(1, n)), at(n));
      await expect(p.kicker).toHaveText(`Утро · шаг ${n} из 25`);
      // windows 2 and 3 hold draft texts (a44876a): never checked or printed; 10 and 17 hold sample texts
      if (DRAFT_WINDOWS.includes(n)) await expect(p.task).not.toBeEmpty();
      else await expect(p.task).toHaveText(sample.ru.t(n));
      const ans = page.locator('textarea#ans');
      await expect(ans).toBeVisible();
      await expect(ans).toHaveAttribute('placeholder', 'Твой ответ');
      await expect(ans).toHaveAccessibleName('Ответ на задание');
    });

  for (const n of [1, 4, 9, 11, 12, 18, 25])
    test(`window ${n} has no answer field`, async ({ page }) => {
      const p = await openAt(page, noonOf(day(1, n)), at(n));
      await expect(p.kicker).toHaveText(`Утро · шаг ${n} из 25`);
      await expect(page.locator('#ans')).toHaveCount(0);
    });

  test('the answer is saved as it is typed and stays after a reload and a check-in', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 3)), at(3));
    const ans = page.locator('textarea#ans');
    await ans.fill('в 22:00 в кровати');
    await expect.poll(async () => (await p.state())?.h?.w[2].a).toBe('в 22:00 в кровати');
    await page.reload();
    await expect(ans).toHaveValue('в 22:00 в кровати');
    await p.mark('m').click();
    await expect(ans).toHaveValue('в 22:00 в кровати');
    expect((await p.state())?.h?.w[2]).toEqual(expect.objectContaining({ a: 'в 22:00 в кровати', m: 'm' }));
  });

  test('…and it goes into the backup with its window', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 3)), at(3));
    await page.locator('textarea#ans').fill('дома после ужина');
    await expect.poll(async () => (await p.state())?.h?.w[2].a).toBe('дома после ужина');
    const { text } = await captureDownload(page, () => p.act('bak').click());
    const backup = JSON.parse(text) as { data: { h: { w: { a?: string }[] } } };
    expect(backup.data.h.w[2].a).toBe('дома после ужина');
  });

  test('…and «Загрузить копию» brings it back on another device', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 3)), at(3));
    await expect(page.locator('textarea#ans')).toHaveValue('');
    const saved = habit(['d', 'd'], { start: day(1, 1) });
    saved.w[2].a = 'на балконе в 7 утра';
    saved.w[2].at = Date.parse(`${day(1, 3)}T13:00:00`);
    const backup = { app: 'privychka', v: 1, data: { ...fresh(), h: saved } };
    await page.locator('#impF').setInputFiles({ name: 'odna-privychka-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
    await expect(page.locator('#setMsg')).toHaveText('Копия загружена.');
    await expect(page.locator('textarea#ans')).toHaveValue('на балконе в 7 утра');
  });

  test('in English: «Your answer»', async ({ page }) => {
    await openAt(page, noonOf(day(1, 10)), { ...at(10), lang: 'en' });
    await expect(page.locator('textarea#ans')).toHaveAttribute('placeholder', 'Your answer');
    await expect(page.locator('textarea#ans')).toHaveAccessibleName('Your answer to the task');
  });
});

/**
 * The camellia caption «Цветёт зимой, когда почти всё вокруг спит.» (c5e3c61) is gone everywhere since 395f1b6 (Dasha,
 * 13 Dec 2026): not on step 18, not at the end, in no month, in no language.
 */
test.describe('Одна привычка · no camellia winter caption (395f1b6) @e2e', () => {
  const opened = (start: string, n: number, design: Design = 'camellia') => ({ state: { h: habit(Array(n - 1).fill('d'), { start, design }) } });
  const finished = (start: string, design: Design = 'camellia') => ({ state: { h: habit(Array(25).fill('d'), { start, design }) } });

  for (const [month, start] of [['January', '2027-01-01'], ['February', '2027-02-01'], ['December', '2027-12-01'], ['June', '2027-06-01']] as const)
    for (const lang of ['ru', 'en'] as const) {
      test(`${month}, ${lang.toUpperCase()}: not on step 18`, async ({ page }) => {
        const p = await openAt(page, noonOf(addDays(start, 17)), { ...opened(start, 18), lang });
        await expect(p.kicker).toHaveText(lang === 'ru' ? 'Утро · шаг 18 из 25' : 'Morning · step 18 of 25');
        await expect(page.locator('.camnote')).toHaveCount(0);
        await expect(page.locator('#app')).not.toContainText(lang === 'ru' ? 'Цветёт зимой' : 'blooms in winter');
      });
      test(`${month}, ${lang.toUpperCase()}: not on the final screen`, async ({ page }) => {
        await openAt(page, noonOf(addDays(start, 25)), { ...finished(start), lang });
        await expect(page.locator('.stats')).toBeVisible();
        await expect(page.locator('.camnote')).toHaveCount(0);
        await expect(page.locator('#app')).not.toContainText(lang === 'ru' ? 'Цветёт зимой' : 'blooms in winter');
      });
    }
});

/** «Изменить привычку» opens a sheet (site 77f8c6e, Dasha's decisions of 9 Dec 2026, 21:25–21:30). */
test.describe('Одна привычка · editing the habit in a sheet @e2e', () => {
  const sheet = (page: import('@playwright/test').Page) => page.getByRole('dialog', { name: 'Изменить привычку' });

  test('the sheet is a modal dialog with both fields filled in and the focus in the first one', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p, { name: 'читать', mini: 'страница' });
    await p.act('edit').click();
    await expect(sheet(page)).toBeVisible();
    await expect(sheet(page)).toHaveAttribute('aria-modal', 'true');
    await expect(page.locator('#e1')).toBeFocused();
    await expect(page.locator('#e1')).toHaveValue('читать');
    await expect(page.locator('#e2')).toHaveValue('страница');
    await expect(page.locator('label[for=e1]')).toHaveText('Какая привычка?');
    await expect(page.locator('label[for=e2]')).toHaveText('Крошечная версия (необязательно)');
    await expect(page.locator('#e2')).toHaveAttribute('placeholder', '2 страницы');
    await expect(sheet(page).getByRole('button')).toHaveText(['Сохранить', 'Отмена', 'Начать заново с шага 1']);
  });

  test('«Сохранить» changes the habit and its tiny version and gives the focus back to «Изменить привычку»', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p, { name: 'читать', mini: 'страница' });
    await p.act('edit').click();
    await page.locator('#e1').fill('читать каждый день');
    await page.locator('#e2').fill('абзац');
    await sheet(page).getByRole('button', { name: 'Сохранить' }).click();
    await expect(sheet(page)).toHaveCount(0);
    await expect(page.locator('.habit')).toHaveText(['Моя привычка: читать каждый день', 'Крошечная версия: абзац']);
    await expect(p.act('edit')).toBeFocused();
    expect((await p.state())?.h).toEqual(expect.objectContaining({ name: 'читать каждый день', mini: 'абзац' }));
  });

  test('an empty tiny version removes its line; an empty habit is not saved and the sheet stays open', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p, { name: 'читать', mini: 'страница' });
    await p.act('edit').click();
    await page.locator('#e2').fill('');
    await page.locator('#e2').press('Enter');
    await expect(sheet(page)).toHaveCount(0);
    await expect(page.locator('.habit')).toHaveText(['Моя привычка: читать']);
    await p.act('edit').click();
    await page.locator('#e1').fill('   ');
    await sheet(page).getByRole('button', { name: 'Сохранить' }).click();
    await expect(sheet(page)).toBeVisible();
    await expect(page.locator('#e1')).toBeFocused();
    expect((await p.state())?.h?.name).toBe('читать');
  });

  for (const [how, close] of [
    ['Escape', (page: import('@playwright/test').Page) => page.keyboard.press('Escape')],
    ['«Отмена»', (page: import('@playwright/test').Page) => sheet(page).getByRole('button', { name: 'Отмена' }).click()],
    ['a tap on the shade', (page: import('@playwright/test').Page) => page.mouse.click(5, 5)],
  ] as const)
    test(`${how} closes the sheet without changes and gives the focus back`, async ({ page }) => {
      const p = await openAt(page, noonOf(day(1, 5)));
      await startHabit(p, { name: 'читать', mini: 'страница' });
      await p.act('edit').click();
      await page.locator('#e1').fill('другое');
      await page.locator('#e2').fill('');
      await close(page);
      await expect(sheet(page)).toHaveCount(0);
      await expect(page.locator('.habit')).toHaveText(['Моя привычка: читать', 'Крошечная версия: страница']);
      await expect(p.act('edit')).toBeFocused();
      expect((await p.state())?.h).toEqual(expect.objectContaining({ name: 'читать', mini: 'страница' }));
    });

  test('Tab and Shift+Tab stay inside the sheet and go round all of it, the two fields too (Б-48)', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p);
    await p.act('edit').click();
    await expect(page.locator('#e1')).toBeFocused();
    const at = () => page.evaluate(() => { const a = document.activeElement as HTMLElement; return a.id || a.textContent!.replace(/\u00a0/g, ' ').trim(); });
    const inside = () => page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'));
    const forward: string[] = [];
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Tab');
      expect(await inside(), 'Tab stays in the sheet').toBe(true);
      forward.push(await at());
    }
    await page.locator('#e1').focus();
    await page.keyboard.press('Shift+Tab');
    expect(await inside(), 'Shift+Tab stays in the sheet').toBe(true);
    const back = await at();
    // Б-48 (fixed on the stand in 030179d): the trap counts the two fields too
    expect(forward, 'Tab from the first field').toEqual(['e2', 'Сохранить', 'Отмена', 'Начать заново с шага 1', 'e1']);
    expect(back, 'Shift+Tab from the first field').toBe('Начать заново с шага 1');
  });

  test('in English: «Edit habit»', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)), { lang: 'en' });
    await startHabit(p);
    await expect(page.locator('.habit')).toHaveText(['My habit: читать перед сном', 'Tiny version: одна страница']);
    await expect(p.act('edit')).toHaveText('Edit habit');
    await p.act('edit').click();
    await expect(page.getByRole('dialog', { name: 'Edit habit' })).toBeVisible();
    await expect(page.locator('label[for=e1]')).toHaveText('Which habit?');
    await expect(page.locator('label[for=e2]')).toHaveText('Tiny version (optional)');
    await expect(page.getByRole('dialog').getByRole('button')).toHaveText(['Save', 'Cancel', 'Start over from step 1']);
  });

  test('the final screen shows the habit and its tiny version, with no «Изменить привычку»', async ({ page }) => {
    await openAt(page, noonOf(day(1, 26)), { state: { h: habit(Array(25).fill('d'), { start: day(1, 1) }) } });
    await expect(page.locator('h2', { hasText: 'Двадцать пять шагов позади' })).toBeVisible();
    await expect(page.locator('section.card > .hb:first-child .habit')).toHaveText(['Моя привычка: читать перед сном', 'Крошечная версия: одна страница']);
    await expect(page.locator('[data-act=edit]')).toHaveCount(0);
  });
});

/** The next habit can be taken from «На потом» (site 77f8c6e). */
test.describe('Одна привычка · picking the next habit from «На потом» @e2e', () => {
  const finished = habit(Array(25).fill('d'), { start: day(1, 1), name: 'читать' });

  test('after the first habit: «Взять из списка «на потом»:» with the habits; a tap puts it in the field and takes it off the list', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 26)), { state: { h: finished, later: [{ id: 'l1', t: 'бегать' }, { id: 'l2', t: 'рисовать' }] } });
    await p.act('next').click();
    await expect(p.name).toBeVisible();
    await expect(page.locator('#pickL')).toHaveText('Взять из списка «На потом»:');
    await expect(page.locator('button[data-pick]')).toHaveText(['бегать', 'рисовать']);
    await page.locator('button[data-pick]', { hasText: 'рисовать' }).click();
    await expect(p.name).toHaveValue('рисовать');
    await expect(page.locator('button[data-pick]')).toHaveText(['бегать']);
    await expect(page.locator('section[aria-labelledby=lH] li span')).toHaveText(['бегать']);
    expect((await p.state())?.later.map((x) => x.t)).toEqual(['бегать']);
  });

  test('not before the first habit is over, and not when «На потом» is empty', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)), { state: { later: [{ id: 'l1', t: 'бегать' }] } });
    await expect(p.name).toBeVisible();
    await expect(page.locator('#pickL, button[data-pick]')).toHaveCount(0);
  });

  test('…and not when «На потом» is empty', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 26)), { state: { h: finished } });
    await p.act('next').click();
    await expect(p.name).toBeVisible();
    await expect(page.locator('#pickL, button[data-pick]')).toHaveCount(0);
  });
});

/** The stand panel's «К 25-му шагу» (site 77f8c6e; since 929c585 26 days: steps 1–24 counted, two «не вышло» days). */
test.describe('Одна привычка · stand: «К 25-му шагу» @e2e', () => {
  test('it is there only once a habit has started', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await expect(page.locator('#pEnd')).toBeHidden();
    await startHabit(p);
    await expect(page.locator('#pEnd')).toBeVisible();
    await expect(page.locator('#pEnd')).toHaveText('К 25-му шагу');
    await p.lang('en').click();
    await expect(page.locator('#pEnd')).toHaveText('To step 25');
  });

  test('it checks in steps 1–24 over the 26 days before, two of them «не вышло», and opens step 25 today; then the final screen and the pick from «На потом»', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)), { state: { later: [{ id: 'l1', t: 'бегать' }] } });
    await startHabit(p);
    await page.locator('#pEnd').click();
    await page.waitForLoadState('load');
    await expect(p.kicker).toHaveText('Утро · шаг 25 из 25');
    const w = (await p.state())!.h!.w;
    expect(w).toHaveLength(27);
    expect(w[26]).toEqual(expect.objectContaining({ d: day(1, 5), m: null }));
    expect(w.map((x) => x.d)).toEqual(Array.from({ length: 27 }, (_, i) => addDays(day(1, 5), i - 26)));
    expect(w.slice(0, 26).filter((x) => x.m === 'x'), 'two «не вышло» days').toHaveLength(2);
    expect(countedOf(w), 'steps 1–24 counted').toBe(24);
    expect(new Set(w.slice(0, 26).map((x) => x.m))).toEqual(new Set(['d', 'm', 'x']));
    await p.mark('d').click();
    await expect(page.locator('h2', { hasText: 'Двадцать пять шагов позади' })).toBeVisible();
    await p.act('next').click();
    await expect(page.locator('button[data-pick]')).toHaveText(['бегать']);
  });
});

/** Picture captions follow the page language (site 77f8c6e). Placeholder windows; the captions are part of the design. */
test.describe('Одна привычка · picture captions @i18n', () => {
  const show = async (page: import('@playwright/test').Page, h: ReturnType<typeof habit>, iso: string, lang: 'ru' | 'en') => {
    await page.evaluate(([k, v, dk, dv]) => { localStorage.setItem(k, v); localStorage.setItem(dk, dv); }, [KEY, JSON.stringify({ ...fresh(), h }), DAY_KEY, iso] as const);
    await page.goto(`/test/odna-privychka/?lang=${lang}`, { waitUntil: 'load' });
    return page.locator('#stage .note').innerText();
  };

  // captions start with a capital letter since cc6adc9; the first day of the crystal and the tamagotchi changed in 1b4278d
  for (const [design, ru, en] of [
    ['camellia', 'Камелия будет расти вместе с привычкой', 'The camellia will grow along with your habit'],
    ['crystal', 'Первый кристалл, а вместе с привычкой вырастут и другие', 'Your first crystal; more will grow along with your habit'],
    ['pet', 'Вот-вот вылупится и будет расти вместе с привычкой', 'About to hatch, and it’ll grow along with your habit'],
  ] as const)
    test(`${design}, window 1: «${ru}», no arrow; EN «${en}»`, async ({ page }) => {
      await openAt(page, noonOf(day(1, 1)), { state: { h: habit([], { start: day(1, 1), design }) } });
      await expect(page.locator('#stage .note')).toHaveText(ru);
      await expect(page.locator('#stage .note svg.arw')).toHaveCount(0);
      if (design === 'pet') await expect(page.locator('#stage svg[role=img]')).toHaveAttribute('aria-label', new RegExp(ru));
      await page.goto('/test/odna-privychka/?lang=en');
      await expect(page.locator('#stage .note')).toHaveText(en);
    });

  // one test per design and language: all 24 page loads in one test did not fit the 45 s limit on the iPad mini
  // (run 48997317759, 12 Dec 2026)
  for (const design of ['camellia', 'crystal', 'pet'] as const)
    for (const lang of ['en', 'ru'] as const)
      test(`${design}: captions on windows 1–25 and the final screen are ${lang === 'en' ? 'English on the English page' : 'Russian on the Russian one'}`, async ({ page, browserName }) => {
        test.slow(browserName === 'webkit', 'twelve page loads in one test');
        await openAt(page, noonOf(day(1, 1)));
        // the new camellia (929c585) speaks on steps 1, 18–21, 25 and at the end only
        const says = (n: number) => design !== 'camellia' || [1, 18, 19, 20, 21, 25, 26].includes(n);
        for (const n of [1, 2, 3, 4, 8, 18, 19, 20, 21, 22, 24, 25, 26]) {
          const h = habit(Array(Math.min(n - 1, 25)).fill(n % 3 ? 'd' : 'm'), { start: day(1, 1), design });
          const text = await show(page, h, noonOf(addDays(day(1, 1), n - 1)), lang);
          expect(text.trim() !== '', `${design} ${n}: ${says(n) ? 'a caption' : 'no caption'}`).toBe(says(n));
          if (lang === 'en') {
            expect(text, `${design} ${n} EN`).not.toMatch(/[а-яё]/i);
          } else expect(text, `${design} ${n} RU`).not.toMatch(/[a-z]/i);
        }
      });

  // 1b4278d: the arrows are drawn (svg.arw, mirrored svg.arw.r on the left), no arrow characters (they became emoji on phones)
  test('crystal, «Вчерашний»: a drawn arrow; the mirrored one means the caption sits to the left, aligned right', async ({ page }) => {
    await openAt(page, noonOf(day(1, 1)));
    const sides = new Set<string>();
    for (const n of [2, 3, 4, 8]) {
      const text = await show(page, habit(Array(n - 1).fill('d'), { start: day(1, 1), design: 'crystal' }), noonOf(addDays(day(1, 1), n - 1)), 'ru');
      expect(text.trim()).toBe('Вчерашний');
      const note = page.locator('#stage .note');
      await expect(note.locator('svg.arw')).toHaveCount(1);
      await expect(note.locator('svg.arw')).toHaveAttribute('aria-hidden', 'true');
      const left = (await note.locator('svg.arw.r').count()) === 1;
      sides.add(left ? 'left' : 'right');
      const align = await note.evaluate((e) => getComputedStyle(e).textAlign);
      if (left) expect(align, `window ${n}`).toBe('right');
      else expect(align, `window ${n}`).not.toBe('right');
    }
    expect(sides.size, 'both sides seen in windows 2, 3, 4 and 8').toBe(2);
  });

  test('no arrow characters in any caption; «Камелия зацвела» has a drawn arrow', async ({ page, browserName }) => {
    test.slow(browserName === 'webkit', 'twenty-four page loads in one test (flaky on the iPad mini, run 48997317759)');
    await openAt(page, noonOf(day(1, 1)));
    for (const design of ['camellia', 'crystal', 'pet'] as const)
      for (const n of [1, 2, 3, 18, 19, 24, 25, 26]) {
        const text = await show(page, habit(Array(Math.min(n - 1, 25)).fill('d'), { start: day(1, 1), design }), noonOf(addDays(day(1, 1), n - 1)), 'ru');
        expect(text, `${design} ${n}`).not.toMatch(/[\u2190-\u21FF\u2B00-\u2BFF]/);
      }
    const text = await show(page, habit(Array(24).fill('d'), { start: day(1, 1), design: 'camellia' }), noonOf(day(1, 25)), 'ru');
    expect(text.replace(/\u00a0/g, ' ').trim()).toBe('Камелия выросла вместе с привычкой и зацвела'); // 4a07570
    await expect(page.locator('#stage .note svg.arw')).toHaveCount(1);
  });
});

/** The habit block opens the window card, under the picture (site 2791384, Dasha's screenshot of 9 Dec 2026, 22:48). */
test.describe('Одна привычка · the habit block under the picture @ui', () => {
  const LONG = { ru: { name: 'Медитировать перед сном 15 минут, а потом читать бумажную книгу', mini: '5 минут тишины' }, en: { name: 'Meditate for 15 minutes before bed, then read a paper book', mini: '5 quiet minutes' } };
  for (const design of ['pet', 'crystal', 'camellia'] as const)
    for (const lang of ['ru', 'en'] as const)
      for (const w of [320, 430])
        test(`${design}, ${lang.toUpperCase()}, ${w} px: a long habit sits in the card and runs into nothing`, async ({ page }) => {
          await page.setViewportSize({ width: w, height: 900 });
          await openAt(page, noonOf(day(1, 4)), { lang, state: { h: habit(['d', 'm', 'x'], { start: day(1, 1), design, ...LONG[lang] }) } });
          await expect(page.locator('#stage .habit, #stage [data-act=edit]')).toHaveCount(0); // nothing of the habit over the picture
          const hb = page.locator('section.card > .hb:first-child');
          await expect(hb.locator('.habit')).toHaveCount(2);
          const [box, picture, kicker] = await Promise.all([hb.boundingBox(), page.locator('#stage svg[role=img]').boundingBox(), page.locator('#wK').boundingBox()]);
          expect(box!.y, 'below the picture').toBeGreaterThanOrEqual(picture!.y + picture!.height - 1);
          expect(box!.y + box!.height, 'above «Утро · шаг …»').toBeLessThanOrEqual(kicker!.y + 1);
          for (const r of await hb.locator('.habit').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().right))) expect(r).toBeLessThanOrEqual(w);
        });
});

/** The page footer and the last window (sites 1b4278d, cc6adc9, cd53649, 30dcb68). */
test.describe('Одна привычка · footer, the last window, «На потом» @e2e', () => {
  test('the footer has three chips with drawn icons: «Как это работает», «Изменить привычку», «Стереть всё» (fdc2272)', async ({ page }) => {
    await openAt(page, noonOf(day(1, 4)), { state: { h: habit(['d', 'm', 'x'], { start: day(1, 1) }) } });
    const chips = page.locator('footer button.chip:not([data-sh])') // the share row (1f6a2fa) has chips of its own;
    await expect(chips).toHaveText(['Как это работает', 'Изменить привычку', 'Стереть всё']);
    for (const c of await chips.all()) {
      await expect(c.locator('svg')).toHaveCount(1);
      await expect(c.locator('svg')).toHaveAttribute('aria-hidden', 'true');
    }
    await expect(chips.nth(0)).toHaveAttribute('data-act', 'how');
    await expect(chips.nth(1)).toHaveAttribute('data-act', 'edit');
    await expect(chips.nth(2)).toHaveAttribute('data-act', 'wipe');
    await expect(chips.nth(2)).toHaveClass(/\bmut\b/);
    await expect(chips.nth(2)).toHaveAttribute('aria-expanded', 'false');
  });

  for (const [screen, iso, state] of [
    ['the start screen', noonOf(day(1, 5)), {}],
    ['the final screen', noonOf(day(1, 26)), { h: habit(Array(25).fill('d'), { start: day(1, 1) }) }],
  ] as const)
    test(`${screen}: no «Изменить привычку», «Как это работает» stays`, async ({ page }) => {
      await openAt(page, iso, { state: state as never });
      await expect(page.locator('[data-act=edit]')).toHaveCount(0);
      await expect(page.locator('footer button.chip[data-act=how]')).toHaveText('Как это работает');
    });

  test('window 25 says it is the last one, until it is checked in; window 24 does not', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 24)), { state: { h: habit(Array(23).fill('d'), { start: day(1, 1) }) } });
    await expect(p.kicker).toHaveText('Утро · шаг 24 из 25');
    await expect(page.locator('p.last')).toHaveCount(0);
    await p.mark('d').click();
    await p.goTo(`${day(1, 25)}T09:00`);
    await expect(p.kicker).toHaveText('Утро · шаг 25 из 25');
    await expect(page.locator('p.last')).toHaveText('Это последний шаг. Когда он будет засчитан, можно будет пройти ещё 25 шагов с этой привычкой или взять следующую из списка «На потом».'); // 809a919
    await p.mark('m').click();
    await expect(page.locator('#nxH')).toHaveText('Что дальше?');
    await expect(page.locator('p.last')).toHaveCount(0);
  });

  test('«На потом» with habits says where they are picked from; the field says «Привычка на потом»', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 4)), { state: { h: habit(['d', 'm', 'x'], { start: day(1, 1) }), later: [{ id: 'l1', t: 'бегать' }] } });
    const later = page.locator('section[aria-labelledby=lH]');
    await expect(later.locator('.p')).toHaveText('После 25-го шага следующую можно будет выбрать из этого списка.');
    await expect(later.locator('form[data-form=later] input')).toHaveAttribute('placeholder', 'Привычка на потом');
    await p.lang('en').click();
    await expect(later.locator('.p')).toHaveText('After step 25, you can pick your next one from this list.');
    await expect(later.locator('form[data-form=later] input')).toHaveAttribute('placeholder', 'A habit for later');
  });

  // cc6adc9: on iOS Safari the time field ran under «Скачать напоминание» (Dasha's screenshot)
  for (const w of [320, 390, 768])
    test(`${w} px: the reminder time field and «Скачать напоминание» do not overlap`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await openAt(page, noonOf(day(1, 4)), { state: { h: habit(['d', 'm', 'x'], { start: day(1, 1) }) } });
      const [a, b] = await Promise.all([page.locator('#remT').boundingBox(), page.locator('[data-act=rem]').boundingBox()]);
      const apart = a!.x + a!.width <= b!.x + 0.5 || b!.x + b!.width <= a!.x + 0.5 || a!.y + a!.height <= b!.y + 0.5 || b!.y + b!.height <= a!.y + 0.5;
      expect(apart).toBe(true);
      expect(a!.x + a!.width).toBeLessThanOrEqual(w);
    });
});

/** «Что дальше?» after window 25 (site 1b4278d): the same habit again, one from «На потом», or a different one. */
test.describe('Одна привычка · «Что дальше?» @e2e', () => {
  const done = () => ({ h: habit(Array(25).fill('d'), { start: day(1, 1), design: 'crystal', color: 'silver', name: 'медитировать', mini: '3 вдоха' }), later: [{ id: 'l1', t: 'бегать' }, { id: 'l2', t: 'учить испанский' }] });

  test('the final screen offers the same habit again, the habits from «На потом» and a different one', async ({ page }) => {
    await openAt(page, noonOf(day(1, 26)), { state: done() });
    await expect(page.locator('#nxH')).toHaveText('Что дальше?');
    await expect(page.locator('#nxH + p')).toHaveText('Эта привычка останется в разделе «Мои привычки», с картинкой, датами и счётом.'); // 809a919
    await expect(page.locator('[data-act=again]')).toHaveText('Ещё 25 шагов с этой же привычкой');
    await expect(page.locator('#nxL')).toHaveText('Взять из списка «На потом»:');
    await expect(page.locator('button[data-next]')).toHaveText(['бегать', 'учить испанский']);
    await expect(page.locator('[data-act=next]')).toHaveText('Другая привычка');
    await expect(page.locator('button[data-act=next]', { hasText: 'Начать следующую привычку' })).toHaveCount(0);
  });

  test('in English', async ({ page }) => {
    await openAt(page, noonOf(day(1, 26)), { lang: 'en', state: done() });
    await expect(page.locator('#nxH')).toHaveText('What’s next?');
    await expect(page.locator('[data-act=again]')).toHaveText('Another 25 steps with the same habit');
    await expect(page.locator('[data-act=next]')).toHaveText('A different habit');
  });

  test('with an empty «На потом» there is no list to pick from', async ({ page }) => {
    await openAt(page, noonOf(day(1, 26)), { state: { ...done(), later: [] } });
    await expect(page.locator('#nxL, button[data-next]')).toHaveCount(0);
    await expect(page.locator('[data-act=again], [data-act=next]')).toHaveCount(2);
  });

  test('«Ещё 25 окон»: the habit goes to «Мои привычки» and the start form is filled with it, its design and colour', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 26)), { state: done() });
    await p.act('again').click();
    await expect(p.name).toHaveValue('медитировать');
    await expect(p.mini).toHaveValue('3 вдоха');
    await expect(p.design('crystal')).toHaveAttribute('aria-pressed', 'true');
    await expect(p.color('silver')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#past [data-pi] b')).toHaveText(['медитировать']);
    expect((await p.state())?.later.map((x) => x.t)).toEqual(['бегать', 'учить испанский']);
    await p.start.click();
    await expect(p.kicker).toHaveText('Утро · шаг 1 из 25');
    expect((await p.state())?.h).toEqual(expect.objectContaining({ name: 'медитировать', mini: '3 вдоха', design: 'crystal', color: 'silver' }));
  });

  test('a habit from «На потом»: it goes into the field and off the list, no design is chosen', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 26)), { state: done() });
    await page.locator('button[data-next=l1]').click();
    await expect(p.name).toHaveValue('бегать');
    await expect(page.locator('button[data-design][aria-pressed=true]')).toHaveCount(0);
    await expect(page.locator('#past [data-pi] b')).toHaveText(['медитировать']);
    expect((await p.state())?.later.map((x) => x.t)).toEqual(['учить испанский']);
    await p.design('camellia').click();
    await p.start.click();
    await expect(p.kicker).toHaveText('Утро · шаг 1 из 25');
  });

  test('«Другая привычка»: an empty start form with the focus in «Какая привычка?»', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 26)), { state: done() });
    await p.act('next').click();
    await expect(p.name).toHaveValue('');
    await expect(p.mini).toHaveValue('');
    await expect(p.name).toBeFocused();
    await expect(page.locator('#past [data-pi] b')).toHaveText(['медитировать']);
    expect((await p.state())?.later).toHaveLength(2);
  });
});

/** Starting over and erasing everything, both with a question first (site 5364403, Dasha's decision of 9 Dec 2026, 23:29). */
test.describe('Одна привычка · start over and erase everything @e2e', () => {
  test('«Начать заново с шага 1» asks first; «Отмена» goes back to the link', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 6)), { state: { h: habit(Array(5).fill('d'), { start: day(1, 1), design: 'camellia', color: 'sage' }) } });
    await p.act('edit').click();
    await page.locator('[data-rs]').click();
    await expect(page.locator('#rsQ')).toHaveText('Начать эту привычку заново с шага 1? Пройденные шаги сохранятся в разделе «Мои привычки».'); // 809a919
    await expect(page.locator('[data-rs-yes]')).toHaveText('Да, начать заново');
    await expect(page.locator('[data-rs-yes]')).toBeFocused();
    await page.locator('[data-rs-no]').click();
    await expect(page.locator('#rsQ')).toHaveCount(0);
    await expect(page.locator('[data-rs]')).toBeFocused();
    await expect(p.kicker).toHaveText('Утро · шаг 6 из 25');
  });

  test('«Да, начать заново»: the same habit from window 1 today, the old round in «Мои привычки» as «остановлено на окне 6»', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 6)), { state: { h: habit(Array(5).fill('d'), { start: day(1, 1), design: 'camellia', color: 'sage' }) } });
    await p.act('edit').click();
    await page.locator('[data-rs]').click();
    await page.locator('[data-rs-yes]').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(p.kicker).toHaveText('Утро · шаг 1 из 25');
    const st = (await p.state())!;
    expect(st.h).toEqual(expect.objectContaining({ name: 'читать перед сном', mini: 'одна страница', design: 'camellia', color: 'sage' }));
    expect(st.h!.w).toEqual([expect.objectContaining({ d: day(1, 6), m: null })]);
    expect(st.past).toHaveLength(1);
    expect(st.past[0].w).toHaveLength(6);
    const item = page.locator('#past [data-pi]');
    await expect(item.locator('.dt').last()).toHaveText('Остановлено на шаге 6 из 25'); // «из 25» since 395f1b6
    await expect(item.locator('svg')).toHaveCount(1);
  });

  test('«Стереть всё» asks first, «Отмена» keeps everything; «Да, стереть всё» starts afresh, keeps the language and other calendars', async ({ page }) => {
    await seedStorage(page, { 'god-2027': { '2027-01-03': 'x' } }, { stand: true });
    await seedStorage(page, { 'slovo-2027-fav': ['2027-01-02'] });
    const p = await openAt(page, noonOf(day(1, 4)), { lang: 'en', state: { h: habit(['d', 'm', 'x'], { start: day(1, 1) }), later: [{ id: 'l1', t: 'бегать' }], past: [habit(Array(25).fill('d'), { start: day(12, 1, 2026), id: 'old' })] } });
    const wipe = page.locator('[data-act=wipe]');
    await expect(wipe).toHaveText('Erase everything');
    await p.lang('ru').click();
    await wipe.click();
    await expect(page.locator('#wpQ')).toHaveText('Стереть все привычки, отметки и ответы на этом устройстве? Вернуть их будет нельзя.');
    const yes = page.locator('[data-act=wipeyes]');
    await expect(yes).toHaveText('Да, стереть всё');
    await expect(yes).toBeFocused();
    expect(await yes.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(179, 38, 30)');
    await page.locator('[data-act=wipeno]').click();
    await expect(wipe).toBeFocused();
    expect((await p.state())?.h).not.toBeNull();
    await wipe.click();
    await yes.click();
    await expect(p.name).toBeVisible();
    const st = (await p.state())!;
    expect(st.h).toBeNull();
    expect(st.later).toEqual([]);
    expect(st.past).toEqual([]);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    expect(await readStorage(page, 'privychka-lang', { stand: true })).toBe('ru');
    expect(await readStorage(page, 'god-2027', { stand: true })).toEqual({ '2027-01-03': 'x' });
    expect(await readStorage(page, 'slovo-2027-fav')).toEqual(['2027-01-02']);
  });
});
