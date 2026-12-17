import { test, expect } from '../../src/fixtures/test';
import { readStorage } from '../../src/utils/storage';
import { flyAndLand, standHours, openStand, openStarted, T, backToFlight, cancelTakeOff } from './helpers';

/** A Saturday as a flight: boarding pass, take-off when the internet goes off, landing in the evening. */
test.describe('Офлайн-субботы · a flight @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the cover explains the idea and offers a boarding pass', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve);
    await expect(s.h1).toHaveText('Офлайн-субботы');
    await expect(s.app.getByRole('heading', { level: 2 })).toHaveText('52 рейса без сети');
    await expect(s.app).toContainText('Первый рейс — 2 января');
    await expect(s.button('Получить посадочный талон')).toBeVisible();
    await expect(s.tabs).toHaveCount(0);
  });

  test('getting a pass reveals the three tabs', async ({ page }) => {
    const s = await openStarted(page, T.newYearsEve);
    await expect(s.app.getByRole('tab')).toHaveText(['Рейс', 'Багаж', 'Табло']);
    await expect(s.tab('Рейс')).toHaveAttribute('aria-selected', 'true');
    expect((await readStorage<{ started: boolean; first: number }>(page, 'subboty-2027', { stand: true }))!.started).toBe(true);
  });

  test('before boarding the pass shows «Рейс 01» on 2 January and a countdown', async ({ page }) => {
    const s = await openStarted(page, T.newYearsEve);
    await expect(s.app).toContainText('Следующий рейс через 2 дня'); // to 2 January since Б-65 (3276734)
    await expect(s.app).toContainText('Рейс 01');
    await expect(s.app).toContainText('2 янв');
    await expect(s.button('Взлёт')).toHaveCount(0);
  });

  // Б-65 (stand 3276734, Dasha 17 Dec 2026, 15:28): every flight opens on its Saturday at 00:00, the first one too (it
  // opened a day early, on Friday 1 January); the counter and the porthole count to 2 January
  test('Б-65: on Friday 1 January the first flight is still closed, and opens on Saturday 2 January at 0:00', async ({ page }) => {
    const s = await openStarted(page, standHours(1, 1, 23));
    await expect(s.button('Взлёт')).toHaveCount(0);
    await expect(s.app).toContainText('Следующий рейс через 1 день');
    await expect(s.app).not.toContainText('Посадка на первый рейс уже открыта');
    await s.pressStand(s.plus3h); // Saturday 2 January, 2:00
    await expect(s.standNow).toHaveText('Сб, 2 января 2027 · 02:00');
    await expect(s.button('Взлёт')).toBeVisible();
  });

  for (const [when, hours, ru, en] of [
    ['17 December', standHours(12, 17, 12), 'Следующий рейс через 16 дней', 'Next flight in 16 days'],
    ['30 December', standHours(12, 30, 12), 'Следующий рейс через 3 дня', 'Next flight in 3 days'],
    ['31 December', standHours(12, 31, 12), 'Следующий рейс через 2 дня', 'Next flight in 2 days'],
    ['1 January', standHours(1, 1, 12), 'Следующий рейс через 1 день', 'Next flight in 1 day'],
    ['an ordinary Friday, 8 January', standHours(1, 8, 12), 'Следующий рейс через 1 день', 'Next flight in 1 day'],
  ] as const)
    test(`Б-65: on ${when} the counter says «${ru}», and in English "${en}"`, async ({ page }) => {
      const s = await openStarted(page, hours);
      await expect(s.app).toContainText(ru);
      await s.langButton('en').click();
      await expect(s.app).toContainText(en);
    });

  test('Б-65: before the first flight the porthole says boarding is on 2 January, RU and EN', async ({ page }) => {
    const s = await openStarted(page, standHours(12, 30, 12));
    await expect(page.locator('#port'), 'the porthole (aria-hidden, the text is on its shade)').toContainText(/Посадка\s+на\s+первый\s+рейс\s*2\s+января/);
    await s.langButton('en').click();
    await expect(page.locator('#port')).toContainText(/Boarding\s+for\s+the\s+first\s+flight\s*January\s+2/);
  });

  test('the second Saturday is «Рейс 02»', async ({ page }) => {
    const s = await openStarted(page, T.secondSaturday);
    await expect(s.app).toContainText('Сегодня рейс без сети');
    await expect(s.app).toContainText('Рейс 02');
    await expect(s.app).toContainText('9 янв');
  });

  test('take-off stamps the time and starts the in-flight timer', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await expect(s.passTime('Взлёт: 10:00')).toBeVisible();
    await expect(s.app).toContainText('В полёте 0 ч 00 мин');
    await s.addHours(3);
    await expect(s.app).toContainText('В полёте 3 ч 00 мин');
    await expect(s.passValue('Без сети')).toHaveText('3 ч 00');
  });

  test('take-off can be cancelled', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await cancelTakeOff(s);
    await expect(s.button('Взлёт')).toBeVisible();
    await expect(s.passTime('Взлёт: —')).toBeVisible();
  });

  test('landing stamps the time and computes the offline duration', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(6);
    await s.button('Посадка').click();
    await expect(s.passTime('Посадка: 16:00')).toBeVisible();
    await expect(s.passValue('Без сети')).toHaveText('6 ч 00');
    await expect(s.button('Поднять шторку')).toBeVisible();
  });

  test('«Ещё в полёте?» undoes the landing', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.button('Посадка').click();
    await backToFlight(s);
    await expect(s.button('Посадка', true)).toBeVisible();
    await expect(s.passTime('Посадка: —')).toBeVisible();
  });

  test('take-off time can be corrected on the pass', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(3);
    await s.editTime('Взлёт: 10:00');
    const input = s.app.locator('input[data-time="t1"]');
    await input.fill('08:30'); // fill() fires input + change
    await expect(s.passTime('Взлёт: 08:30')).toBeVisible();
    await expect(s.app).toContainText('В полёте 4 ч 30 мин');
  });

  test('a cancelled take-off stays cancelled after a reload', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await cancelTakeOff(s);
    await s.reload();
    await s.closeGuide();
    await expect(s.button('Взлёт')).toBeVisible();
    await expect(s.passTime('Взлёт: —')).toBeVisible();
  });

  test('after a cancelled take-off, the next take-off stamps the new time', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await cancelTakeOff(s);
    await s.addHours(3);
    await s.button('Взлёт').click();
    await expect(s.passTime('Взлёт: 13:00')).toBeVisible();
    await expect(s.app).toContainText('В полёте 0 ч 00 мин');
  });

  test('«Ещё в полёте?» survives a reload, and the next landing counts from the first take-off', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(3);
    await s.button('Посадка').click();
    await backToFlight(s);
    await s.reload();
    await s.closeGuide();
    await expect(s.button('Посадка', true)).toBeVisible();
    await expect(s.passTime('Взлёт: 10:00')).toBeVisible();
    await s.addHours(3);
    await s.button('Посадка').click();
    await expect(s.passTime('Посадка: 16:00')).toBeVisible();
    await expect(s.passValue('Без сети')).toHaveText('6 ч 00');
  });

  test('the landing time can be corrected on the pass', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(6);
    await s.button('Посадка').click();
    await s.editTime('Посадка: 16:00');
    await s.app.locator('input[data-time="t2"]').fill('18:15');
    await expect(s.passTime('Посадка: 18:15')).toBeVisible();
    await expect(s.passValue('Без сети')).toHaveText('8 ч 15');
  });

  test('a landing corrected to after midnight counts into Sunday', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(3);
    await s.button('Посадка').click();
    await s.editTime('Посадка: 13:00');
    await s.app.locator('input[data-time="t2"]').fill('01:00');
    await expect(s.passValue('Без сети')).toHaveText('15 ч 00');
  });

  test('a take-off corrected to after the landing never gives a negative time', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(3);
    await s.button('Посадка').click();
    await s.editTime('Взлёт: 10:00');
    await s.app.locator('input[data-time="t1"]').fill('14:00');
    await expect(s.passValue('Без сети')).toHaveText('0 ч 00');
    await s.tab('Табло').click();
    await expect(s.app).not.toContainText(/-\d+ ч/);
  });

  test('a landing after midnight still counts the whole flight', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(15); // 01:00 on Sunday
    await s.button('Посадка').click();
    await expect(s.passValue('Без сети')).toHaveText('15 ч 00');
  });

  test('the logbook opens behind the raised shade', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    await expect(s.app.locator('.lbl')).toHaveText('Бортовой журнал · Момент');
    await expect(s.app.locator('#ta')).toHaveAttribute('placeholder', 'Пара слов в журнал');
    await expect(s.button('Закрыть')).toBeVisible();
    await expect(s.app.locator('.dots i')).toHaveCount(10);
    await expect(s.app.locator('.dots i.on')).toHaveCount(1);
  });

  // Since 8 Dec 2026 a flight with take-off and landing counts as landed even if the logbook stays empty:
  // the person really was offline that day. A flight that took off and never landed stays cancelled.
  test('a landed flight with an empty logbook is «ПРИБЫЛ» and counts its hours', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(6); // the stand moves in 3-hour steps
    await s.button('Посадка').click();
    await s.addHours(42); // Monday 10:00, the window is closed and nothing was written
    await s.tab('Табло').click();
    await expect(s.app.getByRole('button', { name: /02\.01 Рейс 01 ПРИБЫЛ/i })).toBeVisible();
    await expect(s.app.locator('.figs')).toContainText('6 чНалёт без сети');
    await expect(s.app.locator('.figs')).toContainText('1 из 1');
    await expect(s.app.locator('.figs')).toContainText('6 чСамый долгий рейс');
    await expect(s.app).toContainText('Мои посадочные талоны · 1');
    // its card: the pass with the stamp and the times, and an empty logbook
    await s.app.getByRole('button', { name: /02\.01 Рейс 01 ПРИБЫЛ/i }).click();
    const card = page.getByRole('dialog', { name: 'Рейс 01' });
    await expect(card.locator('.stamp').first()).toHaveText('ПРИБЫЛ');
    await expect(card).toContainText('10:00');
    await expect(card).toContainText('16:00');
    await expect(card.locator('.ans div')).toHaveCount(0);
  });

  test('after landing the logbook can still be filled in until the end of Sunday', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(6);
    await s.button('Посадка').click();
    await s.addHours(24); // Sunday 16:00
    await s.tab('Рейс').click();
    await s.button(/Поднять шторку/).click();
    await expect(s.app.locator('#ta')).toBeVisible();
  });

  test('a landed flight shows «ПРИБЫЛ» on the Board right after landing, logbook or not', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(3);
    await s.button('Посадка').click();
    await s.tab('Табло').click();
    await expect(s.app.getByRole('button', { name: /02\.01 Рейс 01 ПРИБЫЛ/i })).toBeVisible();
  });

  test('a flight that took off and never landed stays cancelled, without hours', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(48); // Monday 10:00
    await s.tab('Табло').click();
    await expect(s.app.getByRole('button', { name: /02\.01 Рейс 01 ОТМЕНЁН/i })).toBeVisible();
    await expect(s.app.locator('.figs')).toContainText('0 из 1');
    await expect(s.app.locator('.figs')).toContainText('Рейсов, отменено 1');
  });

  test('«Ещё в полёте?» after landing takes «ПРИБЫЛ» back', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(3);
    await s.button('Посадка').click();
    await backToFlight(s);
    await s.tab('Табло').click();
    await expect(s.app.getByRole('button', { name: /02\.01 Рейс 01 В ПОЛЁТЕ/i })).toBeVisible();
  });

  // site 0ffbbb3 (stand only, Dasha 9 Dec 2026): the count starts with the first flight that really took off, not with
  // the boarding pass. Saturdays before it show «—» on the Board and are left out of «N из M» and «Рейсов, отменено».
  test('a Saturday skipped before any take-off shows «—» and is not counted (0ffbbb3)', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.addHours(42); // Saturday 10:00 → Monday 04:00, when the window closes
    await s.tab('Табло').click();
    await expect(s.app.getByRole('button', { name: /^02\.01\s*Рейс 01\s*—/ })).toBeVisible();
    await expect(s.app.getByRole('button', { name: /02\.01 Рейс 01 ОТМЕНЁН/i })).toHaveCount(0);
    await expect(s.app.locator('.figs')).toContainText('0 из 0');
    await expect(s.app.locator('.figs')).toContainText('Рейсов, отменено 0');
  });

  test('…its flight card says it was before the calendar started (0ffbbb3)', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.addHours(42);
    await s.tab('Табло').click();
    await s.app.getByRole('button', { name: /^02\.01\s*Рейс 01/ }).click();
    await expect(page.getByRole('dialog')).toContainText(/Этот\s+рейс\s+был\s+до\s+начала\s+календаря\./);
  });

  test('from the first take-off on, a skipped Saturday is cancelled and counted; earlier ones stay «—» (0ffbbb3)', async ({ page }) => {
    const s = await openStarted(page, T.secondSaturday); // flight 01 skipped
    await s.button('Взлёт').click();
    await s.addHours(3);
    await s.button('Посадка').click();
    await s.addHours(7 * 24 + 42); // flight 03 (16 January) skipped too → Monday 18 January, 07:00
    await s.tab('Табло').click();
    await expect(s.app.getByRole('button', { name: /^02\.01\s*Рейс 01\s*—/ })).toBeVisible();
    await expect(s.app.getByRole('button', { name: /09\.01 Рейс 02 ПРИБЫЛ/i })).toBeVisible();
    await expect(s.app.getByRole('button', { name: /16\.01 Рейс 03 ОТМЕНЁН/i })).toBeVisible();
    await expect(s.app.locator('.figs')).toContainText('1 из 2');
    await expect(s.app.locator('.figs')).toContainText('Рейсов, отменено 1');
  });

  test('«Отменить взлёт» on the first flight moves the start back: no take-off left, nothing counted (0ffbbb3)', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await cancelTakeOff(s);
    await s.addHours(42); // Monday 04:00
    await s.tab('Табло').click();
    await expect(s.app.getByRole('button', { name: /^02\.01\s*Рейс 01\s*—/ })).toBeVisible();
    await expect(s.app.locator('.figs')).toContainText('0 из 0');
    await expect(s.app.locator('.figs')).toContainText('Рейсов, отменено 0');
  });

  // audit item 3 (118ffe6, 0ffbbb3): a landing taken back and the take-off cancelled leave nothing behind
  test('after a landing, «Ещё в полёте?» and «Отменить взлёт» leave no «ПРИБЫЛ», no hours and no pass', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(6);
    await s.button('Посадка').click();
    await expect(s.passValue('Без сети')).toHaveText('6 ч 00');
    await backToFlight(s);
    await cancelTakeOff(s);
    await expect(s.passTime('Взлёт: —')).toBeVisible();
    await s.addHours(42); // Monday 4 January, 16:00
    await s.tab('Табло').click();
    await expect(s.app.getByRole('button', { name: /^02\.01\s*Рейс 01\s*—/ })).toBeVisible();
    await expect(s.app.getByRole('button', { name: /Рейс 01 ПРИБЫЛ/i })).toHaveCount(0);
    await expect(s.app.locator('.figs')).toContainText('0 из 0');
    await expect(s.app.locator('.figs')).toContainText('Рейсов, отменено 0');
    await expect(s.app.locator('.figs')).not.toContainText('6 ч');
    await expect(s.app).not.toContainText('Мои посадочные талоны · 1');
  });

  test('after «Отменить взлёт» on flight 01 the count starts with flight 02, the first that really took off', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await cancelTakeOff(s);
    await s.addHours(7 * 24); // Saturday 9 January, 10:00: flight 02
    await s.button('Взлёт').click();
    await s.addHours(3);
    await s.button('Посадка').click();
    await s.addHours(42); // Monday 11 January
    await s.tab('Табло').click();
    await expect(s.app.getByRole('button', { name: /^02\.01\s*Рейс 01\s*—/ })).toBeVisible();
    await expect(s.app.getByRole('button', { name: /09\.01 Рейс 02 ПРИБЫЛ/i })).toBeVisible();
    await expect(s.app.locator('.figs')).toContainText('1 из 1');
    await expect(s.app.locator('.figs')).toContainText('Рейсов, отменено 0');
    await expect(s.app.locator('.figs')).toContainText('3 чНалёт без сети');
  });
});

/** The end of the year: flight 52 on 25 December 2027, then nothing left to board. */
test.describe('Офлайн-субботы · the last flight of the year @e2e', () => {
  test.use({ reducedMotion: 'reduce' });
  const DAY = 24;
  const lastSaturday = standHours(1, 1, 10) + 358 * DAY; // Saturday 25 December 2027, 10:00
  const afterLastClosed = standHours(1, 1, 6) + 360 * DAY; // Monday 27 December 2027, 6:00

  test('on 25 December 2027 the open flight is «Рейс 52»', async ({ page }) => {
    const s = await openStarted(page, lastSaturday);
    await expect(s.app.locator('.ph .fl').first()).toContainText('Рейс 52');
    await expect(s.button('Взлёт')).toBeVisible();
  });

  test('after the last flight closes the Saturday tab says all flights are behind you', async ({ page }) => {
    const s = await openStarted(page, afterLastClosed);
    await expect(s.app.getByRole('heading', { name: 'Все рейсы года позади' })).toBeVisible();
    await expect(s.button('Взлёт')).toHaveCount(0);
  });

  test('…and in English', async ({ page }) => {
    const s = await openStarted(page, afterLastClosed, { lang: 'en' });
    await expect(s.app.getByRole('heading', { name: 'All flights of the year are behind you' })).toBeVisible();
  });
});

/** The stand's own time panel (test tooling, not the calendar). */
test.describe('Офлайн-субботы · stand time panel @e2e', () => {
  test.use({ reducedMotion: 'reduce' });
  const SAT_9_JAN = 'Сб, 9 января 2027 · 10:00';

  test('the panel shows the stand time and +3 часа / +1 день move it', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve);
    await expect(s.standNow).toHaveText('Чт, 31 декабря 2026 · 20:00');
    await s.pressStand(s.plus3h);
    await expect(s.standNow).toHaveText('Чт, 31 декабря 2026 · 23:00');
    await s.pressStand(s.plusDay);
    await expect(s.standNow).toHaveText('Пт, 1 января 2027 · 23:00');
  });

  for (const [from, hours] of [['Saturday 2 January, noon', standHours(1, 2, 12)], ['Sunday 3 January', T.firstSunday], ['Monday 4 January', T.afterFirstClosed]] as const) {
    test(`«Суббота →» from ${from} goes to 10:00 on Saturday 9 January`, async ({ page }) => {
      const s = await openStand(page, hours);
      await s.pressStand(s.toSaturday);
      await expect(s.standNow).toHaveText(SAT_9_JAN);
    });
  }

  // Fixed 8 Dec 2026: «Суббота →» walks the 10:00 of each boarding day; since Б-65 (3276734, 17 Dec 2026) the first flight
  // opens on Saturday 2 January too, so there is no Friday stop any more: 31 Dec → Sat 2 Jan → Sat 9 Jan → …
  test('«Суббота →» walks the boarding days: 31 Dec → Sat 2 Jan → Sat 9 Jan → Sat 16 Jan', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve);
    for (const want of ['Сб, 2 января 2027 · 10:00', SAT_9_JAN, 'Сб, 16 января 2027 · 10:00']) {
      await s.pressStand(s.toSaturday);
      await expect(s.standNow).toHaveText(want);
    }
  });

  test('«Суббота →» from Friday 1 January, noon goes to 10:00 on Saturday 2 January', async ({ page }) => {
    const s = await openStand(page, standHours(1, 1, 12));
    await s.pressStand(s.toSaturday);
    await expect(s.standNow).toHaveText('Сб, 2 января 2027 · 10:00');
  });

  test('«Суббота →» from Saturday 9 January at 8:00 goes to 10:00 the same day', async ({ page }) => {
    const s = await openStand(page, standHours(1, 9, 8));
    await s.pressStand(s.toSaturday);
    await expect(s.standNow).toHaveText(SAT_9_JAN);
  });
});
