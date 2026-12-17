import { test, expect } from '../../src/fixtures/test';
import { axeViolations } from '../../src/utils/a11y';
import { horizontalOverflow } from '../../src/utils/layout';
import { openStarted, standHours, T } from './helpers';

/** «Багаж»: everything you wanted to look up online is checked in on Saturday and claimed on Sunday. */
test.describe('Офлайн-субботы · baggage @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  const checkIn = async (s: Awaited<ReturnType<typeof openStarted>>, text: string) => {
    await s.app.getByRole('textbox', { name: 'Сдать в багаж' }).fill(text);
    await s.button('Сдать').click();
  };

  test('items checked in during the flight count on the pass and the tab', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await checkIn(s, 'рецепт хлеба');
    await expect(s.tab(/Багаж/)).toHaveText('Багаж1');
    await expect(s.passValue('Багаж')).toHaveText('1 место');
    await checkIn(s, 'счёт матча');
    await expect(s.passValue('Багаж')).toHaveText('2 места');
    for (const t of ['a', 'b', 'c']) await checkIn(s, t);
    await expect(s.passValue('Багаж')).toHaveText('5 мест');
  });

  test('an empty item is not checked in', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await checkIn(s, '   ');
    await expect(s.passValue('Багаж')).toHaveText('0 мест');
  });

  test('Enter in the field checks the item in', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    const box = s.app.getByRole('textbox', { name: 'Сдать в багаж' });
    await box.fill('через Enter');
    await box.press('Enter');
    await expect(s.passValue('Багаж')).toHaveText('1 место');
  });

  test('on Saturday the baggage tab only accepts items', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.tab(/Багаж/).click();
    await expect(s.app.getByRole('heading', { name: 'Багаж', exact: true, level: 2 })).toBeVisible();
    await expect(s.app).toContainText('Сегодня только сдаём. Выдача в воскресенье, на ленте и с галочками.');
    await expect(s.app).toContainText('Багажа пока нет.');
  });

  test('at 4:00 on Saturday the tab is in check-in mode', async ({ page }) => {
    const s = await openStarted(page, standHours(1, 2, 4));
    await s.tab(/Багаж/).click();
    await expect(s.app.getByRole('heading', { name: 'Багаж', exact: true, level: 2 })).toBeVisible();
  });

  // Check-in runs from the moment a flight opens (Saturday 00:00, the first one too since Б-65, 17 Dec 2026) to the end
  // of its Saturday; the claim screen comes only after that (fixed 8 Dec 2026).
  for (const [when, hours] of [
    ['on Saturday 2 January at 0:00 (the first flight, Б-65)', standHours(1, 2, 0)],
    ['on Saturday at 0:00 (boarding opens at midnight)', standHours(1, 9, 0)],
    ['on Saturday at 1:00', standHours(1, 9, 1)],
    ['on Saturday at 23:00', standHours(1, 9, 23)],
  ] as const) {
    test(`${when} the tab accepts items and offers no claim checkboxes (fixed 8 Dec 2026)`, async ({ page }) => {
      const s = await openStarted(page, hours);
      await s.tab(/Багаж/).click();
      await checkIn(s, 'рецепт');
      await expect(s.app.getByRole('heading', { name: 'Багаж', exact: true, level: 2 })).toBeVisible({ timeout: 2000 });
      await expect(s.app.locator('.ltag input[type=checkbox]')).toHaveCount(0);
      await expect(s.app.getByRole('button', { name: 'Убрать полученное' })).toHaveCount(0);
    });
  }

  test('at midnight after Saturday the tab turns into baggage claim', async ({ page }) => {
    const s = await openStarted(page, standHours(1, 9, 23));
    await s.tab(/Багаж/).click();
    await checkIn(s, 'рецепт');
    await s.pressStand(s.plus3h); // Sunday 2:00
    await s.tab(/Багаж/).click();
    await expect(s.app.getByRole('heading', { name: 'Выдача багажа', exact: true, level: 2 })).toBeVisible();
    await expect(s.app.locator('.ltag input[type=checkbox]')).toHaveCount(1);
  });

  test('Б-65: on Friday 1 January nothing can be checked in yet; on Saturday 2 January it can', async ({ page }) => {
    const s = await openStarted(page, standHours(1, 1, 23));
    await s.tab(/Багаж/).click();
    await expect(s.app.getByRole('textbox', { name: 'Сдать в багаж' })).toHaveCount(0);
    await s.pressStand(s.plus3h); // Saturday 2 January, 2:00
    await s.tab(/Багаж/).click();
    await expect(s.app.getByRole('textbox', { name: 'Сдать в багаж' })).toBeVisible();
  });

  test('after Monday 4:00 the flight is closed: claim only, nothing new can be checked in', async ({ page }) => {
    const s = await openStarted(page, T.afterFirstClosed);
    await s.tab(/Багаж/).click();
    await expect(s.app.getByRole('heading', { name: 'Выдача багажа', exact: true, level: 2 })).toBeVisible();
    await expect(s.app.getByRole('textbox', { name: 'Сдать в багаж' })).toHaveCount(0);
  });

  test('items show their flight number and date', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await checkIn(s, 'узнать погоду');
    await s.tab(/Багаж/).click();
    await expect(s.app.locator('.ltag')).toContainText('узнать погоду');
    await expect(s.app.locator('.ltag small')).toHaveText('Рейс 01 · 2 янв');
  });

  test('a single item can be removed with ×', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await checkIn(s, 'лишнее');
    await s.tab(/Багаж/).click();
    await s.button('Убрать «лишнее»').click();
    await expect(s.app).toContainText('Багажа пока нет.');
  });

  test.describe('on Sunday', () => {
    test('items are claimed with checkboxes', async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday);
      await s.button('Взлёт').click();
      await checkIn(s, 'первое');
      await checkIn(s, 'второе');
      await s.addHours(24);
      await s.tab(/Багаж/).click();
      await expect(s.app.getByRole('heading', { name: 'Выдача багажа' })).toBeVisible();
      await expect(s.app).toContainText('Всё, что ждало интернета. Отмечай, что уже получено.');
      const boxes = s.app.getByRole('checkbox', { name: 'Получено' });
      await expect(boxes).toHaveCount(2);
      await boxes.first().check();
      await expect(boxes.first()).toBeChecked();
      await expect(s.app.locator('.ltag.done')).toHaveCount(1);
    });

    test('«Убрать полученное» removes only claimed items', async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday);
      await s.button('Взлёт').click();
      await checkIn(s, 'получено');
      await checkIn(s, 'ещё ждёт');
      await s.addHours(24);
      await s.tab(/Багаж/).click();
      await s.app.getByRole('checkbox', { name: 'Получено' }).first().check();
      await s.button('Убрать полученное').click();
      await expect(s.app.locator('.ltag')).toHaveCount(1);
      await expect(s.app.locator('.ltag')).toContainText('ещё ждёт');
    });

    test('«Убрать весь багаж» asks first', async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday);
      await s.button('Взлёт').click();
      await checkIn(s, 'раз');
      await checkIn(s, 'два');
      await s.addHours(24);
      await s.tab(/Багаж/).click();
      await s.button('Убрать весь багаж').click();
      await expect(s.app).toContainText('Точно убрать всё?');
      await expect(s.app.locator('.ltag')).toHaveCount(2);
      await s.button(/Точно убрать всё|Убрать весь багаж/).last().click();
      await expect(s.app).toContainText('Багажа пока нет.');
    });
  });

  test('baggage survives a reload', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await checkIn(s, 'не потеряется');
    await s.reload();
    await s.tab(/Багаж/).click();
    await expect(s.app.locator('.ltag')).toContainText('не потеряется');
  });

  test('item text is shown as plain text (no HTML injection)', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await checkIn(s, '<b>жирный</b><img src=x onerror=alert(1)>');
    await s.tab(/Багаж/).click();
    await expect(s.app.locator('.ltag span').first()).toContainText('<b>жирный</b><img src=x onerror=alert(1)>');
    await expect(s.app.locator('.ltag b')).toHaveCount(0);
    await expect(s.app.locator('.ltag img')).toHaveCount(0);
  });

  test('a very long item wraps and does not widen the page', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.tab(/Багаж/).click();
    await checkIn(s, 'найти-рецепт-хлеба-на-закваске-с-семечками-и-узнать-когда-открывается-рынок-'.repeat(3));
    await expect(s.app.locator('.ltag')).toHaveCount(1);
    expect(await horizontalOverflow(page)).toEqual([]);
  });

  test('check-in (Saturday) and claim (Sunday) screens have no serious WCAG violations @a11y', async ({ page }, testInfo) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.tab(/Багаж/).click();
    await checkIn(s, 'рецепт');
    expect(await axeViolations(page, testInfo, { known: 'subboty', include: '#app' }), 'Saturday').toEqual([]);
    await s.addHours(24);
    await s.tab(/Багаж/).click();
    expect(await axeViolations(page, testInfo, { known: 'subboty', include: '#app' }), 'Sunday').toEqual([]);
  });
});
