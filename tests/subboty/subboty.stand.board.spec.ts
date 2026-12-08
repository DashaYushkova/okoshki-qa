import { test, expect } from '../../src/fixtures/test';
import { captureDownload } from '../../src/utils/files';
import { readStorage } from '../../src/utils/storage';
import { landedFlights, openStand, openStarted, T } from './helpers';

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

    test('known issue: restoring an older backup does not wipe flights logged after it', async ({ page }) => {
      test.fail(true, 'the backup replaces the whole year without asking, so flights logged since the backup are lost («Год с собой» and «Итоги» merge instead)');
      page.on('dialog', (d) => d.dismiss()); // a confirmation, if one is added, is answered "no"
      const s = await openStand(page, T.secondSaturday + 48, { state: landedFlights(2) });
      await s.tab('Табло').click();
      const older = { app: 'subboty', v: 1, saved: '2027-01-04', data: { ...landedFlights(1), tab: 'year' } };
      await s.app.locator('#fImp').setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(older)) });
      await page.waitForTimeout(800); // the file is read, and a confirmation (if any) answered
      await expect(s.app.getByRole('button', { name: /09\.01 Рейс 02 ПРИБЫЛ/i })).toBeVisible({ timeout: 2000 });
      expect((await readStorage<{ e?: Record<string, { done?: boolean }> }>(page, 'subboty-2027', { stand: true }))?.e?.['1']?.done).toBe(true);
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
    const field = (ics: string, k: string) => new RegExp(`^${k}[:;](.*)$`, 'm').exec(ics)?.[1];

    test('downloads a weekly Saturday reminder for 2027 at 20:00 by default', async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday);
      await s.tab('Табло').click();
      await expect(s.app.getByLabel('Во сколько напоминать')).toHaveValue('20:00');
      const { name, text } = await captureDownload(page, () => s.button('Скачать напоминание').click());
      expect(name).toBe('subboty.ics');
      expect(field(text, 'DTSTART')).toBe('20270102T200000');
      expect(field(text, 'RRULE')).toBe('FREQ=WEEKLY;BYDAY=SA;UNTIL=20271226T000000');
      expect(field(text, 'SUMMARY')).toBe('Бортовой журнал: как прошла офлайн-суббота?');
      expect(text.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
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
      expect(field(text, 'SUMMARY')).toBe('Logbook: how was your offline Saturday?');
    });

    test('the backup and reminder block also opens the guide', async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday);
      await s.tab('Табло').click();
      await s.app.locator('[data-act="how"]').click();
      await expect(s.guideDialog).toBeVisible();
    });
  });
});
