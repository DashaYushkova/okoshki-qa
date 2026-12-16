import { test, expect } from '../../src/fixtures/test';
import { icsLineProblems, readIcs, unfold } from '../../src/utils/ics';
import { captureDownload } from '../../src/utils/files';
import { readStorage } from '../../src/utils/storage';
import { landedFlights, openStand, openStarted, standHours, T } from './helpers';

/** «Табло»: the departures board of the year, statistics, boarding passes, backups and the reminder. */
test.describe('Офлайн-субботы · board, stats and settings @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the board lists this month’s Saturdays with statuses', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.tab('Табло').click();
    await expect(s.app).toContainText('Вылеты 2027');
    const rows = s.app.locator('.br');
    await expect(rows.first()).toContainText('02.01');
    await expect(rows.first()).toContainText('Рейс 01');
    await expect(s.app.getByRole('button', { name: /09\.01 Рейс 02 ПО РАСПИСАНИЮ/i })).toBeVisible();
  });

  test('«Все 52 рейса» expands the board to the whole year and folds back', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.tab('Табло').click();
    await s.button('Все 52 рейса').click();
    await expect(s.app.locator('.br')).toHaveCount(52);
    await expect(s.app.locator('.br').last()).toContainText('25.12');
    await expect(s.app.locator('.br').last()).toContainText('Рейс 52');
    await s.button('Свернуть').click();
    await expect(s.app.locator('.br')).not.toHaveCount(52);
  });

  test('every Saturday of 2027 gets a flight and the last one is 25 December', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.tab('Табло').click();
    await s.button('Все 52 рейса').click();
    const dates = await s.app.locator('.br > span:first-child').allTextContents();
    expect(dates).toHaveLength(52);
    for (const d of dates) {
      const [dd, mm] = d.trim().split('.').map(Number);
      expect(new Date(Date.UTC(2027, mm - 1, dd)).getUTCDay(), d).toBe(6);
    }
  });

  test('a row opens a flight card that can be closed', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.tab('Табло').click();
    await s.app.getByRole('button', { name: /09\.01 Рейс 02/i }).click();
    const dialog = page.getByRole('dialog', { name: 'Рейс 02' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Рейс по расписанию.');
    await dialog.getByRole('button', { name: 'Закрыть' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test('statistics add up landed flights, hours offline and the average rating', async ({ page }) => {
    const s = await openStand(page, T.secondSaturday + 48, { state: landedFlights(2, { rate: 4, pulls: ['habit', 'bored'] }) });
    await s.tab('Табло').click();
    await expect(s.app.locator('.figs')).toContainText('12 ч');
    await expect(s.app.locator('.figs')).toContainText('Налёт без сети');
    await expect(s.app.locator('.figs')).toContainText('2 из 2');
    await expect(s.app.locator('.figs')).toContainText('4,0');
    await expect(s.app.locator('.hb')).toContainText('Просто привычка');
  });

  test('boarding passes stack up and can be spread out', async ({ page }) => {
    const s = await openStand(page, T.secondSaturday + 48, { state: landedFlights(2) });
    await s.tab('Табло').click();
    await expect(s.app).toContainText('Мои посадочные талоны · 2');
    await expect(s.app.locator('button.deck')).toHaveAttribute('aria-expanded', 'false');
    await s.button('Разложить').click();
    await expect(s.app.locator('button.deck')).toHaveCount(0);
    await expect(s.app.locator('.mini, .pass').filter({ hasText: 'Рейс 02' }).first()).toBeVisible();
    await s.button('Собрать в стопку').click();
    await expect(s.app.locator('button.deck')).toHaveCount(1);
  });

  test('logbooks can be read question by question', async ({ page }) => {
    const s = await openStand(page, T.secondSaturday + 48, { state: landedFlights(2) });
    await s.tab('Табло').click();
    await expect(s.app.getByRole('button', { name: 'Момент', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(s.app).toContainText('момент 1');
    await expect(s.app).toContainText('момент 2');
  });

  test('«Пример» on the stand fills a demo year', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve);
    await s.demo.click();
    await expect(s.tab('Табло')).toHaveAttribute('aria-selected', 'true');
    await expect(s.app.locator('.br', { hasText: 'ПРИБЫЛ' }).first()).toBeVisible();
    await expect(s.app.locator('.figs')).toContainText('Налёт без сети');
  });

  test('«Сначала» on the stand resets everything', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve);
    await s.demo.click();
    await s.pressStand(s.reset);
    await expect(s.button('Получить посадочный талон')).toBeVisible();
  });

  test.describe('backup', () => {
    test('«Сохранить копию» downloads the whole state as JSON', async ({ page }) => {
      const s = await openStand(page, T.secondSaturday, { state: landedFlights(1) });
      await s.tab('Табло').click();
      const { name, text } = await captureDownload(page, () => s.button('Сохранить копию').click());
      expect(name).toMatch(/^subboty-2027-\d{4}-\d{2}-\d{2}\.json$/);
      const b = JSON.parse(text);
      expect(b.app).toBe('subboty');
      expect(b.v).toBe(1);
      expect(b.data.e['0'].done).toBe(true);
    });

    test('a backup restores the year on another device', async ({ page }) => {
      const s = await openStarted(page, T.secondSaturday);
      await s.tab('Табло').click();
      const backup = { app: 'subboty', v: 1, saved: '2027-01-10', data: { ...landedFlights(1), tab: 'year' } }; // saved from the Board tab, where the button is
      await s.app.locator('#fImp').setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
      await expect(s.app.locator('#msg')).toHaveText('Копия загружена.');
      await expect(s.app.getByRole('button', { name: /02\.01 Рейс 01 ПРИБЫЛ/i })).toBeVisible();
    });

    test('a round trip (save → «Сначала» → load) brings the year back', async ({ page }) => {
      const s = await openStand(page, T.secondSaturday + 48, { state: landedFlights(2) });
      await s.tab('Табло').click();
      const { text } = await captureDownload(page, () => s.button('Сохранить копию').click());
      await s.pressStand(s.page.locator('#tReset'));
      await s.closeGuide();
      await s.start();
      await s.tab('Табло').click();
      await s.app.locator('#fImp').setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(text) });
      await expect(s.app.locator('#msg')).toHaveText('Копия загружена.');
      await expect(s.app.getByRole('button', { name: /02\.01 Рейс 01 ПРИБЫЛ/i })).toBeVisible();
      await expect(s.app.getByRole('button', { name: /09\.01 Рейс 02 ПРИБЫЛ/i })).toBeVisible();
    });

    // Б-64 (stand 6d0375e, Dasha, 16 Dec 2026, 21:46): an entry written in the copy replaces the one here, whatever the
    // times; an answer empty in the copy keeps the one here; an entry empty in the copy keeps this one
    test('a backup (Б-64): the copy’s entry replaces this one, an empty answer or entry in the copy keeps what is here', async ({ page }) => {
      const here = landedFlights(3);
      here.e[0] = { a: { moment: '' }, pull: [], at: 9000 };
      here.e[1] = { ...(here.e[1] as object), a: { moment: 'L1', easy: 'L2' }, at: 9000 };
      here.e[2] = { ...(here.e[2] as object), a: { moment: 'L3' }, at: 100 };
      const s = await openStand(page, standHours(1, 18, 10), { state: { ...here, tab: 'year' } });
      const copy = landedFlights(3);
      copy.e[0] = { ...(copy.e[0] as object), a: { moment: 'B0' }, at: 1 };
      copy.e[1] = { ...(copy.e[1] as object), a: { moment: 'B1', easy: '' }, at: 1 };
      copy.e[2] = { a: {}, pull: [], at: 99999 };
      await s.app.locator('#fImp').setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'subboty', v: 1, data: copy })) });
      await expect(s.app.locator('#msg')).toHaveText('Копия загружена.');
      const e = (await readStorage<{ e: Record<string, { a: Record<string, string>; done?: boolean; rate?: number }> }>(page, 'subboty-2027', { stand: true }))!.e;
      expect(e['0'], 'only an empty answer here (newer): the copy’s logged entry').toMatchObject({ done: true, rate: 4, a: { moment: 'B0' } });
      expect(e['1'].a, 'answer by answer').toEqual({ moment: 'B1', easy: 'L2' });
      expect(e['2'].a, 'an entry empty in the copy keeps this one').toEqual({ moment: 'L3' });
    });

    test('a copy of another app or broken JSON (Б-64): the same message, nothing changes', async ({ page }) => {
      const s = await openStand(page, T.secondSaturday, { state: { ...landedFlights(1), tab: 'year' } });
      const before = await readStorage(page, 'subboty-2027', { stand: true });
      for (const bad of [JSON.stringify({ app: 'privychka', v: 1, data: {} }), '{"app":"subboty",']) {
        await s.app.locator('#fImp').setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(bad) });
        await expect(s.app.locator('#msg')).toHaveText('Не получилось прочитать файл.');
        expect(await readStorage(page, 'subboty-2027', { stand: true })).toEqual(before);
      }
    });

    test('the file picker accepts JSON only', async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday);
      await s.tab('Табло').click();
      await expect(s.app.locator('#fImp')).toHaveAttribute('accept', /json/);
    });

    test('the same file can be loaded twice in a row', async ({ page }) => {
      const s = await openStarted(page, T.secondSaturday);
      await s.tab('Табло').click();
      const file = { name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'subboty', v: 1, data: { ...landedFlights(1), tab: 'year' } })) };
      await s.app.locator('#fImp').setInputFiles(file);
      await expect(s.app.locator('#msg')).toHaveText('Копия загружена.');
      await s.app.locator('#fImp').setInputFiles(file);
      await expect(s.app.locator('#msg')).toHaveText('Копия загружена.');
    });

    test('messages in English', async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday, { lang: 'en' });
      await s.tab('Board').click();
      await s.app.locator('#fImp').setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from('xyz') });
      await expect(s.app.locator('#msg')).toHaveText('Couldn’t read the file.');
      await s.app.locator('#fImp').setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'subboty', v: 1, data: { ...landedFlights(1), tab: 'year' } })) });
      await expect(s.app.locator('#msg')).toHaveText('Backup loaded.');
    });

    // Since 8 Dec 2026 a backup is laid into what is here (bug report 3, no. 10): per flight the entry changed
    // last wins (without times: logged over unlogged, then the fuller one, then this device's), baggage is joined
    // by id, and this device keeps its own tab, step, view, ui and reminder time. No question is asked.
    type Entry = { a?: Record<string, string>; pull?: string[]; rate?: number; done?: boolean; t1?: number; t2?: number; at?: number };
    const entry = (o: Entry = {}): Entry => ({ a: {}, pull: [], rate: 0, done: false, ...o });
    const state = (e: Record<number, Entry>, more: Record<string, unknown> = {}) => ({ started: true, first: 0, e, list: [], tab: 'year', step: -1, view: null, ui: { how: 1 }, ...more });
    const load = async (s: Awaited<ReturnType<typeof openStand>>, data: unknown) => {
      await s.app.locator('#fImp').setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'subboty', v: 1, saved: '2027-01-04', data })) });
      await expect(s.app.locator('#msg')).toHaveText('Копия загружена.');
    };
    type Saved = { e: Record<string, Entry>; list: { id: string; text: string }[]; remT?: string };
    const stored = async (page: import('@playwright/test').Page) => (await readStorage<Saved>(page, 'subboty-2027', { stand: true }))!;

    test('restoring an older backup keeps the flights logged after it, without asking (fixed 8 Dec 2026)', async ({ page }) => {
      const dialogs: string[] = [];
      page.on('dialog', (d) => { dialogs.push(d.type()); void d.dismiss(); });
      const s = await openStand(page, T.secondSaturday + 48, { state: landedFlights(2) });
      await s.tab('Табло').click();
      await load(s, { ...landedFlights(1), tab: 'year' });
      await expect(s.app.getByRole('button', { name: /09\.01 Рейс 02 ПРИБЫЛ/i })).toBeVisible();
      await expect(s.app.getByRole('button', { name: /02\.01 Рейс 01 ПРИБЫЛ/i })).toBeVisible();
      expect((await stored(page)).e['1'].done).toBe(true);
      expect(dialogs).toEqual([]);
    });

    // Б-64 (stand 6d0375e): times no longer decide — an entry written in the copy replaces the one here
    test('per flight, the copy’s written entry wins whatever the times (Б-64; before it, the entry changed last)', async ({ page }) => {
      const s = await openStand(page, T.secondSaturday + 48, {
        state: state({ 0: entry({ a: { moment: 'здесь новее' }, done: true, at: 2000 }), 1: entry({ a: { moment: 'здесь старее' }, done: true, at: 1000 }) }),
      });
      await s.tab('Табло').click();
      await load(s, state({ 0: entry({ a: { moment: 'из копии старее' }, done: true, at: 1000 }), 1: entry({ a: { moment: 'из копии новее' }, done: true, at: 5000 }) }));
      const st = await stored(page);
      expect(st.e['0'].a?.moment).toBe('из копии старее');
      expect(st.e['1'].a?.moment).toBe('из копии новее');
    });

    // Б-64: without times too, an entry written in the copy replaces this one, answer by answer
    test('without change times: the copy’s written entry replaces this one, an answer empty in the copy keeps this device’s (Б-64)', async ({ page }) => {
      const s = await openStand(page, T.secondSaturday + 48 + 7 * 24, {
        state: state({
          0: entry({ t1: 600 }), // here: only a take-off
          1: entry({ a: { moment: 'здесь', easy: 'здесь' } }), // here: fuller
          2: entry({ a: { moment: 'здесь' } }), // equal: this device stays
        }),
      });
      await s.tab('Табло').click();
      await load(s, state({
        0: entry({ a: { moment: 'из копии' }, done: true }),
        1: entry({ a: { moment: 'из копии' } }),
        2: entry({ a: { moment: 'из копии' } }),
      }));
      const st = await stored(page);
      expect(st.e['0'].done).toBe(true);
      expect(st.e['0'].a?.moment).toBe('из копии');
      expect(st.e['1'].a, 'the copy’s moment, this device’s other answer').toEqual({ moment: 'из копии', easy: 'здесь' });
      expect(st.e['2'].a?.moment).toBe('из копии');
    });

    test('baggage is joined by id, without duplicates', async ({ page }) => {
      const s = await openStand(page, T.secondSaturday, { state: state({}, { list: [{ id: 'a1', text: 'зонт', sat: 1, t: 1, done: false }] }) });
      await s.tab('Табло').click();
      await load(s, state({}, { list: [{ id: 'a1', text: 'зонт', sat: 1, t: 1, done: false }, { id: 'b2', text: 'книга', sat: 1, t: 2, done: false }] }));
      expect((await stored(page)).list.map((x) => x.text).sort()).toEqual(['зонт', 'книга']);
      await s.tab('Багаж').click();
      await expect(s.app.locator('.ltag')).toHaveCount(2);
    });

    test('this device keeps its own reminder time and open tab', async ({ page }) => {
      const s = await openStand(page, T.secondSaturday, { state: state({}, { remT: '21:45', tab: 'year' }) });
      await s.tab('Табло').click();
      await load(s, state({}, { remT: '08:00', tab: 'sat' }));
      expect((await stored(page)).remT).toBe('21:45');
      await expect(s.tab('Табло')).toHaveAttribute('aria-selected', 'true');
      await expect(s.app.getByLabel('Во сколько напоминать')).toHaveValue('21:45');
    });

    test('a backup on a new device restores the whole year, as before', async ({ page }) => {
      const s = await openStand(page, T.secondSaturday + 48);
      await s.start();
      await s.tab('Табло').click();
      await load(s, { ...landedFlights(2), remT: '19:30' });
      await expect(s.app.getByRole('button', { name: /02\.01 Рейс 01 ПРИБЫЛ/i })).toBeVisible();
      await expect(s.app.getByRole('button', { name: /09\.01 Рейс 02 ПРИБЫЛ/i })).toBeVisible();
    });

    test('each flight remembers when it last changed here, and only flights that changed', async ({ page }) => {
      const s = await openStand(page, T.secondSaturday, { state: state({ 0: entry({ a: { moment: 'записано' }, done: true }) }) });
      await s.tab('Рейс').click();
      await s.button('Взлёт').click();
      const st = await stored(page);
      expect(typeof st.e['1'].at).toBe('number');
      expect(st.e['0'].at).toBeUndefined();
    });

    for (const [what, data] of [['garbage', 'xyz'], ['another calendar', { app: 'god-s-soboy', data: {} }], ['no data', { app: 'subboty' }]] as const) {
      test(`rejects ${what}`, async ({ page }) => {
        const s = await openStarted(page, T.firstSaturday);
        await s.tab('Табло').click();
        await s.app.locator('#fImp').setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(typeof data === 'string' ? data : JSON.stringify(data)) });
        await expect(s.app.locator('#msg')).toContainText('Не получилось прочитать');
      });
    }
  });

  test.describe('reminder', () => {
    const field = (ics: string, k: string) => new RegExp(`^${k}[:;](.*?)\r?$`, 'm').exec(unfold(ics))?.[1]; // long lines are folded (Б-50)

    test('downloads a weekly Saturday reminder for 2027 at 20:00 by default', async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday);
      await s.tab('Табло').click();
      await expect(s.app.getByLabel('Во сколько напоминать')).toHaveValue('20:00');
      const { name, text } = await captureDownload(page, () => s.button('Скачать напоминание').click());
      expect(name).toBe('subboty.ics');
      expect(field(text, 'DTSTART')).toBe('20270102T200000');
      expect(field(text, 'RRULE')).toBe('FREQ=WEEKLY;BYDAY=SA;UNTIL=20271226T000000');
      expect(field(text, 'SUMMARY')).toBe('Офлайн-суббота: как прошёл день?' /* 9934bee */);
      expect(text.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    });

    // read the way a calendar app reads it (ical.js), Dasha 10 Dec 2026: do reminders really get into the calendar?
    test('a calendar app reads one event on each of the 52 Saturdays of 2027 at 20:00, with an alert', async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday);
      await s.tab('Табло').click();
      const { text } = await captureDownload(page, () => s.button('Скачать напоминание').click());
      const ics = readIcs(text, 60);
      expect(ics).toEqual(expect.objectContaining({ version: '2.0', events: 1, dtstampUtc: true, floating: true }));
      expect(ics.uid).toMatch(/@okoshki\.space$/);
      expect(ics.next).toHaveLength(52);
      expect(ics.next.slice(0, 2)).toEqual(['2027-01-02T20:00:00', '2027-01-09T20:00:00']);
      expect(ics.next.at(-1)).toBe('2027-12-25T20:00:00');
      expect(ics.alarm).toEqual({ action: 'DISPLAY', trigger: 'PT0S', description: 'Офлайн-субботы' });
      // Б-50 (fixed on the stand in 030179d): lines folded at 75 octets, CRLF at the end
      expect(icsLineProblems(text)).toEqual([]);
    });

    test('remembers a custom time', async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday);
      await s.tab('Табло').click();
      const t = s.app.getByLabel('Во сколько напоминать');
      await t.fill('21:45'); // fill() fires input + change
      const { text } = await captureDownload(page, () => s.button('Скачать напоминание').click());
      expect(field(text, 'DTSTART')).toBe('20270102T214500');
      await s.reload();
      await s.tab('Табло').click();
      await expect(s.app.getByLabel('Во сколько напоминать')).toHaveValue('21:45');
    });

    test('an emptied field falls back to the saved time', async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday);
      await s.tab('Табло').click();
      const t = s.app.getByLabel('Во сколько напоминать');
      await t.fill('07:30');
      await t.fill('');
      const { text } = await captureDownload(page, () => s.button('Скачать напоминание').click());
      expect(field(text, 'DTSTART')).toBe('20270102T073000');
    });

    test('a morning time and a late-evening time both land on Saturday 2 January', async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday);
      await s.tab('Табло').click();
      const t = s.app.getByLabel('Во сколько напоминать');
      for (const [v, want] of [['00:05', '20270102T000500'], ['23:59', '20270102T235900']]) {
        await t.fill(v);
        const { text } = await captureDownload(page, () => s.button('Скачать напоминание').click());
        expect(field(text, 'DTSTART'), v).toBe(want);
      }
    });

    test('English: «Remind me at» and an English summary', async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday, { lang: 'en' });
      await s.tab('Board').click();
      await expect(s.app.getByLabel('Remind me at')).toHaveValue('20:00');
      const { text } = await captureDownload(page, () => s.button('Download the reminder').click());
      expect(field(text, 'SUMMARY')).toBe('Offline Saturday: how did the day go?' /* 9934bee */);
    });

    test('the backup and reminder block also opens the guide', async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday);
      await s.tab('Табло').click();
      await s.app.locator('[data-act="how"]').click();
      await expect(s.guideDialog).toBeVisible();
    });
  });
});

/**
 * The board opens on the current flight (site 915fb0e) and its clock says «Сейчас» (dfe4269), Dasha 10 Dec 2026:
 * folded, it shows the five flights before the current one, the current one (.br.cur) and four after (as many as
 * there are at the ends of the year); «Все 52 рейса» unfolds it with the current flight near the middle of the screen,
 * «Свернуть» folds it and brings its top back on screen. The current flight is the one open now, else the next, and
 * flight 52 after the last.
 */
test.describe('Офлайн-субботы · the board around the current flight @e2e', () => {
  test.use({ reducedMotion: 'reduce' });
  const flightNo = (n: number) => `Рейс ${String(n).padStart(2, '0')}`;
  const shown = (s: Awaited<ReturnType<typeof openStarted>>) => s.app.locator('.br > span:nth-child(2)').allTextContents();
  const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => flightNo(a + i));
  const dec31of2027 = standHours(1, 1, 12) + 364 * 24;

  for (const [when, hours, cur, first, last] of [
    ['the first Saturday', T.firstSaturday, 1, 1, 5],
    ['the Saturday of flight 39 (25 September)', standHours(9, 25, 12), 39, 34, 43],
    ['a Monday between flights 39 and 40', standHours(9, 27, 12), 40, 35, 44],
    ['31 December 2027, after the last flight', dec31of2027, 52, 47, 52],
  ] as const)
    test(`folded on ${when}: flights ${first}–${last}, ${cur} highlighted`, async ({ page }) => {
      const s = await openStarted(page, hours);
      await s.tab('Табло').click();
      expect(await shown(s)).toEqual(range(first, last));
      await expect(s.app.locator('.br.cur')).toHaveCount(1);
      await expect(s.app.locator('.br.cur > span:nth-child(2)')).toHaveText(flightNo(cur));
    });

  test('«Все 52 рейса» unfolds with the current flight near the middle of the screen; «Свернуть» brings the board back', async ({ page }) => {
    const s = await openStarted(page, standHours(9, 25, 12)); // flight 39
    await s.tab('Табло').click();
    await s.button('Все 52 рейса').click();
    await expect(s.app.locator('.br')).toHaveCount(52);
    const vh = page.viewportSize()!.height;
    await expect.poll(async () => {
      const r = (await s.app.locator('.br.cur').boundingBox())!;
      return r.y >= 0 && r.y + r.height <= vh && Math.abs(r.y + r.height / 2 - vh / 2) <= vh * 0.25;
    }, { message: 'flight 39 is on screen, near the middle' }).toBe(true);
    await s.button('Свернуть').click();
    await expect(s.app.locator('.br')).toHaveCount(10);
    await expect.poll(async () => {
      const r = (await s.app.locator('.board').boundingBox())!;
      return r.y >= -1 && r.y < vh;
    }, { message: 'the top of the board is on screen' }).toBe(true);
  });

  for (const [lang, word, tab] of [['ru', 'Сейчас', 'Табло'], ['en', 'Now', 'Board']] as const)
    test(`${lang.toUpperCase()}: the board’s clock says «${word} HH:MM», the stand’s time`, async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday, { lang });
      await s.tab(tab).click();
      await expect(s.app.locator('.board > .row > span').nth(1)).toHaveText(`${word} 10:00`);
      await s.addHours(3);
      await s.tab(tab).click();
      await expect(s.app.locator('.board > .row > span').nth(1)).toHaveText(`${word} 13:00`);
    });
});

