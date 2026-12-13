import { test, expect } from '../../src/fixtures/test';
import { axeViolations } from '../../src/utils/a11y';
import { hangingAtWidths, horizontalOverflow, TYPO_WIDTHS } from '../../src/utils/layout';
import { readStorage } from '../../src/utils/storage';
import { day, habit, noonOf, openAt, sample, startHabit } from './helpers';

/**
 * «Одна привычка» (One Habit) on its stand: languages, the stand panel, the guide, saving when the browser
 * refuses it, accessibility, line wrapping and layout. Placeholder windows only.
 */
test.use({ reducedMotion: 'reduce' });

// steps 1–3 counted, step 4 «не вышло» on 4 January: on 5 January step 4 is open again (929c585)
const STARTED = { h: habit(['d', 'm', 'd', 'x'], { start: day(1, 1) }), later: [{ id: 'l1', t: 'бегать по утрам' }] };

test.describe('Одна привычка · languages @i18n', () => {
  test('English window: the same structure with English texts', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)), { lang: 'en', state: STARTED });
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle('One Habit · test');
    await expect(p.kicker).toHaveText('Morning · step 4 of 25');
    await expect(p.message).toHaveText(sample.en.m(4));
    await expect(p.task).toHaveText(sample.en.t(4));
    await expect(page.locator('.habit')).toHaveText(['My habit: читать перед сном', 'Tiny version: одна страница']);
    await expect(page.locator('[data-act=edit]')).toHaveText('Edit habit');
    await expect(page.locator('button[data-mark]')).toHaveText(['Done', 'The minimum', 'Didn’t happen']);
    await expect(p.miss).toHaveText('Yesterday didn’t happen. That’s okay. Just try again today.');
  });

  test('the switch changes the language at once and is remembered; ?lang wins', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)), { state: STARTED });
    await expect(p.kicker).toHaveText('Утро · шаг 4 из 25');
    await p.lang('en').click();
    await expect(p.kicker).toHaveText('Morning · step 4 of 25');
    await expect(p.lang('en')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    expect(await readStorage(page, 'privychka-lang', { stand: true })).toBe('en');
    await page.reload();
    await expect(p.kicker).toHaveText('Morning · step 4 of 25');
    await page.goto('/test/odna-privychka/?lang=ru');
    await expect(p.kicker).toHaveText('Утро · шаг 4 из 25');
  });

  test('«Все календари» leads to the stands’ hub in the page’s language', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)), { state: STARTED });
    await expect(page.locator('.top a')).toHaveAttribute('href', '../');
    await expect(page.locator('.top a')).toHaveText('‹ Все календари');
    await p.lang('en').click();
    await expect(page.locator('.top a')).toHaveAttribute('href', '../?lang=en');
    await expect(page.locator('.top a')).toHaveText('‹ All calendars');
  });

  test('no Russian is left on the English page, except what the person typed', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)), { lang: 'en', state: STARTED });
    await expect(p.kicker).toBeVisible();
    // the typography script glues short words with U+00A0, also in what the person typed
    const text = (await page.locator('#app').innerText()).replace(/\s+/g, ' ').replace(/читать перед сном|одна страница|бегать по утрам/g, '');
    expect(text.match(/[а-яё]+/gi) ?? []).toEqual([]);
  });
});

test.describe('Одна привычка · stand panel @e2e', () => {
  test('the panel shows the stand day; «+1 день» moves to the next day; labels follow the language', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await expect(p.panel).toHaveAttribute('role', 'region');
    await expect(p.panel).toHaveAttribute('aria-label', 'Панель тестового стенда');
    await expect(p.now).toHaveText('Вт, 5 января 2027 · 12:00');
    await expect(page.locator('#pHead')).toHaveText('Тестовый стенд · черновые тексты');
    await page.locator('#pDay').click();
    await page.waitForLoadState('load');
    await expect(p.now).toHaveText('Ср, 6 января 2027 · 12:00');
    await p.lang('en').click();
    await expect(page.locator('#pDay')).toHaveText('+1 day');
    await expect(page.locator('#pReset')).toHaveText('Start over');
    await expect(page.locator('#pHead')).toHaveText('Test stand · draft texts');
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
    const p = await openAt(page, noonOf(day(1, 5)), { state: STARTED });
    await expect(p.kicker).toBeVisible();
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const [lastBottom, panelTop] = await page.evaluate(() => [document.querySelector('footer')!.getBoundingClientRect().bottom, document.getElementById('pStand')!.getBoundingClientRect().top]);
    expect(lastBottom).toBeLessThanOrEqual(panelTop + 1);
  });
});

test.describe('Одна привычка · guide and saving @e2e', () => {
  test('«Как это работает» opens a dialog that keeps the focus, closes with Escape and gives the focus back', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)), { state: STARTED });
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

  // site 9ee65c8: new steps 1 and 4 (Dasha, 9 Dec 2026, 21:08)
  test('the guide explains the tiny version and that a missed day is okay, RU and EN (9ee65c8)', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)), { state: STARTED });
    await page.locator('button[data-act=how]').click();
    const steps = page.getByRole('dialog').locator('li');
    await expect(steps.nth(0)).toHaveText('Выбери одну привычку. Если хочешь, добавь её крошечную версию: так привычка выглядит в самый трудный день.');
    await expect(steps.nth(2)).toHaveText('Вечером одна отметка: «сделано», «по минимуму» или «не вышло». «Сделано» и «по минимуму» засчитывают шаг, а «не вышло» даёт попробовать этот шаг ещё раз.'); // 395f1b6
    await expect(steps.nth(3)).toHaveText('Следующий шаг открывается на следующий день. Если не вышло, завтра будет тот же шаг: пропуск не страшен, просто попробуй снова.'); // cc6adc9
    await page.keyboard.press('Escape');
    await p.lang('en').click();
    await page.locator('button[data-act=how]').click();
    await expect(steps.nth(0)).toHaveText('Choose one habit. If you like, add its tiny version too: that’s the habit on your hardest day.');
    await expect(steps.nth(2)).toHaveText('In the evening, one check-in: “done,” “the minimum,” or “didn’t happen.” “Done” and “the minimum” count the step; “didn’t happen” lets you try the same step again.');
    await expect(steps.nth(3)).toHaveText('The next step opens the next day. If it didn’t happen, you get the same step again tomorrow: missing a day is okay, just try again.');
  });

  // site 9ee65c8: on a computer (600 px and wider) the guide sits in the middle of the screen; on a phone at the bottom
  test('the guide sits in the middle on a wide screen and at the bottom on a phone (9ee65c8)', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)), { state: STARTED });
    const vp = page.viewportSize()!;
    await page.locator('button[data-act=how]').click();
    const box = (await page.getByRole('dialog').boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
    if (vp.width >= 600) {
      expect(Math.abs(box.y + box.height / 2 - vp.height / 2)).toBeLessThanOrEqual(2);
      expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThanOrEqual(2);
    } else {
      expect(Math.abs(box.y + box.height - vp.height)).toBeLessThanOrEqual(2);
    }
  });

  for (const how of ['blocked', 'full'] as const)
    test(`storage ${how}: the page still works and says that check-ins may be lost`, async ({ page }) => {
      const p = await openAt(page, noonOf(day(1, 5)), { storage: how });
      await p.name.fill('читать');
      await p.design('pet').click();
      await expect(page.getByRole('alert')).toHaveText('Этот браузер не даёт сохранять. Отметки могут пропасть.');
      await p.start.click();
      await expect(p.kicker).toHaveText('Утро · шаг 1 из 25');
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

// Б-38 (nested-interactive) and Б-39 (color-contrast) were fixed in 31a2b68, Б-42 (label-content-name-mismatch on
// the tamagotchi card) in bf34fcd: every rule is a regular check.
test.describe('Одна привычка · accessibility and layout @a11y', () => {
  const screens = [
    ['before the start', '2026-12-15T12:00', undefined],
    ['start form', noonOf(day(1, 5)), undefined],
    ['a crystal window', noonOf(day(1, 5)), { ...STARTED, h: habit(['d', 'm', 'd', 'x'], { start: day(1, 1), design: 'crystal' }) }],
    ['a tamagotchi window', noonOf(day(1, 5)), { ...STARTED, h: habit(['d', 'm', 'x'], { start: day(1, 1), design: 'pet' }) }],
    ['a camellia window', noonOf(day(1, 5)), { ...STARTED, h: habit(['d', 'm', 'x'], { start: day(1, 1), design: 'camellia' }) }],
    ['the final screen', noonOf(day(1, 26)), { h: habit(Array(25).fill('d'), { start: day(1, 1), design: 'pet' }) }],
    // 77f8c6e: the new colours
    ['a silver crystal window', noonOf(day(1, 5)), { ...STARTED, h: habit(['d', 'm', 'x'], { start: day(1, 1), design: 'crystal', color: 'silver' }) }],
    ['a violet tamagotchi window', noonOf(day(1, 5)), { ...STARTED, h: habit(['d', 'm', 'x'], { start: day(1, 1), design: 'pet', color: 'violet' }) }],
    ['a terracotta camellia window', noonOf(day(1, 5)), { ...STARTED, h: habit(['d', 'm', 'x'], { start: day(1, 1), design: 'camellia', color: 'terra' }) }],
  ] as const;

  for (const design of ['crystal', 'camellia', 'pet'] as const)
    test(`${design}: the «Изменить привычку» sheet has no serious WCAG violations (77f8c6e)`, async ({ page }, testInfo) => {
      await openAt(page, noonOf(day(1, 5)), { state: { ...STARTED, h: habit(['d', 'm', 'x'], { start: day(1, 1), design }) } });
      await page.locator('[data-act=edit]').click();
      await expect(page.getByRole('dialog')).toBeVisible();
      expect(await axeViolations(page, testInfo, { exclude: ['#pStand'] })).toEqual([]);
    });

  for (const [name, iso, state] of screens) {
    test(`${name}: no serious WCAG violations`, async ({ page }, testInfo) => {
      await openAt(page, iso, { state: state as never });
      expect(await axeViolations(page, testInfo, { exclude: ['#pStand'] })).toEqual([]);
    });

    test(`${name}: nothing sticks out sideways`, async ({ page }) => {
      await openAt(page, iso, { state: state as never });
      expect(await horizontalOverflow(page)).toEqual([]);
    });
  }

  // Б-44 was fixed in 1458c5a: a button in a row wraps its label instead of running past a 320 px screen
  for (const design of ['pet', 'crystal', 'camellia'] as const)
    for (const lang of ['ru', 'en'] as const)
      test(`${design}, ${lang.toUpperCase()}: on a 320 px screen the final screen fits, the «Что дальше?» buttons included (Б-44)`, async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await openAt(page, noonOf(day(1, 26)), { lang, state: { h: habit(Array(25).fill('d'), { start: day(1, 1), design }), later: [{ id: 'l1', t: 'учить испанский по вечерам' }] } });
        for (const b of await page.locator('[data-act=again], [data-act=next], button[data-next]').all())
          expect(await b.evaluate((x) => x.getBoundingClientRect().right)).toBeLessThanOrEqual(320);
        for (const r of await page.locator('.stats > div').evaluateAll((d) => d.map((x) => x.scrollWidth - x.clientWidth))) expect(r, 'a count runs out of its box').toBeLessThanOrEqual(0);
        expect(await horizontalOverflow(page)).toEqual([]);
      });

  test('the design cards are named by their label, RU and EN, and show no other text (Б-40, Б-42)', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await expect(page.locator('button[data-design]')).toHaveText(['Тамагочи', 'Кристалл', 'Камелия']);
    await expect(page.locator('[data-prev] svg text')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Тамагочи', exact: true })).toHaveAttribute('data-design', 'pet');
    await expect(page.getByRole('button', { name: 'Кристалл', exact: true })).toHaveAttribute('data-design', 'crystal');
    await expect(page.getByRole('button', { name: 'Камелия', exact: true })).toHaveAttribute('data-design', 'camellia');
    await p.lang('en').click();
    await expect(page.getByRole('button', { name: 'Tamagotchi', exact: true })).toHaveAttribute('data-design', 'pet');
    await expect(page.getByRole('button', { name: 'Crystal', exact: true })).toHaveAttribute('data-design', 'crystal');
    await expect(page.getByRole('button', { name: 'Camellia', exact: true })).toHaveAttribute('data-design', 'camellia');
    await expect(page.locator('button[data-design]')).toHaveText(['Tamagotchi', 'Crystal', 'Camellia']);
  });

  test('before the start the preview cards show no picture text either (Б-42)', async ({ page }) => {
    await openAt(page, '2026-12-15T12:00');
    await expect(page.locator('[data-prev]')).toHaveCount(3);
    await expect(page.locator('[data-prev] svg text')).toHaveCount(0);
  });

  test('the level text stays where it belongs: the tamagotchi window still shows «Ур.N» (Б-42)', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)), { state: { ...STARTED, h: habit(['d', 'm', 'x'], { start: day(1, 1), design: 'pet' }) } });
    await expect(p.stage.locator('svg text').filter({ hasText: /^Ур\.\d+$/ })).toHaveCount(1);
  });

  for (const [design, label] of [['crystal', /^Кристалл на камне/], ['camellia', /^Камелия в горшке/], ['pet', /^Питомец в тамагочи: /]] as const) {
    test(`${design}: the picture is the image; the title, the habit, the home link and RU / EN stay reachable (Б-38)`, async ({ page }) => {
      const p = await openAt(page, noonOf(day(1, 5)), { state: { ...STARTED, h: habit(['d', 'm', 'x'], { start: day(1, 1), design }) } });
      await expect(p.stage).not.toHaveAttribute('role', /./);
      // the crystal's moving layer (svg.fx, b202c46) is hidden from screen readers; the picture itself is the image
      const pic = p.stage.locator('> svg:not(.fx)');
      await expect(pic).toHaveAttribute('role', 'img');
      await expect(pic).toHaveAttribute('aria-label', label);
      await expect(pic).not.toHaveAttribute('aria-hidden', /./);
      for (const fx of await p.stage.locator('> svg.fx').all()) await expect(fx).toHaveAttribute('aria-hidden', 'true');
      await expect(page.getByRole('heading', { level: 1, name: 'Одна привычка' })).toHaveCount(1);
      await expect(page.getByRole('link', { name: '‹ Все календари' })).toHaveCount(1);
      await expect(page.getByRole('button', { name: 'RU', exact: true })).toHaveCount(1);
      await expect(page.getByRole('button', { name: 'EN', exact: true })).toHaveCount(1);
      await expect(page.getByText(/^Моя привычка: /)).toBeVisible();
    });
  }
});

/**
 * Fonts (site 77f8c6e, Dasha's decisions of 9 Dec 2026, 21:25–21:30; replaces Montserrat in 8296980 and Manrope in c5e3c61):
 * the start screen, the camellia and the crystal are all Cormorant Garamond — headings 300, text 400, labels, buttons, the
 * morning line and the habit 600, picture captions 400 italic, lining numbers. The tamagotchi (site 9ab1584, Dasha, 21:57):
 * Pixelify Sans everywhere — text 400, the message, the morning line and buttons 500, headings 600 — with the Cyrillic
 * letters it lacked (О, П) added to the font.
 */
test.describe('Одна привычка · fonts @ui', () => {
  const font = (page: import('@playwright/test').Page, sel: string) =>
    page.locator(sel).first().evaluate((e) => { const c = getComputedStyle(e); return `${c.fontFamily.split(',')[0].replace(/["']/g, '').trim()} ${c.fontWeight}${c.fontStyle === 'italic' ? ' italic' : ''}`; });

  test('start form: Cormorant Garamond — heading 300, text 400, labels, design cards and «Начать» 600', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)));
    expect(await font(page, 'h1')).toBe('Cormorant Garamond 300');
    for (const sel of ['.lead', 'textarea#q1']) expect(await font(page, sel), sel).toBe('Cormorant Garamond 400');
    for (const sel of ['label.f', '.dz', 'form[data-form=setup] .btn']) expect(await font(page, sel), sel).toBe('Cormorant Garamond 600');
  });

  for (const design of ['crystal', 'camellia'] as const)
    test(`${design} window: Cormorant Garamond everywhere, captions in italic, lining numbers`, async ({ page }) => {
      await openAt(page, noonOf(day(1, 5)), { state: { ...STARTED, h: habit(['d', 'm', 'x'], { start: day(1, 1), design }) } });
      expect(await font(page, 'h1')).toBe('Cormorant Garamond 300');
      expect(await font(page, '.task')).toBe('Cormorant Garamond 400');
      for (const sel of ['.k', '.habit b', '.marks button']) expect(await font(page, sel), sel).toBe('Cormorant Garamond 600');
      expect(await font(page, '[data-act=edit]')).toBe('Cormorant Garamond 600'); // a footer chip since cd53649
      expect(await font(page, '#stage .note')).toBe('Cormorant Garamond 400 italic');
      expect(await page.locator('.k').evaluate((e) => getComputedStyle(e).fontVariantNumeric)).toContain('lining-nums');
    });

  test('tamagotchi window: all Pixelify Sans — text 400, the message, the morning line and buttons 500, headings 600 (9ab1584)', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)), { state: { ...STARTED, h: habit(['d', 'm', 'x'], { start: day(1, 1), design: 'pet' }) } });
    for (const sel of ['.task', '.habit', 'input']) expect(await font(page, sel), sel).toBe('Pixelify Sans 400');
    for (const sel of ['.msg', '.k', '.marks button', '[data-act=edit]']) expect(await font(page, sel), sel).toBe('Pixelify Sans 500');
    for (const sel of ['h1', 'h2', '.habit b', '#stage .note']) expect(await font(page, sel), sel).toBe('Pixelify Sans 600');
  });

  // Pixelify Sans has no Cyrillic О and П: they fell back to another font until 9ab1584 drew them in. A letter the font
  // lacks is drawn by the fallback, so its width changes with the fallback; a letter it has does not.
  test('tamagotchi: every Russian letter is drawn by Pixelify Sans itself, in all three weights (9ab1584)', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)), { state: { ...STARTED, h: habit(['d', 'm', 'x'], { start: day(1, 1), design: 'pet' }) } });
    const missing = await page.evaluate(async () => {
      const letters = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя№';
      const probe = '↙'; // not in Pixelify Sans: proves that the check can see a missing letter
      await document.fonts.load('400 40px "Cormorant Garamond"', letters);
      const c = document.createElement('canvas').getContext('2d')!;
      const out: Record<string, string[]> = {};
      for (const w of [400, 500, 600]) {
        await document.fonts.load(`${w} 40px "Pixelify Sans"`, letters);
        const width = (ch: string, fallback: string) => { c.font = `${w} 40px "Pixelify Sans", ${fallback}`; return c.measureText(ch).width; };
        out[w] = [...letters + probe].filter((ch) => Math.abs(width(ch, 'monospace') - width(ch, '"Cormorant Garamond"')) > 0.01);
      }
      return out;
    });
    expect(missing).toEqual({ 400: ['↙'], 500: ['↙'], 600: ['↙'] });
  });

  // Dasha's request (9ab1584): nothing on the tamagotchi screens is drawn by a fallback font, RU and EN
  const PET_SCREENS = [
    ['the start form with the tamagotchi chosen', noonOf(day(1, 5)), { draft: { name: 'читать', mini: '', design: 'pet', cols: {} } }],
    ['a window', noonOf(day(1, 5)), { ...STARTED, h: habit(['d', 'm', 'x'], { start: day(1, 1), design: 'pet' }) }],
    ['the final screen', noonOf(day(1, 26)), { h: habit(Array(25).fill('d'), { start: day(1, 1), design: 'pet' }) }],
  ] as const;
  for (const [name, iso, state] of PET_SCREENS)
    for (const lang of ['ru', 'en'] as const)
      test(`tamagotchi, ${name}, ${lang.toUpperCase()}: every letter on the page is drawn by Pixelify Sans (9ab1584)`, async ({ page }) => {
        await openAt(page, iso, { lang, state: state as never });
        await expect(page.locator('body')).toHaveAttribute('data-t', 'pet');
        const missing = await page.evaluate(async () => {
          // every character of the page with the weight it is drawn in (a face the page does not use is not loaded
          // for a canvas in WebKit, so only the weights in use are measured)
          const used = new Map<string, Set<string>>();
          const walk = document.createTreeWalker(document.getElementById('app')!, NodeFilter.SHOW_TEXT);
          for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            const el = n.parentElement!;
            if (!el.getClientRects().length) continue;
            const w = getComputedStyle(el).fontWeight;
            for (const ch of (n.textContent ?? '').replace(/\s/g, '')) (used.get(w) ?? used.set(w, new Set()).get(w)!).add(ch);
          }
          const all = [...new Set([...used.values()].flatMap((x) => [...x]))].join('');
          await document.fonts.load('400 40px "Cormorant Garamond"', all);
          const c = document.createElement('canvas').getContext('2d')!;
          const out: string[] = [];
          for (const [w, chars] of used) {
            await document.fonts.load(`${w} 40px "Pixelify Sans"`, [...chars].join(''));
            const width = (ch: string, fallback: string) => { c.font = `${w} 40px "Pixelify Sans", ${fallback}`; return c.measureText(ch).width; };
            for (const ch of chars) if (Math.abs(width(ch, 'monospace') - width(ch, '"Cormorant Garamond"')) > 0.01) out.push(`${w}:${ch}`);
          }
          return out;
        });
        expect(missing).toEqual([]);
      });

  // site 2791384: Pixelify Sans drew 5 like an S («15 минут» read as «1S»); its Latin files are patched with a square 5.
  // The pixels of «5» and «S» must differ clearly; the visual snapshot «15 25 S» catches the shape itself.
  test('tamagotchi: the pixel 5 is not an S (2791384)', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)), { state: { ...STARTED, h: habit(['d', 'm', 'x'], { start: day(1, 1), design: 'pet' }) } });
    const differ = await page.evaluate(async () => {
      const out: number[] = [];
      for (const w of [400, 500, 600]) {
        await document.fonts.load(`${w} 40px "Pixelify Sans"`, '5S');
        const cv = document.createElement('canvas');
        cv.width = 60; cv.height = 60;
        const x = cv.getContext('2d')!;
        const ink = (ch: string) => { x.clearRect(0, 0, 60, 60); x.font = `${w} 40px "Pixelify Sans"`; x.fillText(ch, 5, 45); return x.getImageData(0, 0, 60, 60).data; };
        const five = ink('5'), s = ink('S');
        let d = 0;
        for (let i = 3; i < five.length; i += 4) if ((five[i] > 127) !== (s[i] > 127)) d++;
        out.push(d);
      }
      return out;
    });
    for (const d of differ) expect(d).toBeGreaterThan(30);
  });

  test('the font files really load (no fallback), and the old ones are gone', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)));
    const loaded = await page.evaluate(async () => {
      const out: Record<string, number> = {};
      for (const f of ['300 16px "Cormorant Garamond"', '400 16px "Cormorant Garamond"', 'italic 400 16px "Cormorant Garamond"', '600 16px "Cormorant Garamond"', '400 16px "Pixelify Sans"', '500 16px "Pixelify Sans"', '600 16px "Pixelify Sans"'])
        out[f] = (await document.fonts.load(f, 'Ая')).length;
      return out;
    });
    for (const [f, n] of Object.entries(loaded)) expect(n, f).toBeGreaterThan(0);
    const families = await page.evaluate(() => [...new Set([...document.fonts].map((f) => f.family.replace(/["']/g, '')))].sort());
    expect(families).toEqual(['Cormorant Garamond', 'Pixelify Sans']); // Nunito is gone since 9ab1584
  });
});

/**
 * Check-in buttons (site 3b4a03a, П-4; Dasha, 11 Dec 2026, 12:56: «можно крупнее, просто чтобы не впиливалось в края
 * кнопки»): 16 px labels in every design, always on one line, padding 8 px 12 px, 44 px tall, 8 px apart. If the three
 * do not fit in a row, the third («Не вышло» / "Didn't happen") takes the next row whole: so on screens below ~430 px
 * (measured: one row from 400–430 px, depending on the design and language), one row from 430 px.
 * 8 px apart on every width from 320 px (П-9: the 3b4a03a record said 6 px up to 340 px, but a later `.marks{gap:8px}`
 * won; Dasha, 12 Dec 2026, 23:20: 8 px everywhere; the dead media rule was removed on the stand in c68fc48).
 */
test.describe('Одна привычка · check-in buttons @ui', () => {
  const measure = (page: import('@playwright/test').Page) =>
    page.locator('.marks').evaluate((m) => {
      const box = m.getBoundingClientRect();
      const bs = [...m.querySelectorAll('button')].map((b) => {
        const r = document.createRange(); r.selectNodeContents(b);
        const rects = [...r.getClientRects()], br = b.getBoundingClientRect(), cs = getComputedStyle(b);
        return {
          label: b.textContent!.replace(/\u00a0/g, ' ').trim(), left: br.left, right: br.right, top: Math.round(br.top), width: br.width, height: br.height,
          lines: new Set(rects.map((x) => Math.round(x.top))).size, font: cs.fontSize, wrap: cs.whiteSpace, pad: `${cs.paddingTop} ${cs.paddingLeft}`,
          room: Math.min(Math.min(...rects.map((x) => x.left)) - br.left, br.right - Math.max(...rects.map((x) => x.right))),
          out: b.scrollWidth > b.clientWidth + 1,
        };
      });
      return { left: box.left, width: box.width, gap: getComputedStyle(m).columnGap, bs };
    });

  for (const design of ['camellia', 'crystal', 'pet'] as const)
    for (const lang of ['ru', 'en'] as const)
      for (const w of [320, 360, 390, 430, 768, 1280])
        test(`${design}, ${lang.toUpperCase()} at ${w} px: 16 px labels on one line, 44 px buttons, ${w < 400 ? 'the third on a row of its own' : w >= 430 ? 'one row' : ''} (П-4)`, async ({ page }) => {
          await page.setViewportSize({ width: w, height: 800 });
          await openAt(page, noonOf(day(1, 2)), { lang, state: { h: habit(['d'], { start: day(1, 1), design }) } });
          const { left, width, gap, bs } = await measure(page);
          expect(bs.map((b) => b.label)).toEqual(lang === 'ru' ? ['Сделано', 'По минимуму', 'Не вышло'] : ['Done', 'The minimum', 'Didn’t happen']);
          for (const b of bs) {
            expect(b.font, `«${b.label}»: 16 px`).toBe('16px');
            expect(b.wrap, `«${b.label}»: never wraps`).toBe('nowrap');
            expect(b.lines, `«${b.label}»: one line`).toBe(1);
            expect(b.pad, `«${b.label}»: padding`).toBe('8px 12px');
            expect(Math.round(b.height), `«${b.label}»: 44 px tall`).toBe(44);
            expect(b.out, `«${b.label}» does not stick out`).toBe(false);
            expect(b.room, `«${b.label}»: air between the text and the edge`).toBeGreaterThanOrEqual(11);
            expect(b.left, `«${b.label}» inside the row`).toBeGreaterThanOrEqual(left - 0.5);
            expect(b.right, `«${b.label}» inside the row`).toBeLessThanOrEqual(left + width + 0.5);
          }
          expect(gap, '8 px between the buttons (П-9)').toBe('8px');
          expect(Math.abs(bs[1].left - bs[0].right - 8), 'measured: 8 px from the first button to the second (П-9)').toBeLessThanOrEqual(0.5);
          const rows = new Set(bs.map((b) => b.top)).size;
          if (w < 400) expect(rows, 'two rows').toBe(2);
          if (w >= 430) expect(rows, 'one row').toBe(1);
          if (rows === 2) {
            expect(bs[0].top, 'the first two share the first row').toBe(bs[1].top);
            expect(bs[2].top, 'the third goes below').toBeGreaterThan(bs[0].top);
            expect(Math.abs(bs[2].width - width), 'the third takes the row whole').toBeLessThanOrEqual(1);
            expect(Math.abs(bs[0].left - left) + Math.abs(bs[1].right - (left + width)), 'the first row is filled').toBeLessThanOrEqual(2);
          } else expect(Math.abs(bs[2].right - (left + width)), 'one row, filled').toBeLessThanOrEqual(1);
        });
});

// Б-37 was fixed in 31a2b68: short words and numbers are glued with U+00A0, as in the other calendars.
test.describe('Одна привычка · line wrapping @ui', () => {
  for (const lang of ['ru', 'en'] as const) {
    const o = { shortWords: lang === 'ru' };
    test(`${lang.toUpperCase()}: the start form`, async ({ page }) => {
      await openAt(page, noonOf(day(1, 5)), { lang });
      expect(await hangingAtWidths(page, '#app', TYPO_WIDTHS, o)).toEqual([]);
    });

    // П-4 (fixed in 3b4a03a): the check-in labels stay on one line, so no «По ⏎ минимуму» or «Не ⏎ вышло» either
    test(`${lang.toUpperCase()}: a window`, async ({ page }) => {
      await openAt(page, noonOf(day(1, 5)), { lang, state: STARTED });
      expect(await hangingAtWidths(page, '#app', TYPO_WIDTHS, o)).toEqual([]);
    });

    test(`${lang.toUpperCase()}: before the start`, async ({ page }) => {
      await openAt(page, '2026-12-15T12:00', { lang });
      expect(await hangingAtWidths(page, '#app', TYPO_WIDTHS, o)).toEqual([]);
    });
  }

  test('the typography script glues with a no-break space (Б-37), but never inside the fields', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await expect(page.locator('.lead')).toBeVisible();
    // a short word glued to the next one, e.g. «и маленькое» (the lead's wording changed in 929c585)
    expect(await page.locator('.lead').first().evaluate((e) => /(^|[\s«])[а-яё]{1,2}\u00a0/i.test(e.textContent ?? ''))).toBe(true);
    await p.name.fill('бегать по утрам');
    await p.mini.fill('и в дождь');
    await expect(p.name).toHaveValue('бегать по утрам');
    await expect(p.mini).toHaveValue('и в дождь');
  });
});
