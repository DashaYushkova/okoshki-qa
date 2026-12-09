import { test, expect } from '../../src/fixtures/test';
import { captureDownload } from '../../src/utils/files';
import { day, fresh, habit, noonOf, openAt, startHabit } from './helpers';

/**
 * «Одна привычка» (One Habit) on its stand (site 40caa4a and later, placeholder windows): the screen before the start,
 * the start form, a window a day with an evening check-in, what grows, the final screen and the next habit.
 */
test.use({ reducedMotion: 'reduce' });

/** The label of a design card: its own text, without the text inside the preview picture. */
const labels = (page: import('@playwright/test').Page, sel: string) =>
  page.locator(sel).evaluateAll((b) => b.map((x) => [...x.childNodes].filter((n) => n.nodeName.toLowerCase() !== 'svg').map((n) => n.textContent).join('').trim()));

test.describe('Одна привычка · before the start @e2e', () => {
  test('before 31 December 2026, 4:00 it says when it opens and shows the three designs, with no way to start', async ({ page }) => {
    const p = await openAt(page, '2026-12-15T12:00');
    await expect(page.locator('h2')).toHaveText('Откроется 1 января');
    await expect(page.locator('.card .p').first()).toHaveText('Через 17 дней. Начать можно в любой день, когда будет удобно.');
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

  test('it opens on 31 December 2026 at 4:00, a day early, with the start form', async ({ page }) => {
    const p = await openAt(page, '2026-12-31T04:00');
    await expect(p.name).toBeVisible();
    await expect(page.locator('h2', { hasText: 'Откроется 1 января' })).toHaveCount(0);
  });
});

test.describe('Одна привычка · the start form @e2e', () => {
  test('«Начать» waits for a habit and a design; the two-minute version may stay empty', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await expect(p.start).toBeDisabled();
    await expect(page.locator('form[data-form=setup] .hint').last()).toHaveText('Напиши привычку и выбери, что будет расти.');
    await p.name.fill('читать');
    await expect(p.start).toBeDisabled();
    await p.design('camellia').click();
    await expect(p.start).toBeEnabled();
    await p.name.fill('   ');
    await expect(p.start).toBeDisabled();
    await p.name.fill('читать');
    await expect(p.start).toBeEnabled();
    await p.start.click();
    await expect(p.kicker).toHaveText('Утро · окно 1 из 25');
    await expect(page.locator('.mini')).toHaveCount(0); // no two-minute version given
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

  test('colours: Tamagotchi aqua / pink / peach, Crystal aqua / violet / pink, Camellia none', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await p.design('pet').click();
    await expect(page.locator('button[data-color]')).toHaveCount(3);
    expect(await page.locator('button[data-color]').evaluateAll((b) => b.map((x) => x.getAttribute('data-color')))).toEqual(['aqua', 'pink', 'peach']);
    await expect(p.color('pink')).toHaveAccessibleName('розовый');
    await p.color('peach').click();
    await expect(p.color('peach')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('body')).toHaveAttribute('data-c', 'peach');
    await p.design('crystal').click();
    expect(await page.locator('button[data-color]').evaluateAll((b) => b.map((x) => x.getAttribute('data-color')))).toEqual(['aqua', 'violet', 'pink']);
    await expect(page.locator('body')).toHaveAttribute('data-c', 'aqua'); // peach is not a crystal colour
    await p.color('violet').click();
    await expect(page.locator('body')).toHaveAttribute('data-c', 'violet');
    await p.design('camellia').click();
    await expect(page.locator('button[data-color]')).toHaveCount(0);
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
  test('window 1: the habit on top, the note and the task, the minimum, three check-ins, a strip of 25 days', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p, { name: 'читать перед сном', mini: 'одна страница', design: 'crystal' });
    await expect(page.locator('.habit')).toHaveText('Моя привычка: читать перед сном');
    await expect(p.kicker).toHaveText('Утро · окно 1 из 25');
    await expect(p.message).toHaveText('Послание 1');
    await expect(p.task).toHaveText('Задание 1');
    await expect(page.locator('.mini')).toHaveText('Минимум: одна страница');
    await expect(page.locator('button[data-mark]')).toHaveText(['сделано', 'по минимуму', 'не вышло']);
    for (const m of await page.locator('button[data-mark]').all()) await expect(m).toHaveAttribute('aria-pressed', 'false');
    await expect(p.cells).toHaveCount(25);
    await expect(p.cells.first()).toHaveClass(/\bt\b/);
    await expect(p.stage.locator('svg')).toHaveCount(1);
    await expect(p.stage.locator('svg')).toHaveAttribute('role', 'img');
    await expect(p.stage.locator('svg')).toHaveAttribute('aria-label', /^Кристалл на камне/);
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
    await expect(p.after).toHaveText('Отмечено: сделано. Поменять отметку можно до следующего окна. Оно откроется завтра утром.');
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
    const before = await p.stage.locator('svg').innerHTML();
    await p.mark('d').click();
    await expect.poll(() => p.stage.locator('svg').innerHTML()).not.toBe(before);
  });

  test('the next window opens only on a new day, from 4:00, once this one is checked in', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p);
    await p.mark('d').click();
    await p.goTo(`${day(1, 5)}T23:30`);
    await expect(p.kicker).toHaveText('Утро · окно 1 из 25');
    await p.goTo(`${day(1, 6)}T03:59`);
    await expect(p.kicker).toHaveText('Утро · окно 1 из 25'); // the day starts at 4:00
    await p.goTo(`${day(1, 6)}T04:00`);
    await expect(p.kicker).toHaveText('Утро · окно 2 из 25');
    await expect(p.message).toHaveText('Послание 2');
    await expect(p.after).toHaveCount(0);
    await expect(p.cells.nth(0)).toHaveClass(/\bd\b/);
    await expect(p.cells.nth(1)).toHaveClass(/\bt\b/);
  });

  test('a window not checked in waits and says when it opened', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p);
    await p.goTo(noonOf(day(1, 7)));
    await expect(p.kicker).toHaveText('Утро · окно 1 из 25');
    await expect(p.miss).toHaveText('Это окно открылось 5 января. Отметь, как прошёл тот день, и на следующий день откроется новое окно.');
    await p.goTo(noonOf(day(1, 9)));
    await expect(p.kicker).toHaveText('Утро · окно 1 из 25');
    expect((await p.state())?.h?.w).toHaveLength(1);
  });

  // Б-41 was fixed in 31a2b68: the check-in day is kept (field md), and the next window opens from 4:00 of the day
  // after the check-in, as the waiting window says.
  test('a late check-in keeps the window until the next day, and it can still be changed (Б-41)', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p);
    await p.goTo(noonOf(day(1, 7)));
    await p.mark('m').click();
    await expect(p.kicker).toHaveText('Утро · окно 1 из 25');
    await expect(p.mark('m')).toHaveAttribute('aria-pressed', 'true');
    expect((await p.state())?.h?.w).toEqual([expect.objectContaining({ d: day(1, 5), m: 'm', md: day(1, 7) })]);
    await p.goTo(`${day(1, 7)}T23:30`);
    await expect(p.kicker).toHaveText('Утро · окно 1 из 25');
    await p.mark('d').click();
    await expect(p.mark('d')).toHaveAttribute('aria-pressed', 'true');
    await p.goTo(`${day(1, 8)}T03:59`);
    await expect(p.kicker).toHaveText('Утро · окно 1 из 25');
    await p.goTo(`${day(1, 8)}T04:00`);
    await expect(p.kicker).toHaveText('Утро · окно 2 из 25');
    await expect(p.cells.nth(0)).toHaveClass(/\bd\b/);
  });

  test('a check-in saved before Б-41 (without its day) still opens the next window by the window’s own day', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 7)), { state: { h: habit(['m'], { start: day(1, 5), open: false }) } });
    await expect(p.kicker).toHaveText('Утро · окно 2 из 25');
  });

  test('after «не вышло» the next window says not to miss twice', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 2)), { state: { h: habit(['x'], { start: day(1, 1) }) } });
    await expect(p.kicker).toHaveText('Утро · окно 2 из 25');
    await expect(p.miss).toHaveText('Вчера не вышло. Бывает. Главное — не пропустить второй раз.');
  });

  test('after «по минимуму» or «сделано» it does not', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 3)), { state: { h: habit(['x', 'm'], { start: day(1, 1) }) } });
    await expect(p.kicker).toHaveText('Утро · окно 3 из 25');
    await expect(p.miss).toHaveCount(0);
  });

  test('«изменить» edits the habit and its minimum; «Отмена» keeps them; an empty name is not saved', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p, { name: 'читать', mini: 'страница' });
    await p.act('edit').click();
    await expect(page.locator('#e1')).toBeFocused();
    await page.locator('#e1').fill('читать каждый день');
    await page.locator('#e2').fill('абзац');
    await page.locator('form[data-form=edit] [type=submit]').click();
    await expect(page.locator('.habit')).toHaveText('Моя привычка: читать каждый день');
    await expect(page.locator('.mini')).toHaveText('Минимум: абзац');
    await p.act('edit').click();
    await page.locator('#e1').fill('другое');
    await p.act('noedit').click();
    await expect(page.locator('.habit')).toHaveText('Моя привычка: читать каждый день');
    await p.act('edit').click();
    await page.locator('#e1').fill('  ');
    await page.locator('form[data-form=edit] [type=submit]').click();
    await expect(page.locator('.habit')).toHaveText('Моя привычка: читать каждый день');
  });

  test('a habit name is shown as text, never as markup', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p, { name: '<b>жирно</b> & <img src=x>' });
    await expect(page.locator('.habit b')).toHaveText('<b>жирно</b> & <img src=x>');
    await expect(page.locator('.habit img')).toHaveCount(0);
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
    await expect(page.locator('section[aria-labelledby=lH] .p')).toHaveText('Пока пусто.');
    expect((await p.state())?.later).toEqual([]);
  });
});

test.describe('Одна привычка · 25 windows and the next habit @e2e', () => {
  const marks24 = [...Array(12).fill('d'), ...Array(8).fill('m'), ...Array(4).fill('x')] as ('d' | 'm' | 'x')[];

  test('the 25th check-in shows the final screen with the three counts and the full strip', async ({ page }) => {
    const h = habit(marks24, { start: day(1, 1), design: 'pet', color: 'pink' });
    const p = await openAt(page, noonOf(day(1, 25)), { state: { h } });
    await expect(p.kicker).toHaveText('Утро · окно 25 из 25');
    await p.mark('d').click();
    await expect(page.locator('h2', { hasText: 'Двадцать пять окон позади' })).toBeVisible();
    await expect(page.locator('.stats > div')).toHaveText(['13сделано', '8по минимуму', '4не вышло']);
    await expect(p.cells).toHaveCount(25);
    await expect(page.locator('.strip > i.t')).toHaveCount(0);
    await expect(page.locator('button[data-mark]')).toHaveCount(0);
    await expect(page.locator('body')).toHaveAttribute('data-t', 'pet');
    await expect(page.locator('body')).toHaveAttribute('data-c', 'pink');
  });

  test('«Сохранить картинку» downloads odna-privychka.png', async ({ page }) => {
    const h = habit([...marks24, 'd'], { start: day(1, 1), design: 'crystal' });
    await openAt(page, noonOf(day(1, 26)), { state: { h } });
    const { name, download } = await captureDownload(page, () => page.locator('button[data-act=pic]').click());
    expect(name).toBe('odna-privychka.png');
    const path = await download.path();
    const { readFile } = await import('node:fs/promises');
    const buf = await readFile(path!);
    expect(buf.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  });

  test('«Начать следующую привычку» files it under «Мои привычки» and opens the start form again', async ({ page }) => {
    const h = habit([...marks24, 'd'], { start: day(1, 1), design: 'camellia', name: 'читать' });
    const p = await openAt(page, noonOf(day(1, 26)), { state: { h, later: [{ id: 'l1', t: 'бегать' }] } });
    await page.locator('button[data-act=next]').click();
    await expect(p.name).toBeVisible();
    await expect(page.locator('#past [data-pi]')).toHaveCount(1);
    await expect(page.locator('#past [data-pi] b')).toHaveText('читать');
    await expect(page.locator('#past [data-pi]')).toContainText('1 января — 25 января');
    await expect(page.locator('#past [data-pi]')).toContainText('13 · 8 · 4');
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
    expect(text).toContain('SUMMARY:Одна привычка: окно этого утра');
    expect(text).toMatch(/URL:https?:\/\/[^\r\n]+\/test\/odna-privychka\//);
  });
});
