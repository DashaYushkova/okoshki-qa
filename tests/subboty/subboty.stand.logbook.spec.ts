import { test, expect } from '../../src/fixtures/test';
import { readStorage } from '../../src/utils/storage';
import { flyAndLand, landedFlights, openStand, openStarted, T } from './helpers';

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
    // after the eight questions: the seat pocket with the envelope, no «Сюрприз» tag any more
    await expect(s.app.locator('.pocket')).toBeVisible();
    await expect(s.app.locator('.pocket .tag')).toHaveCount(0);
    await s.button('Достать конверт').last().click();
    await expect(s.app.locator('.letter small')).toHaveText('Бонусный вопрос из конверта · Рейс 01');
    await expect(s.app.locator('.pocket .tag')).toHaveCount(0);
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
    // the bonus answer is no longer among the regular ones: it comes last, as a letter of its own
    await expect(s.app.locator('.ans')).not.toContainText('ответ на сюрприз');
    const bonus = s.app.locator('.letter.jbonus');
    await expect(bonus).toHaveCount(1);
    await expect(bonus.locator('small')).toHaveText('Бонусный вопрос из конверта · Рейс 01');
    await expect(bonus.locator('p')).toHaveText('ответ на сюрприз');
    expect((await bonus.locator('.bq').textContent())!.trim().length).toBeGreaterThan(5);
    expect(await s.app.locator('.ans').evaluate((a) => !!(a.compareDocumentPosition(document.querySelector('.letter.jbonus')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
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
    await expect(chips).toHaveText(['Хотелось поделиться с кем-то', 'Было неспокойно', 'Было любопытно', 'Не хотелось что-то делать', 'Было скучно', 'Просто привычка']);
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

  // Б-24 (stand since site f3a840a): the rating step names the flight, like the board and the boarding pass
  const toRating = async (s: Awaited<ReturnType<typeof openStarted>>, next: string, envelope: string) => {
    for (let i = 0; i < 8; i++) await s.button(next).click();
    await s.button(envelope).last().click();
    await s.button(next).click();
    await s.app.locator('.rate').waitFor();
  };

  test('the rating step is labelled with the flight number, not «Суббота» (Б-24)', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    await toRating(s, 'Дальше', 'Достать конверт');
    await expect(s.app.locator('.lbl')).toHaveText('Бортовой журнал · Рейс 01');
  });

  test('…the second Saturday is flight 02 (Б-24)', async ({ page }) => {
    const s = await openStand(page, T.secondSaturday, { state: landedFlights(1) });
    await flyAndLand(s);
    await toRating(s, 'Дальше', 'Достать конверт');
    await expect(s.app.locator('.lbl')).toHaveText('Бортовой журнал · Рейс 02');
  });

  test('…and in English it is «Logbook · Flight 01» (Б-24)', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday, { lang: 'en' });
    await flyAndLand(s);
    await toRating(s, 'Next', 'Take out the envelope');
    await expect(s.app.locator('.lbl')).toHaveText('Logbook · Flight 01');
  });

  test('the rating is a group of five toggles, with a turbulence ↔ soft landing scale', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (let i = 0; i < 8; i++) await s.button('Дальше').click();
    await s.button('Достать конверт').last().click();
    await s.button('Дальше').click();
    const group = s.app.getByRole('group', { name: 'Какой была суббота?' });
    await expect(group.getByRole('button')).toHaveText(['1', '2', '3', '4', '5']);
    await expect(s.app.locator('.rate-l')).toContainText('Болтанка');
    await expect(s.app.locator('.rate-l')).toContainText('Мягкая посадка');
    await group.getByRole('button', { name: '5' }).click();
    await expect(group.getByRole('button', { name: '5' })).toHaveAttribute('aria-pressed', 'true');
    await expect(s.button('Записать в журнал')).toBeVisible();
  });

  test('the surprise envelope slides out of the seat pocket', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (let i = 0; i < 8; i++) await s.button('Дальше').click();
    await expect(s.app).toContainText('В кармашке кресла — бонусный вопрос этой субботы');
    await expect(s.app.locator('button.env')).toHaveAttribute('aria-label', 'Достать конверт · Рейс 01');
    await expect(s.app.locator('button.env')).toHaveText('Рейс 01');
    await s.button('Достать конверт').last().click();
    await expect(s.app.locator('#ta')).toBeVisible();
    // the envelope turns into a letter that carries the bonus question
    const letter = s.app.locator('.letter');
    await expect(letter.locator('small')).toHaveText('Бонусный вопрос из конверта · Рейс 01');
    expect((await letter.locator('.q').textContent())!.trim().length).toBeGreaterThan(5);
    await expect(s.app.locator('button.env')).toHaveCount(0);
  });

  test('a taken-out envelope stays a letter after a reload', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (let i = 0; i < 8; i++) await s.button('Дальше').click();
    await s.button('Достать конверт').last().click();
    await expect(s.app.locator('.letter')).toBeVisible();
    await s.reload();
    await s.button('Поднять шторку').click();
    // Since Б-49 (030179d) the logbook opens on the step where it stopped: the envelope step, already a letter.
    // The page draws that step a moment after the click, so wait for it; never click «Дальше» here: the old
    // loop checked `.letter` before the step was drawn and clicked past it to the rating (flaky on Android).
    await expect(s.app.locator('.dots i.on'), 'the envelope step (after the eight questions)').toHaveCount(9);
    await expect(s.app.locator('.letter small')).toHaveText('Бонусный вопрос из конверта · Рейс 01');
    await expect(s.app.locator('button.env')).toHaveCount(0);
  });

  test('the bonus letter in English', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday, { lang: 'en' });
    await flyAndLand(s);
    for (let i = 0; i < 8; i++) await s.button('Next').click();
    await s.button('Take out the envelope').last().click();
    await expect(s.app.locator('.letter small')).toHaveText('Bonus question from the envelope · Flight 01');
  });

  test('a log without a bonus answer shows no bonus letter', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (let i = 0; i < 8; i++) await s.button('Дальше').click();
    await s.button('Достать конверт').last().click();
    await s.button('Дальше').click();
    await s.button('Записать в журнал').click();
    await expect(s.app.getByRole('heading', { name: 'Рейс завершён' })).toBeVisible();
    await expect(s.app.locator('.letter.jbonus')).toHaveCount(0);
  });

  test('«Ко всем рейсам» under a finished flight opens the Board', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (let i = 0; i < 8; i++) await s.button('Дальше').click();
    await s.button('Достать конверт').last().click();
    await s.button('Дальше').click();
    await s.button('Записать в журнал').click();
    const toBoard = s.app.locator('button.toboard');
    await expect(toBoard).toHaveText('Ко всем рейсам');
    await expect(toBoard).toHaveAttribute('data-tab', 'year');
    await toBoard.click();
    await expect(s.tab('Табло')).toHaveAttribute('aria-selected', 'true');
    await expect(s.app.getByRole('button', { name: /02\.01 Рейс 01 ПРИБЫЛ/i })).toBeVisible();
  });

  test('«See all flights» in English', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday, { lang: 'en' });
    await flyAndLand(s);
    for (let i = 0; i < 8; i++) await s.button('Next').click();
    await s.button('Take out the envelope').last().click();
    await s.button('Next').click();
    await s.button('Save to logbook').click();
    await expect(s.app.locator('button.toboard')).toHaveText('See all flights');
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

  /**
   * Б-49 (found 10 Dec 2026 by the upgrade checks; Dasha 20:00: the page opens at the step where the visitor stopped;
   * fixed on the stand in 030179d): opened again half-way through the logbook, the page goes on from the question where
   * it stopped, with every answer and the half-typed one.
   */
  test('opened again half-way through the logbook, it goes on from the question where it stopped (Б-49)', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (const t of ['один', 'два', 'три']) { await s.app.locator('#ta').fill(t); await s.button('Дальше').click(); }
    await expect(s.app.locator('.dots i.on')).toHaveCount(4);
    const label = await s.app.locator('.lbl').textContent();
    await s.app.locator('#ta').fill('четыре, недописано');
    await page.waitForTimeout(500);
    await s.reload();
    await s.button(/Поднять шторку/).click();
    await expect(s.app.locator('#ta')).toBeVisible();
    // Б-49 (fixed on the stand in 030179d): it opens on the question where it stopped
    await expect(s.app.locator('.dots i.on'), 'the same question').toHaveCount(4);
    await expect(s.app.locator('.lbl')).toHaveText(label!);
    await expect(s.app.locator('#ta'), 'the half-typed answer is kept').toHaveValue('четыре, недописано');
    for (const t of ['три', 'два', 'один']) {
      await s.button('Назад').click();
      await expect(s.app.locator('#ta'), 'the answers so far are kept').toHaveValue(t);
    }
  });

  for (const [lang, next, envelope, save] of [['ru', 'Дальше', 'Достать конверт', 'Записать в журнал'], ['en', 'Next', 'Take out the envelope', 'Save to logbook']] as const)
    test(`${lang.toUpperCase()}: the buttons under a finished flight hold their labels${lang === 'ru' ? ' (Б-46)' : ''}`, async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday, { lang });
      await flyAndLand(s);
      for (let i = 0; i < 8; i++) await s.button(next).click();
      await s.button(envelope).last().click();
      await s.button(next).click();
      await s.button(save).click();
      await expect(s.app.locator('button.toboard')).toBeVisible();
      const tight = await s.app.locator('button').evaluateAll((bs) => bs.filter((b) => b.getClientRects().length && b.scrollWidth > b.clientWidth + 1).map((b) => `«${b.textContent!.trim()}» ${b.scrollWidth}px in ${b.clientWidth}px`));
      // Б-46 (fixed on the stand in 030179d): «Изменить» used to be 98 px of text in a 92 px button at 320 px
      expect(tight, 'every label fits its button').toEqual([]);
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

  test('the log can be edited until the end of Sunday (it closes on Monday at 4:00)', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (let i = 0; i < 8; i++) await s.button('Дальше').click();
    await s.button('Достать конверт').last().click();
    await s.button('Дальше').click();
    await s.button('Записать в журнал').click();
    await expect(s.app).toContainText('Запись в журнале можно поправить до конца воскресенья.');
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

  test('switching Она → Он mid-answer keeps what was typed', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    await s.app.locator('#ta').fill('недописанный ответ');
    await s.gender('m').click();
    await expect(s.app.locator('#ta')).toHaveValue('недописанный ответ');
  });

  test('answers are shown as plain text in the finished log and on the Board (no HTML injection)', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    const evil = '<img src=x onerror="window.__x=1"><b>жирный</b>';
    await s.app.locator('#ta').fill(evil);
    for (let i = 0; i < 8; i++) await s.button('Дальше').click();
    await s.button('Достать конверт').last().click();
    await s.button('Дальше').click();
    await s.button('Записать в журнал').click();
    await expect(s.app.locator('.ans')).toContainText(evil);
    await expect(s.app.locator('.ans img, .ans b b')).toHaveCount(0);
    await s.tab('Табло').click();
    await expect(s.app).toContainText(evil);
    expect(await page.evaluate(() => (window as unknown as { __x?: number }).__x)).toBeUndefined();
  });

  test('a half-written answer survives a reload (fixed 7 Dec 2026: was lost until «Дальше»)', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    await s.app.locator('#ta').pressSequentially('не успела нажать «Дальше»', { delay: 10 });
    await page.waitForTimeout(800); // any debounce of the save
    await s.reload();
    await s.button('Поднять шторку').click();
    await expect(s.app.locator('#ta')).toHaveValue('не успела нажать «Дальше»');
  });

  test('a half-written answer in a later question survives a reload too', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    await s.app.locator('#ta').fill('первый ответ');
    await s.button('Дальше').click();
    await s.app.locator('#ta').pressSequentially('второй, недописанный', { delay: 10 });
    await page.waitForTimeout(800);
    await s.reload();
    await s.button('Поднять шторку').click();
    // since Б-49 (030179d) the logbook opens on the question where it stopped
    await expect(s.app.locator('#ta')).toHaveValue('второй, недописанный');
    await s.button('Назад').click();
    await expect(s.app.locator('#ta')).toHaveValue('первый ответ');
  });

  test('a half-written answer is kept when the page is hidden (phone locked, app switched)', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    await s.app.locator('#ta').fill('ушла в другое приложение');
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
    });
    expect(JSON.stringify(await readStorage(page, 'subboty-2027', { stand: true }))).toContain('ушла в другое приложение');
  });
});

test.describe('Офлайн-субботы · the envelope in the seat pocket @ui', () => {
  test('wiggles now and then so it looks tappable', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (let i = 0; i < 8; i++) await s.button('Дальше').click();
    const env = s.app.locator('.seatb button.env');
    await expect(env).toBeVisible();
    expect(await env.evaluate((e) => getComputedStyle(e).animationName)).toBe('envwig');
    expect(await env.evaluate((e) => getComputedStyle(e).animationIterationCount)).toBe('infinite');
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('stays still', async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday);
      await flyAndLand(s);
      for (let i = 0; i < 8; i++) await s.button('Дальше').click();
      const env = s.app.locator('.seatb button.env');
      await expect(env).toBeVisible();
      expect(await env.evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
    });
  });
});
