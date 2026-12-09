import { test, expect, expectKnownBug } from '../../src/fixtures/test';
import { axeViolations } from '../../src/utils/a11y';
import { hangingAtWidths, horizontalOverflow, TYPO_WIDTHS } from '../../src/utils/layout';
import { readStorage } from '../../src/utils/storage';
import { day, habit, noonOf, openAt, startHabit } from './helpers';

/**
 * «Одна привычка» (One Habit) on its stand: languages, the stand panel, the guide, saving when the browser
 * refuses it, accessibility, line wrapping and layout. Placeholder windows only.
 */
test.use({ reducedMotion: 'reduce' });

const STARTED = { h: habit(['d', 'm', 'x'], { start: day(1, 1) }), later: [{ id: 'l1', t: 'бегать по утрам' }] };

test.describe('Одна привычка · languages @i18n', () => {
  test('English window: the same structure with English texts', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 4)), { lang: 'en', state: STARTED });
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle('One Habit · test');
    await expect(p.kicker).toHaveText('Morning · window 4 of 25');
    await expect(p.message).toHaveText('Message 4');
    await expect(p.task).toHaveText('Task 4');
    await expect(page.locator('.habit')).toHaveText('My habit: читать перед сном');
    await expect(page.locator('button[data-mark]')).toHaveText(['done', 'the minimum', 'didn’t happen']);
    await expect(p.miss).toHaveText('Yesterday didn’t happen. That’s okay. The main thing is not to miss twice.');
  });

  test('the switch changes the language at once and is remembered; ?lang wins', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 4)), { state: STARTED });
    await expect(p.kicker).toHaveText('Утро · окно 4 из 25');
    await p.lang('en').click();
    await expect(p.kicker).toHaveText('Morning · window 4 of 25');
    await expect(p.lang('en')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    expect(await readStorage(page, 'privychka-lang', { stand: true })).toBe('en');
    await page.reload();
    await expect(p.kicker).toHaveText('Morning · window 4 of 25');
    await page.goto('/test/odna-privychka/?lang=ru');
    await expect(p.kicker).toHaveText('Утро · окно 4 из 25');
  });

  test('«Все календари» leads to the stands’ hub in the page’s language', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 4)), { state: STARTED });
    await expect(page.locator('.top a')).toHaveAttribute('href', '../');
    await expect(page.locator('.top a')).toHaveText('‹ Все календари');
    await p.lang('en').click();
    await expect(page.locator('.top a')).toHaveAttribute('href', '../?lang=en');
    await expect(page.locator('.top a')).toHaveText('‹ All calendars');
  });

  test('no Russian is left on the English page, except what the person typed', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 4)), { lang: 'en', state: STARTED });
    await expect(p.kicker).toBeVisible();
    const text = (await page.locator('#app').innerText()).replace(/читать перед сном|одна страница|бегать по утрам/g, '');
    expect(text.match(/[а-яё]+/gi) ?? []).toEqual([]);
  });
});

test.describe('Одна привычка · stand panel @e2e', () => {
  test('the panel shows the stand day; «+1 день» moves to the next day; labels follow the language', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await expect(p.panel).toHaveAttribute('role', 'region');
    await expect(p.panel).toHaveAttribute('aria-label', 'Панель тестового стенда');
    await expect(p.now).toHaveText('Вт, 5 января 2027 · 12:00');
    await expect(page.locator('#pHead')).toHaveText('Тестовый стенд · заглушки');
    await page.locator('#pDay').click();
    await page.waitForLoadState('load');
    await expect(p.now).toHaveText('Ср, 6 января 2027 · 12:00');
    await p.lang('en').click();
    await expect(page.locator('#pDay')).toHaveText('+1 day');
    await expect(page.locator('#pReset')).toHaveText('Start over');
    await expect(p.now).toHaveText('Wed, January 6, 2027 · 12:00');
  });

  test('«Сначала» wipes the stand and goes back to 1 January 2027', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 4)));
    await startHabit(p); // made by the page, so nothing seeds it back after the reset
    await p.mark('d').click();
    await page.locator('#pReset').click();
    await page.waitForLoadState('load');
    await expect(p.now).toHaveText('Пт, 1 января 2027 · 12:00');
    await expect(p.name).toBeVisible();
    await expect(p.name).toHaveValue('');
    expect(await readStorage(page, 'privychka', { stand: true })).toBeNull();
  });

  test('the panel does not cover the bottom of the page', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 4)), { state: STARTED });
    await expect(p.kicker).toBeVisible();
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const [lastBottom, panelTop] = await page.evaluate(() => [document.querySelector('footer')!.getBoundingClientRect().bottom, document.getElementById('pStand')!.getBoundingClientRect().top]);
    expect(lastBottom).toBeLessThanOrEqual(panelTop + 1);
  });
});

test.describe('Одна привычка · guide and saving @e2e', () => {
  test('«Как это работает» opens a dialog that keeps the focus, closes with Escape and gives the focus back', async ({ page }) => {
    await openAt(page, noonOf(day(1, 4)), { state: STARTED });
    const how = page.locator('button[data-act=how]');
    await how.click();
    const dlg = page.getByRole('dialog', { name: 'Как это работает' });
    await expect(dlg).toBeVisible();
    await expect(dlg).toHaveAttribute('aria-modal', 'true');
    await expect(dlg.locator('li')).toHaveCount(5);
    await expect(dlg.getByRole('button', { name: 'Понятно' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dlg.getByRole('button', { name: 'Понятно' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dlg).toHaveCount(0);
    await expect(how).toBeFocused();
  });

  for (const how of ['blocked', 'full'] as const)
    test(`storage ${how}: the page still works and says that check-ins may be lost`, async ({ page }) => {
      const p = await openAt(page, noonOf(day(1, 5)), { storage: how });
      await p.name.fill('читать');
      await p.design('pet').click();
      await expect(page.getByRole('alert')).toHaveText('Этот браузер не даёт сохранять. Отметки могут пропасть.');
      await p.start.click();
      await expect(p.kicker).toHaveText('Утро · окно 1 из 25');
    });

  test('another tab’s check-in shows here without a reload', async ({ page, context }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p);
    const other = await context.newPage();
    await other.goto('/test/odna-privychka/');
    await other.locator('button[data-mark=d]').click();
    await expect(p.mark('d')).toHaveAttribute('aria-pressed', 'true');
  });
});

// Б-38 (#stage is role=img around the title, the habit and the language switch) and Б-39 (contrast below 4.5:1 in
// the start, camellia and tamagotchi themes) are known: the regular part checks every other rule.
const A11Y_KNOWN = ['nested-interactive', 'color-contrast'];
test.describe('Одна привычка · accessibility and layout @a11y', () => {
  const screens = [
    ['before the start', '2026-12-15T12:00', undefined, { contrast: true, nested: false }],
    ['start form', noonOf(day(1, 5)), undefined, { contrast: true, nested: false }],
    ['a crystal window', noonOf(day(1, 4)), { ...STARTED, h: habit(['d', 'm', 'x'], { start: day(1, 1), design: 'crystal' }) }, { contrast: false, nested: true }],
    ['a tamagotchi window', noonOf(day(1, 4)), { ...STARTED, h: habit(['d', 'm', 'x'], { start: day(1, 1), design: 'pet' }) }, { contrast: true, nested: true }],
    ['a camellia window', noonOf(day(1, 4)), { ...STARTED, h: habit(['d', 'm', 'x'], { start: day(1, 1), design: 'camellia' }) }, { contrast: true, nested: true }],
    ['the final screen', noonOf(day(1, 26)), { h: habit(Array(25).fill('d'), { start: day(1, 1), design: 'pet' }) }, { contrast: true, nested: true }],
  ] as const;

  for (const [name, iso, state, known] of screens) {
    test(`${name}: no serious WCAG violations`, async ({ page }, testInfo) => {
      await openAt(page, iso, { state: state as never });
      const all = await axeViolations(page, testInfo, { exclude: ['#pStand'] });
      expect(all.filter((v) => !A11Y_KNOWN.some((r) => v.startsWith(r + ' ')))).toEqual([]);
      const nested = all.filter((v) => v.startsWith('nested-interactive '));
      const contrast = all.filter((v) => v.startsWith('color-contrast '));
      if (known.nested) await expectKnownBug('Б-38', () => expect(nested).toEqual([]));
      else expect(nested).toEqual([]);
      if (known.contrast) await expectKnownBug('Б-39', () => expect(contrast).toEqual([]));
      else expect(contrast).toEqual([]);
    });

    test(`${name}: nothing sticks out sideways`, async ({ page }) => {
      await openAt(page, iso, { state: state as never });
      expect(await horizontalOverflow(page)).toEqual([]);
    });
  }

  // Б-40 (9 Dec 2026): the tamagotchi preview draws «Ур.0» / «Lv.0» as SVG text, and it becomes part of the card's name.
  test('known issue: the design cards are named by their label only (Б-40)', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)));
    await expect(page.locator('button[data-design=crystal]')).toHaveAccessibleName('Кристалл');
    await expect(page.locator('button[data-design=camellia]')).toHaveAccessibleName('Камелия');
    const pet = await page.locator('button[data-design=pet]').evaluate((b) => b.textContent);
    await expectKnownBug('Б-40', () => expect(pet?.trim()).toBe('Тамагочи'));
  });
});

// Б-37 (9 Dec 2026): the typography script is there, but its replacement is a plain space, not U+00A0, so nothing is glued.
test.describe('Одна привычка · line wrapping @ui', () => {
  for (const lang of ['ru', 'en'] as const) {
    const o = { shortWords: lang === 'ru' };
    test(`${lang.toUpperCase()}: the start form (Б-37)`, async ({ page }) => {
      await openAt(page, noonOf(day(1, 5)), { lang });
      const hanging = await hangingAtWidths(page, '#app', TYPO_WIDTHS, o);
      await expectKnownBug('Б-37', () => expect(hanging).toEqual([]));
    });

    test(`${lang.toUpperCase()}: a window${lang === 'ru' ? ' (Б-37)' : ''}`, async ({ page }) => {
      await openAt(page, noonOf(day(1, 4)), { lang, state: STARTED });
      const hanging = await hangingAtWidths(page, '#app', TYPO_WIDTHS, o);
      if (lang === 'en') expect(hanging).toEqual([]); // nothing hangs here even without the script
      else await expectKnownBug('Б-37', () => expect(hanging).toEqual([]));
    });
  }

  test('the typography script glues with a no-break space (Б-37)', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)));
    await expect(page.locator('.lead')).toBeVisible();
    const nbsp = await page.locator('.lead').first().evaluate((e) => (e.textContent ?? '').includes('\u00a0'));
    await expectKnownBug('Б-37', () => expect(nbsp).toBe(true));
  });
});
