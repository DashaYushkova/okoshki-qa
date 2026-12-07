import { test, expect } from '../../src/fixtures/test';
import { readStorage } from '../../src/utils/storage';
import { flyAndLand, openStarted, T } from './helpers';

type State = { e: Record<number, { a: Record<string, string>; pull: string[]; rate: number; done: boolean }> };
const QUESTIONS = ['Момент', 'Легко', 'Сложно', 'Не получилось', 'Иначе', 'Скука', 'Тяга', 'Без сети лучше'];

/** The evening logbook: eight questions, a surprise envelope and a rating. */
test.describe('Офлайн-субботы · logbook @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('walks through the questions in order with a progress bar', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (const [i, q] of QUESTIONS.entries()) {
      await expect(s.app.locator('.lbl')).toHaveText(`Бортовой журнал · ${q}`);
      await expect(s.app.locator('.dots i.on')).toHaveCount(i + 1);
      await s.button('Дальше').click();
    }
    await expect(s.app.locator('.pocket .tag, .tag').first()).toHaveText('Сюрприз');
  });

  test('every text answer is kept and shown in the finished log', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (const q of QUESTIONS) {
      await s.app.locator('#ta').fill(`ответ: ${q}`);
      await s.button('Дальше').click();
    }
    await s.button('Достать конверт').last().click();
    await s.app.locator('#ta').fill('ответ на сюрприз');
    await s.button('Дальше').click();
    await s.app.locator('.rate button', { hasText: '4' }).click();
    await s.button('Записать в журнал').click();
    await expect(s.app.getByRole('heading', { name: 'Рейс завершён' })).toBeVisible();
    for (const q of QUESTIONS) await expect(s.app.locator('.ans')).toContainText(`ответ: ${q}`);
    await expect(s.app.locator('.ans')).toContainText('ответ на сюрприз');
    await expect(s.app.locator('.ans')).toContainText('4 / 5');
    await expect(s.app.locator('.stamp').first()).toHaveText('ПРИБЫЛ');
  });

  test('«Назад» keeps what was written', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    await s.app.locator('#ta').fill('первый ответ');
    await s.button('Дальше').click();
    await s.button('Назад').click();
    await expect(s.app.locator('#ta')).toHaveValue('первый ответ');
  });

  test('«Закрыть» on the first question returns to the porthole', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    await s.button('Закрыть').click();
    await expect(s.button('Поднять шторку')).toBeVisible();
  });

  test('the pull question offers six reasons as toggles plus free text', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (let i = 0; i < 6; i++) await s.button('Дальше').click();
    const chips = s.app.locator('.chips .chip');
    await expect(chips).toHaveText(['хотелось поделиться с кем-то', 'было неспокойно', 'было любопытно', 'не хотелось что-то делать', 'было скучно', 'просто привычка']);
    await chips.nth(1).click();
    await chips.nth(5).click();
    await expect(chips.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(chips.nth(5)).toHaveAttribute('aria-pressed', 'true');
    await chips.nth(1).click();
    await expect(chips.nth(1)).toHaveAttribute('aria-pressed', 'false');
    await expect(s.app.locator('#ta')).toHaveAttribute('placeholder', 'Своими словами');
    const st = await readStorage<State>(page, 'subboty-2027', { stand: true });
    expect(st!.e[0].pull).toEqual(['habit']);
  });

  test('the rating is a group of five toggles, with a turbulence ↔ soft landing scale', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (let i = 0; i < 8; i++) await s.button('Дальше').click();
    await s.button('Достать конверт').last().click();
    await s.button('Дальше').click();
    const group = s.app.getByRole('group', { name: 'Какой была суббота?' });
    await expect(group.getByRole('button')).toHaveText(['1', '2', '3', '4', '5']);
    await expect(s.app.locator('.rate-l')).toContainText('болтанка');
    await expect(s.app.locator('.rate-l')).toContainText('мягкая посадка');
    await group.getByRole('button', { name: '5' }).click();
    await expect(group.getByRole('button', { name: '5' })).toHaveAttribute('aria-pressed', 'true');
    await expect(s.button('Записать в журнал')).toBeVisible();
  });

  test('the surprise envelope slides out of the seat pocket', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (let i = 0; i < 8; i++) await s.button('Дальше').click();
    await expect(s.app).toContainText('В кармашке кресла — бонусный вопрос этой субботы');
    await expect(s.app.locator('button.env')).toHaveAttribute('aria-label', 'Достать конверт');
    await expect(s.app.locator('button.env')).toContainText('OS 001');
    await s.button('Достать конверт').last().click();
    await expect(s.app.locator('#ta')).toBeVisible();
    expect((await s.app.locator('.q').textContent())!.trim().length).toBeGreaterThan(5);
  });

  test('«Изменить» reopens a finished log with its answers', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    await s.app.locator('#ta').fill('исправлю потом');
    for (let i = 0; i < 8; i++) await s.button('Дальше').click();
    await s.button('Достать конверт').last().click();
    await s.button('Дальше').click();
    await s.button('Записать в журнал').click();
    await s.button('Изменить').click();
    await expect(s.app.locator('#ta')).toHaveValue('исправлю потом');
  });

  test('«Начать рейс заново» asks once more before wiping the flight', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (let i = 0; i < 8; i++) await s.button('Дальше').click();
    await s.button('Достать конверт').last().click();
    await s.button('Дальше').click();
    await s.button('Записать в журнал').click();
    await s.button('Начать рейс заново').click();
    await expect(s.app).toContainText('Точно начать заново?');
    await expect(s.app.getByRole('heading', { name: 'Рейс завершён' })).toBeVisible();
    await s.button(/Точно начать заново|Начать рейс заново/).last().click();
    await expect(s.button('Взлёт')).toBeVisible();
  });

  test('the log can be edited until Monday 4:00', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (let i = 0; i < 8; i++) await s.button('Дальше').click();
    await s.button('Достать конверт').last().click();
    await s.button('Дальше').click();
    await s.button('Записать в журнал').click();
    await expect(s.app).toContainText('Запись в журнале можно поправить до понедельника, 4:00.');
    await s.addHours(36); // landed Saturday 13:00 → Monday 01:00, still before the 4:00 close
    await expect(s.button('Изменить')).toBeVisible();
  });

  test('the form of address changes the questions (Она → Он)', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (let i = 0; i < 4; i++) await s.button('Дальше').click();
    await expect(s.app.locator('.q')).toContainText('как ты планировала');
    await s.gender('m').click();
    await expect(s.app.locator('.q')).toContainText('как ты планировал');
  });

  test('known issue: a half-written answer survives a reload', async ({ page }) => {
    test.fail(true, 'Typed text is saved only on «Дальше»/«Назад»; closing the app mid-answer loses it — see docs/FINDINGS.md');
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    await s.app.locator('#ta').fill('не успела нажать «Дальше»');
    await s.reload();
    await s.button('Поднять шторку').click();
    await expect(s.app.locator('#ta')).toHaveValue('не успела нажать «Дальше»', { timeout: 3000 });
  });
});
