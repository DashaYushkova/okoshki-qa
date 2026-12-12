import { expectKnownBug, test, expect } from '../../src/fixtures/test';
import { readStorage } from '../../src/utils/storage';
import { openStand } from './helpers';

/**
 * «Скопировать фразу» (site 743e1ad, bug list Б-12): text selection stays off, so a button left of the heart
 * copies the sheet's phrase in one line. On the stand a phrase is a placeholder («Страница 2»); to check how
 * a real phrase is put together the test writes its own words into the placeholder sheet, never real content.
 */
test.use({ reducedMotion: 'reduce' });

const CHECK_PATH = 'M5 12.6l4.6 4.6L19 7.6';
/** Clipboard API gone (or refusing), so the page has to fall back to execCommand('copy'). */
const noClipboardApi = (page: import('@playwright/test').Page) =>
  page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new DOMException('denied', 'NotAllowedError')) } });
  });
/** Neither way works: the page must say so. */
const copyFails = (page: import('@playwright/test').Page) =>
  page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new DOMException('denied', 'NotAllowedError')) } });
    document.execCommand = () => false;
  });

test.describe('Слово дня · copy the phrase @e2e', () => {
  test('a copy button sits left of the heart, the same size, with a name', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await expect(slovo.copy).toHaveAttribute('aria-label', 'Скопировать фразу');
    await expect(slovo.copy).toHaveAttribute('type', 'button');
    expect(await slovo.top.locator('.top .acts button').evaluateAll((b) => b.map((x) => x.className.split(' ')[0]))).toEqual(['cp', 'fav']);
    const [c, f] = [(await slovo.copy.boundingBox())!, (await slovo.fav.boundingBox())!];
    // 42 px, or 34 px wide on a small sheet (02c9307): the same as the heart either way
    expect([Math.round(c.width), Math.round(c.height)]).toEqual([Math.round(f.width), Math.round(f.height)]);
    expect(Math.round(c.width)).toBeGreaterThanOrEqual(34);
    expect(c.x + c.width).toBeLessThanOrEqual(f.x + 1);
    expect(Math.abs(c.y - f.y)).toBeLessThan(2);
    const look = (l: typeof slovo.copy) => l.evaluate((b) => { const cs = getComputedStyle(b); return [cs.color, cs.opacity]; });
    expect(await look(slovo.copy)).toEqual(await look(slovo.fav));
  });

  test('it copies the phrase only, in one line', async ({ page, clipboard }) => {
    const slovo = await openStand(page, 3, { idx: 1 });
    await slovo.press(slovo.copy);
    expect(await clipboard.texts()).toEqual(['Страница 2']); // no date, no weekday, no signature, no link
  });

  test('the key word goes in capitals and the three parts are joined by single spaces', async ({ page, clipboard }) => {
    const slovo = await openStand(page, 3, { idx: 1 });
    await slovo.top.evaluate((el) => {
      el.querySelector('.pre')!.textContent = 'здесь  будет';
      el.querySelector('.key span')!.textContent = 'слово';
      const post = document.createElement('div');
      post.className = 'post';
      post.textContent = ' фраза\n дня ';
      el.querySelector('.phrase')!.append(post);
    });
    await slovo.press(slovo.copy);
    expect(await clipboard.texts()).toEqual(['здесь будет СЛОВО фраза дня']);
  });

  test('«Скопировано» for two seconds, the icon turns into a tick and back (bug 52: was «Фраза скопирована»)', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await expect(slovo.copyMsg).toHaveAttribute('role', 'status');
    await expect(slovo.copyMsg).toBeEmpty();
    await slovo.press(slovo.copy);
    await expect(slovo.copy).toHaveClass(/\bok\b/);
    await expect(slovo.copy.locator('path')).toHaveAttribute('d', CHECK_PATH);
    await expect(slovo.copyMsg).toHaveText('Скопировано');
    await expect(slovo.copyMsg).toHaveClass(/\bon\b/);
    await expect(slovo.copyMsg).toBeVisible();
    await page.clock.runFor(2_400);
    await expect(slovo.copy).not.toHaveClass(/\bok\b/);
    await expect(slovo.copy.locator('path')).not.toHaveAttribute('d', CHECK_PATH);
    await expect(slovo.copy).toBeVisible();
    await expect(slovo.copyMsg).not.toHaveClass(/\bon\b/);
    await expect(slovo.copyMsg).toBeEmpty();
  });

  test('the tick stays visible in place of the copy icon (fixed 8 Dec 2026, Б-15)', async ({ page }) => {
    const slovo = await openStand(page, 5);
    const before = (await slovo.copy.boundingBox())!;
    await slovo.press(slovo.copy);
    await expect(slovo.copy).toHaveClass(/\bok\b/);
    // one-shot reads: the tick lasts only two seconds, so a retrying assertion would wait it out
    expect(await slovo.copy.isVisible()).toBe(true);
    const after = await slovo.copy.evaluate((b) => { const r = b.getBoundingClientRect(); return [r.x, r.y, r.width]; });
    expect(after).toEqual([before.x, before.y, before.width]);
  });

  test('the button keeps the keyboard focus after copying, so Space does not tear the sheet (fixed 8 Dec 2026, Б-15)', async ({ page }) => {
    const slovo = await openStand(page, 6, { idx: 2 });
    await slovo.copy.focus();
    await page.keyboard.press('Enter');
    await expect(slovo.copyMsg).toHaveText('Скопировано');
    // let the browser render a few frames inside the two seconds of the tick: that is when it drops the focus
    await page.evaluate(async () => { const t = performance.now(); while (performance.now() - t < 1200) await new Promise((r) => requestAnimationFrame(r)); });
    expect(await slovo.copy.evaluate((b) => b === document.activeElement)).toBe(true);
    await page.keyboard.press(' ');
    await page.waitForTimeout(400);
    expect(await slovo.topIndex()).toBe(2);
  });

  test('copying never tears the sheet and never sets the heart', async ({ page, clipboard }) => {
    const slovo = await openStand(page, 6, { idx: 2 });
    await slovo.press(slovo.copy);
    await expect(slovo.copyMsg).toHaveText('Скопировано');
    expect(await slovo.topIndex()).toBe(2);
    await expect(slovo.date).toHaveText(/^3\s*января/);
    await expect(slovo.fav).toHaveAttribute('aria-pressed', 'false');
    expect(await slovo.favNumber()).toBe(0);
    expect(await readStorage(page, 'slovo-2027-fav', { stand: true })).toBeNull();
    expect(await clipboard.texts()).toHaveLength(1);
  });

  for (const [name, key] of [['Enter', 'Enter'], ['Space', ' ']] as const) {
    test(`${name} on the focused button copies too, without tearing`, async ({ page, clipboard }) => {
      const slovo = await openStand(page, 6, { idx: 2 });
      await slovo.copy.focus();
      await page.keyboard.press(key);
      await expect.poll(() => clipboard.texts()).toEqual(['Страница 3']);
      await page.waitForTimeout(300);
      expect(await slovo.topIndex()).toBe(2);
    });
  }

  test('Space on the focused heart presses the heart instead of tearing the sheet', async ({ page }) => {
    const slovo = await openStand(page, 6, { idx: 2 });
    await slovo.fav.focus();
    await page.keyboard.press(' ');
    await expect(slovo.fav).toHaveAttribute('aria-pressed', 'true');
    expect(await slovo.topIndex()).toBe(2);
  });

  test('Space with no button in focus still tears the sheet', async ({ page }) => {
    const slovo = await openStand(page, 6, { idx: 2 });
    await page.locator('body').focus();
    await slovo.tearByKey('Space');
    await expect.poll(() => slovo.topIndex()).toBe(3);
  });

  test('without the Clipboard API it falls back to execCommand and still says copied', async ({ page, clipboard }) => {
    await noClipboardApi(page);
    const slovo = await openStand(page, 3, { idx: 1 });
    await slovo.press(slovo.copy);
    await expect(slovo.copyMsg).toHaveText('Скопировано');
    expect(await clipboard.texts()).toEqual(['Страница 2']);
    await expect(page.locator('body > textarea')).toHaveCount(0); // the helper field is removed again
  });

  test('when copying fails it says so and keeps the copy icon', async ({ page }) => {
    await copyFails(page);
    const slovo = await openStand(page, 5);
    await slovo.press(slovo.copy);
    await expect(slovo.copyMsg).toHaveText('Не получилось скопировать');
    await expect(slovo.copy).not.toHaveClass(/\bok\b/);
    await expect(slovo.copy.locator('path')).not.toHaveAttribute('d', CHECK_PATH);
  });

  test('in English: the name and both messages', async ({ page }) => {
    const slovo = await openStand(page, 5, { lang: 'en' });
    await expect(slovo.copy).toHaveAttribute('aria-label', 'Copy the phrase');
    await slovo.press(slovo.copy);
    await expect(slovo.copyMsg).toHaveText('Copied');
  });

  test('in English a failed copy says «Couldn’t copy»', async ({ page }) => {
    await copyFails(page);
    const slovo = await openStand(page, 5, { lang: 'en' });
    await slovo.press(slovo.copy);
    await expect(slovo.copyMsg).toHaveText('Couldn’t copy');
  });

  test('the cover has no copy button', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: -1 });
    await expect(slovo.cover).toBeVisible();
    await expect(page.locator('#stack .page button.cp')).toHaveCount(await page.locator('#stack .page:not(.cover)').count());
    await expect(slovo.cover.locator('button.cp')).toHaveCount(0);
  });

  test('a sheet of an earlier day has the button too', async ({ page, clipboard }) => {
    const slovo = await openStand(page, 6);
    await slovo.press(slovo.back);
    await expect(slovo.date).toHaveText(/^5\s*января/);
    await slovo.press(slovo.copy);
    expect(await clipboard.texts()).toEqual(['Страница 5']);
  });

  test('a sheet opened from the favourites has the button alone, at the right edge, and it copies', async ({ page, clipboard }) => {
    const slovo = await openStand(page, 9, { seed: { 'slovo-2027-fav': [3] } });
    // where the heart sits on the calendar's own sheet: the last button of the top row, the same inset as the sheet's edge
    await slovo.animationsDone();
    const heart = await page.locator('#stack .page:not(.fly)').first().evaluate((pg) => { const f = pg.querySelector('button.fav')!.getBoundingClientRect(), r = pg.getBoundingClientRect(); return { inset: r.right - f.right, width: r.width }; });
    await slovo.press(slovo.favs);
    await slovo.press(slovo.favMinis.first());
    const cp = slovo.viewPage.locator('button.cp');
    await expect(cp).toHaveCount(1);
    await expect(slovo.viewPage.locator('button.fav')).toHaveCount(0);
    await slovo.animationsDone();
    // measured in one go, so the opening animation of the view cannot move one box between two reads
    const view = await slovo.viewPage.evaluate((pg) => { const b = pg.querySelector('button.cp')!.getBoundingClientRect(), r = pg.getBoundingClientRect(); return { inset: r.right - b.right, width: r.width }; });
    // the copy button takes the heart's place: as far from the right edge as the heart on a sheet of the same size
    // (12 px on smaller sheets, 8 px on large ones). Was «8 % of the sheet», true only while the smallest sheet was
    // ~150 px; since 3b4a03a the stand's sheet on 320×568 is 126 px, where the same 12 px are 9.5 %.
    expect(Math.abs(view.width - heart.width), 'the saved sheet is as big as the calendar\'s own').toBeLessThanOrEqual(1);
    expect(Math.abs(view.inset - heart.inset), `copy button ${view.inset} px from the edge, the heart ${heart.inset} px`).toBeLessThanOrEqual(0.5);
    expect(view.inset).toBeLessThanOrEqual(12.5);
    await slovo.press(cp);
    expect(await clipboard.texts()).toEqual(['Страница 4']);
    await expect(slovo.viewPage.locator('.cpmsg')).toHaveText('Скопировано');
    await expect(slovo.view).toHaveClass(/\bon\b/);
  });

  test('text on the page still cannot be selected', async ({ page }) => {
    await openStand(page, 5);
    expect(await page.evaluate(() => getComputedStyle(document.body).userSelect || getComputedStyle(document.body).webkitUserSelect)).toBe('none');
  });
});

// Б-52 (11 Dec 2026): «Фраза скопирована» was 155 px on one line and was cut by a sheet narrower than that on short
// phones (iPhone SE and iPhone 8 in Safari, 320×460 / 375×553). Fixed on the stand in e49c70b (Dasha, 11 Dec 2026, 23:00):
// «Скопировано» / "Copied" (about 113 / 71 px), now an ordinary check on the same screens, in every style. Production
// gets it with the next release; there are no sheets there before 1 January, so it is checked on the stand only.
test.describe('Слово дня · the copy message fits the sheet (Б-52) @ui', () => {
  test.use({ reducedMotion: 'reduce' });
  // one test per style and language, six screens each: all 36 in one test did not fit the 45 s limit in WebKit
  // (run 48950638268, 12 Dec 2026), the six screens of one style do
  for (const theme of ['paper', 'neon', 'glass'] as const)
  for (const lang of ['ru', 'en'] as const)
  test(`${lang === 'ru' ? '«Скопировано»' : '"Copied"'} stays inside the sheet on one line, short screens included: ${theme} ${lang.toUpperCase()}`, async ({ page, browserName }) => {
    test.slow(browserName === 'webkit', 'six page loads in one test');
    const cut: string[] = [], cutShortRu: string[] = [];
    for (const [w, h] of [[320, 460], [320, 568], [375, 553], [360, 640], [390, 844], [1280, 720]] as const) {
      await page.setViewportSize({ width: w, height: h });
      const slovo = await openStand(page, 5, { idx: 4, lang, seed: { 'slovo-2027-hinted': true, 'slovo-theme': JSON.stringify(theme) } });
      await slovo.press(slovo.copy);
      await expect(slovo.copyMsg).toHaveText(lang === 'ru' ? 'Скопировано' : 'Copied');
      await expect(slovo.copyMsg).toHaveClass(/\bon\b/);
      const r = await slovo.copyMsg.evaluate((m) => { const s = m.closest('.page')!.getBoundingClientRect(), b = m.getBoundingClientRect(); return { left: b.left - s.left, right: s.right - b.right, sheet: Math.round(s.width), msg: Math.round(b.width), lines: m.getClientRects().length, over: m.scrollWidth > m.clientWidth + 1 }; });
      const miss = r.left < 0 || r.right < 0 || r.over || r.lines !== 1;
      // 320×460, 320×568, 375×553: the stand panel leaves a 118–124 px sheet in the paper and glass styles (Б-56);
      // the neon sheet is wider and «Скопировано» fits there on every device (run 48956541524), an ordinary check
      const short = lang === 'ru' && theme !== 'neon' && h < 600;
      if (miss) (short ? cutShortRu : cut).push(`${theme} ${lang.toUpperCase()} ${w}×${h}: message ${r.msg} px on a ${r.sheet} px sheet, ${r.lines} line(s)${r.over ? ', text overflows' : ''}`);
    }
    expect(cut, 'the message is cut by the sheet (bug 52)').toEqual([]);
    // Б-56 (12 Dec 2026, found by this check in CI): the message is set in the system font (system-ui, 13 px, 600), so
    // its width depends on the platform: 125 px with the Linux font of CI, 113 px in a local container. On the stand
    // the panel leaves a 118–124 px sheet on the three short screens. Without the panel (the live site) a sheet is at
    // least 150 px wide. Checked as a known bug in CI only, where the font is the one the bug shows with.
    if (lang !== 'ru' || theme === 'neon') return;
    if (process.env.CI) await expectKnownBug('Б-56', () => expect(cutShortRu, '«Скопировано» on the short screens of the stand').toEqual([]));
    else test.info().annotations.push({ type: 'note', description: `Б-56 is checked in CI only (system font); here: ${cutShortRu.length ? cutShortRu.join('; ') : 'fits'}` });
  });
});
