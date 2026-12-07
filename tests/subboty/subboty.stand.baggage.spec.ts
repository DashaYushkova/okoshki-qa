import { test, expect } from '../../src/fixtures/test';
import { openStarted, T } from './helpers';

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
    await expect(s.app.getByRole('heading', { name: 'Багаж', level: 2 })).toBeVisible();
    await expect(s.app).toContainText('Сегодня только сдаём. Выдача в воскресенье, на ленте и с галочками.');
    await expect(s.app).toContainText('Багажа пока нет.');
  });

  test('items show their flight number and date', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await checkIn(s, 'узнать погоду');
    await s.tab(/Багаж/).click();
    await expect(s.app.locator('.ltag')).toContainText('узнать погоду');
    await expect(s.app.locator('.ltag small')).toHaveText('OS 001 · 2 янв');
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
});
