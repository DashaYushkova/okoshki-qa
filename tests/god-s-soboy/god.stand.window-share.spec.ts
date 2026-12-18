import { test, expect } from '../../src/fixtures/test';
import type { Page } from '@playwright/test';
import { copiedSoFar, fakeShareSheet, isCoarse, noShareSheet, sharedSoFar, telegramOnClick } from '../../src/utils/share';
import { jan, openStand, openStandAt } from './helpers';

/**
 * «Поделиться окошком» and the growing answer fields of an open window (stand a7eec01 … ed829ed, Dasha, 18 Dec 2026,
 * 11:11–11:53; a reader's idea). Under the fields: Telegram and «Ещё» everywhere, Instagram (a story picture of the
 * window) on phones; on phones the buttons are round icons. «С моим ответом» shows only when the window has an
 * answer and puts the answer into what is shared. Stand placeholders only.
 */
const SITE = { ru: 'https://okoshki.space/god-s-soboy/', en: 'https://okoshki.space/god-s-soboy/?lang=en' };
const TRY = { ru: 'Ответь и ты:', en: 'Answer it too:' };
const MY = { ru: 'Мой ответ:', en: 'My answer:' };
const NAMES = { ru: { tg: 'Телеграм', ig: 'Инстаграм', more: 'Ещё' }, en: { tg: 'Telegram', ig: 'Instagram', more: 'More' } };

const row = (page: Page) => page.locator('#sheet .wsh');
const withAnswer = (page: Page) => page.locator('#sheet .wsh .wa');
const firstText = (page: Page) => page.locator('#sheet textarea[data-i]').first();

/** The window of 15 January (all stand windows have a free-text field). */
async function openWindow(page: Page, lang: 'ru' | 'en' = 'ru') {
  const god = await openStand(page, 15, { lang });
  await god.openDoor(jan(15));
  return god;
}

test.describe('Год с собой · «Поделиться окошком» (stand) @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: the row under the fields — words on a computer, round icons on a phone, no WhatsApp`, async ({ page }) => {
      await openWindow(page, lang);
      await expect(row(page).locator('.wl')).toHaveText(lang === 'ru' ? 'Поделиться окошком' : 'Share this window');
      const coarse = await isCoarse(page);
      const keys = await row(page).locator('[data-wsh]').evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset.wsh));
      expect(keys, coarse ? 'phone: Telegram, Instagram, «Ещё»' : 'computer: Telegram and «Ещё»').toEqual(coarse ? ['tg', 'ig', 'more'] : ['tg', 'more']);
      await expect(row(page).locator('[data-wsh=wa]'), 'WhatsApp comes in January').toHaveCount(0);
      await expect(withAnswer(page), 'no «С моим ответом» while the window is empty').toBeHidden();
      for (const k of keys as ('tg' | 'ig' | 'more')[]) {
        const b = row(page).locator(`[data-wsh=${k}]`);
        await expect(b).toHaveAttribute('aria-label', NAMES[lang][k]);
        if (coarse) {
          const box = await b.boundingBox();
          expect(box && [Math.round(box.width), Math.round(box.height)], `${k}: a 48 px round icon`).toEqual([48, 48]);
          await expect(b.locator('span'), `${k}: the word is hidden`).toBeHidden();
        } else await expect(b.locator('span'), `${k}: the word is shown`).toHaveText(NAMES[lang][k]);
      }
      await expect(row(page)).toHaveClass(coarse ? /\bico\b/ : /^(?!.*\bico\b)/);
    });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: Telegram gets the calendar, the date, the window and the link — the answer only when ticked`, async ({ page }) => {
      await openWindow(page, lang);
      const tg = row(page).locator('[data-wsh=tg]');
      const empty = (await telegramOnClick(page, tg)).url ?? '';
      const lines = empty.split('\n');
      expect(lines[0], 'first line: «<calendar> · <date>»').toMatch(/ · /);
      expect(lines[1], 'then a blank line').toBe('');
      expect(lines.at(-1), 'ends with the invitation and the link').toBe(`${TRY[lang]} ${SITE[lang]}`);
      expect(empty, 'an empty window: no answer part').not.toContain(MY[lang]);

      await firstText(page).fill('QA answer line');
      await expect(withAnswer(page), '«С моим ответом» appears at once').toBeVisible();
      await expect(withAnswer(page).locator('#wshA')).not.toBeChecked();
      expect((await telegramOnClick(page, tg)).url ?? '', 'not ticked: the answer stays out').not.toContain('QA answer line');

      await withAnswer(page).locator('#wshA').check();
      const full = (await telegramOnClick(page, tg)).url ?? '';
      expect(full, 'ticked: «Мой ответ:» and the answer').toContain(`\n${MY[lang]}\n`);
      expect(full).toContain('QA answer line');
      expect(full.split('\n').at(-1)).toBe(`${TRY[lang]} ${SITE[lang]}`);

      await firstText(page).fill('');
      await expect(withAnswer(page), 'everything erased: hidden again').toBeHidden();
      await expect(withAnswer(page).locator('#wshA'), '…and unticked').not.toBeChecked();
    });

  test('the «С моим ответом» box is light: white with a lilac border, red with a white mark when ticked', async ({ page }) => {
    await openWindow(page);
    await firstText(page).fill('QA answer');
    const box = withAnswer(page).locator('#wshA');
    const look = () => box.evaluate((e) => {
      const s = getComputedStyle(e);
      return { appearance: s.appearance, bg: s.backgroundColor, border: s.borderTopColor, w: e.getBoundingClientRect().width };
    });
    expect(await look()).toEqual({ appearance: 'none', bg: 'rgb(255, 255, 255)', border: 'rgb(205, 183, 214)', w: 20 });
    await box.check();
    expect(await look()).toMatchObject({ bg: 'rgb(200, 57, 42)', border: 'rgb(200, 57, 42)' });
  });

  test('«Ещё» hands the share sheet the same text as Telegram', async ({ page }) => {
    await fakeShareSheet(page);
    await openWindow(page);
    await firstText(page).fill('QA answer');
    await withAnswer(page).locator('#wshA').check();
    const tgText = (await telegramOnClick(page, row(page).locator('[data-wsh=tg]'))).url;
    await row(page).locator('[data-wsh=more]').click();
    await expect.poll(() => sharedSoFar(page)).toEqual([expect.objectContaining({ text: tgText })]);
  });

  test('without a share sheet «Ещё» copies the text: «Скопировано» in the toast on a phone, on the button on a computer', async ({ page, clipboard }) => {
    void clipboard;
    await noShareSheet(page);
    await openWindow(page);
    const more = row(page).locator('[data-wsh=more]');
    await more.click();
    await expect.poll(() => copiedSoFar(page)).toEqual([expect.stringContaining(`${TRY.ru} ${SITE.ru}`)]);
    if (await isCoarse(page)) {
      await expect(page.locator('#toast.on')).toHaveText('Скопировано');
      await expect(more.locator('span')).toBeHidden();
    } else await expect(more).toContainText('Скопировано');
  });

  test('phone: «Инстаграм» shares a 1080×1920 story picture of the window', async ({ page }) => {
    await fakeShareSheet(page, { files: true });
    await openWindow(page);
    test.skip(!(await isCoarse(page)), 'Instagram is only on phones');
    await row(page).locator('[data-wsh=ig]').click();
    await expect.poll(() => sharedSoFar(page), { timeout: 15_000 }).toEqual([
      expect.objectContaining({ files: [{ name: 'okoshki-god-s-soboy-window.png', type: 'image/png', width: 1080, height: 1920 }] }),
    ]);
  });
});

test.describe('Год с собой · «Поделиться окошком»: a long answer and t.me (stand 816f2ba) @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('long answers in every field: the Telegram link stays under 3000 characters, cut with «…»; «Ещё» gets the whole answer', async ({ page }) => {
    await fakeShareSheet(page);
    const god = await openStand(page, 1);
    await god.openDoor(jan(1));
    const long = 'QA long answer, word after word. '.repeat(60).trim();
    const fields = page.locator('#sheet textarea[data-i]');
    for (let i = 0; i < (await fields.count()); i++) await fields.nth(i).fill(long);
    await withAnswer(page).locator('#wshA').check();
    const tg = row(page).locator('[data-wsh=tg]');
    const msg = (await telegramOnClick(page, tg)).url ?? '';
    const href = (await tg.getAttribute('href')) ?? '';
    expect(href.length, 't.me link at most 3000 characters').toBeLessThanOrEqual(3000);
    expect(msg).toContain(`\n${MY.ru}\n`);
    expect(msg, 'the answer is cut with «…»').toContain('…');
    expect(msg.split('\n')[0], 'the header stays').toMatch(/ · /);
    expect(msg.split('\n').at(-1), 'the link stays').toBe(`${TRY.ru} ${SITE.ru}`);
    await row(page).locator('[data-wsh=more]').click();
    await expect.poll(async () => (await sharedSoFar(page)).at(-1)?.text ?? '').toContain(long);
    const shared = (await sharedSoFar(page)).at(-1)?.text ?? '';
    expect(shared, '«Ещё»: nothing cut').not.toContain('…');
    expect(shared.length).toBeGreaterThan(href.length);
  });

  test('a short answer goes to Telegram whole, without «…»', async ({ page }) => {
    await openWindow(page);
    await firstText(page).fill('QA short answer');
    await withAnswer(page).locator('#wshA').check();
    const msg = (await telegramOnClick(page, row(page).locator('[data-wsh=tg]'))).url ?? '';
    expect(msg).toContain(`\n${MY.ru}\n`);
    expect(msg, 'the whole answer, with its field name when the window has several fields').toMatch(/^(.+: )?QA short answer$/m);
    expect(msg).not.toContain('…');
  });
});

test.describe('Год с собой · answer fields grow downwards (stand) @ui', () => {
  test('one-line answers are one-row textareas; Enter and Shift+Enter start a new line; the field grows, no scroll', async ({ page }) => {
    const god = await openStand(page, 1);
    await god.openDoor(jan(1));
    const one = page.locator('#sheet textarea.one');
    expect(await one.count(), '1 January has one-line fields').toBeGreaterThan(0);
    await expect(page.locator('#sheet input[type=text]'), 'no <input type=text> left').toHaveCount(0);
    await expect(one.first()).toHaveAttribute('rows', '1');
    const f = one.first();
    const h0 = (await f.boundingBox())!.height;
    await f.click();
    await f.pressSequentially('a');
    await f.press('Enter');
    await f.pressSequentially('b');
    await f.press('Shift+Enter');
    await f.pressSequentially('c');
    await expect(f).toHaveValue('a\nb\nc');
    expect((await f.boundingBox())!.height, 'taller after two new lines').toBeGreaterThan(h0 + 20);
    await f.fill('word '.repeat(80));
    const m = await f.evaluate((e) => ({ sw: e.scrollWidth, cw: e.clientWidth, sh: e.scrollHeight, ch: e.clientHeight }));
    expect(m.sw, 'no sideways scroll').toBeLessThanOrEqual(m.cw);
    expect(m.sh, 'no inner scroll: the field holds all its text').toBeLessThanOrEqual(m.ch + 1);
  });

  test('every answer field: overflow hidden, no resize handle; big fields grow with the text too', async ({ page }) => {
    const god = await openStand(page, 1);
    await god.openDoor(jan(1));
    const all = page.locator('#sheet textarea[data-i]');
    const styles = await all.evaluateAll((l) => l.map((e) => [getComputedStyle(e).overflowY, getComputedStyle(e).resize]));
    for (const s of styles) expect(s).toEqual(['hidden', 'none']);
    const big = page.locator('#sheet textarea[data-i]:not(.one)').first();
    test.skip(!(await big.count()), 'no big field on the placeholder window');
    const h0 = (await big.boundingBox())!.height;
    await big.fill('line\n'.repeat(12));
    const r = await big.evaluate((e) => ({ sh: e.scrollHeight, ch: e.clientHeight }));
    expect(r.sh).toBeLessThanOrEqual(r.ch + 1);
    expect((await big.boundingBox())!.height).toBeGreaterThan(h0);
  });

  for (const w of [1280, 390])
    test(`${w} px: a growing field keeps the window in place and its end in view (1def954)`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      const god = await openStand(page, 1);
      await god.openDoor(jan(1));
      const sheet = page.locator('.sheet').first();
      const last = page.locator('#sheet textarea[data-i]').last();
      await last.scrollIntoViewIfNeeded();
      await last.click();
      const before = await sheet.evaluate((s) => s.scrollTop);
      await last.evaluate((t, text) => {
        const e = t as HTMLTextAreaElement;
        e.setRangeText(text, e.selectionStart, e.selectionEnd, 'end');
        e.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }));
      }, 'QA pasted text. '.repeat(80));
      const inView = () => Promise.all([sheet.evaluate((s) => s.getBoundingClientRect().bottom), last.evaluate((t) => t.getBoundingClientRect().bottom)])
        .then(([sb, tb]) => tb <= sb + 1);
      expect(await sheet.evaluate((s) => s.scrollTop), 'the window does not jump back up').toBeGreaterThanOrEqual(before - 1);
      expect(await inView(), 'the end of the field is inside the window').toBe(true);
      await last.pressSequentially('abc');
      await last.press('Enter');
      expect(await inView(), 'after typing and Enter too').toBe(true);

      const first = page.locator('#sheet textarea[data-i]').first();
      await first.fill('QA before\nQA after');
      await first.scrollIntoViewIfNeeded();
      await first.evaluate((t) => { const e = t as HTMLTextAreaElement; e.focus(); e.setSelectionRange(10, 10); });
      const top = await sheet.evaluate((s) => s.scrollTop);
      await page.keyboard.insertText('QA middle paste. '.repeat(40));
      expect(Math.abs((await sheet.evaluate((s) => s.scrollTop)) - top), 'paste into the middle of the first field: the window stays').toBeLessThanOrEqual(1);
    });
});

test.describe('Год с собой · opened doors (stand, a1cf43e) @ui', () => {
  test('an opened door shows only the number and «записано», centred; no window title', async ({ page }) => {
    await openStandAt(page, '2027-01-10', { answers: { [jan(3)]: 'QA' } });
    const door = page.locator(`[data-k="${jan(3)}"] .in, .door[data-k="${jan(3)}"] .in`).first();
    await expect(door.locator('i')).toBeHidden();
    const c = await door.evaluate((d) => {
      const r = d.getBoundingClientRect(), mid = (e: Element | null) => { const q = e!.getBoundingClientRect(); return q.left + q.width / 2; };
      return { door: r.left + r.width / 2, b: mid(d.querySelector('b')), em: mid(d.querySelector('em')) };
    });
    expect(Math.abs(c.b - c.door), 'number centred').toBeLessThanOrEqual(1);
    expect(Math.abs(c.em - c.door), '«записано» centred').toBeLessThanOrEqual(1);
    await expect(door.locator('em')).toBeVisible();
  });

  test('the book keeps the line breaks of an answer', async ({ page }) => {
    const god = await openStand(page, 15);
    await god.openDoor(jan(15));
    await firstText(page).fill('first\nsecond');
    await god.closeSheet();
    await god.openDoor(jan(15));
    const rv = page.locator('#sheet .rv, .ref .rv').first();
    if (await rv.count()) expect(await rv.evaluate((e) => getComputedStyle(e).whiteSpace)).toBe('pre-wrap');
    await expect(firstText(page)).toHaveValue('first\nsecond');
  });
});
