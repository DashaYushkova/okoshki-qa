import { test, expect } from '../../src/fixtures/test';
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

/** Neither way of copying works from now on, on a page that is already open (no new page load). */
const failFromNow = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new DOMException('denied', 'NotAllowedError')) } });
    document.execCommand = () => false;
  });

/**
 * The copy message against its sheet, and what the page's rule (c68fc48, Б-56) says its classes must be: 11 px (`sm`)
 * only when the message at 13 px plus 8 px is wider than the sheet, a wrap to two lines (`wr`) only when it does not
 * fit at 11 px either. The natural widths are measured on hidden copies of the message, so the check holds whatever
 * the system font of the machine (DejaVu Sans in CI, a narrower one in a local container).
 */
const measureMsg = (msg: import('@playwright/test').Locator) =>
  msg.evaluate((m) => {
    const sheet = m.closest('.page') as HTMLElement, s = sheet.getBoundingClientRect(), b = m.getBoundingClientRect(), cs = getComputedStyle(m);
    const natural = (sm: boolean) => {
      const c = m.cloneNode(true) as HTMLElement;
      c.classList.remove('sm', 'wr');
      c.removeAttribute('role'); // a hidden twin, not a second live region
      if (sm) c.classList.add('sm');
      c.style.visibility = 'hidden';
      m.parentElement!.append(c);
      const w = c.offsetWidth;
      c.remove();
      return w;
    };
    const range = document.createRange();
    range.selectNodeContents(m);
    return {
      inset: { left: b.left - s.left, right: s.right - b.right, top: b.top - s.top, bottom: s.bottom - b.bottom },
      sheet: sheet.clientWidth, msg: Math.round(b.width), at13: natural(false), at11: natural(true),
      sm: m.classList.contains('sm'), wr: m.classList.contains('wr'), font: cs.fontSize,
      lines: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size, over: m.scrollWidth > m.clientWidth + 1,
    };
  });

// Б-52 (11 Dec 2026): «Фраза скопирована» was 155 px on one line and was cut by a sheet narrower than that on short
// phones (iPhone SE and iPhone 8 in Safari, 320×460 / 375×553). Fixed on the stand in e49c70b: «Скопировано» / "Copied".
// Б-56 (12 Dec 2026): with the stand panel the sheet is 118–124 px on the three short screens in the paper and glass
// styles, and «Скопировано» (125 px in the Linux font of CI) still did not fit. Fixed on the stand in c68fc48 (13 Dec
// 2026): 11 px on a sheet narrower than the message, and the copy error («Не получилось скопировать», 205 px even at
// 11 px) wraps to two lines inside the sheet. Production gets it with the next release; there are no sheets there before
// 1 January, so it is checked on the stand only. Widths depend on the system font: CI is the reference.
test.describe('Слово дня · the copy message fits the sheet (Б-52, Б-56) @ui', () => {
  test.use({ reducedMotion: 'reduce' });
  // one test per style and language, six screens each: all 36 in one test did not fit the 45 s limit in WebKit
  // (run 48950638268, 12 Dec 2026), the six screens of one style do
  for (const theme of ['paper', 'neon', 'glass'] as const)
  for (const lang of ['ru', 'en'] as const)
  test(`${lang === 'ru' ? '«Скопировано»' : '"Copied"'} stays inside the sheet on one line, short screens included, and so does the copy error: ${theme} ${lang.toUpperCase()}`, async ({ page, browserName }) => {
    test.slow(browserName === 'webkit', 'six page loads in one test');
    const ok = lang === 'ru' ? 'Скопировано' : 'Copied', fail = lang === 'ru' ? 'Не получилось скопировать' : 'Couldn’t copy';
    for (const [w, h] of [[320, 460], [320, 568], [375, 553], [360, 640], [390, 844], [1280, 720]] as const) {
      await page.setViewportSize({ width: w, height: h });
      const slovo = await openStand(page, 5, { idx: 4, lang, seed: { 'slovo-2027-hinted': true, 'slovo-theme': JSON.stringify(theme) } });
      // the message stays on for 2 s of page time (a setTimeout); WebKit in CI sometimes took longer than that from the
      // press to the class check, and «Скопировано» had already lost «on» (iphone-15, run 49988800865, 17 Dec 2026):
      // the page clock holds still while the message is checked and measured
      await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
      for (const kind of ['ok', 'fail'] as const) {
        if (kind === 'fail') await failFromNow(page);
        await slovo.press(slovo.copy);
        await expect(slovo.copyMsg).toHaveText(kind === 'ok' ? ok : fail);
        await expect(slovo.copyMsg).toHaveClass(/\bon\b/);
        const r = await measureMsg(slovo.copyMsg);
        const where = `${theme} ${lang.toUpperCase()} ${w}×${h}, ${kind === 'ok' ? `«${ok}»` : 'the copy error'}: ${r.msg} px on a ${r.sheet} px sheet (${r.at13} px at 13 px, ${r.at11} px at 11 px)`;
        for (const [side, gap] of Object.entries(r.inset)) expect(gap, `${where}: inside the sheet, ${side} edge`).toBeGreaterThanOrEqual(0);
        // Б-60 (fixed in 7f757dc): the wrapped copy error's plate is the sheet minus 8 px, so «Не получилось» (glued, 95 px
        // in the Linux font of CI) fits on the 118 px sheets too
        expect(r.over, `${where}: the text does not overflow the plate (Б-60, fixed in 7f757dc)`).toBe(false);
        expect(r.sm, `${where}: 11 px only when 13 px + 8 px is wider than the sheet`).toBe(r.at13 + 8 > r.sheet);
        expect(r.wr, `${where}: two lines only when 11 px does not fit either`).toBe(r.sm && r.at11 + 8 > r.sheet);
        expect(r.font, `${where}: font size`).toBe(r.sm ? '11px' : '13px');
        // `wr` lets the message wrap on a plate of the sheet minus 8 px with 6 px sides (7f757dc): «Не получилось
        // скопировать» takes two lines there, a shorter one such as "Couldn’t copy" (111 px at 11 px in the CI font, one
        // px too wide for the 118 px sheets with the usual sides) still fits one; never more than two
        if (r.wr) expect(r.lines, `${where}: lines`).toBeLessThanOrEqual(2);
        else expect(r.lines, `${where}: lines`).toBe(1);
        if (kind === 'fail' && lang === 'ru' && r.wr) expect(r.lines, `${where}: «${fail}» on two lines`).toBe(2);
        if (kind === 'ok') {
          expect(r.wr, `${where}: «${ok}» never wraps`).toBe(false);
          if (lang === 'en') expect(r.font, `${where}: "Copied" is 13 px everywhere`).toBe('13px');
        }
      }
      await page.clock.resume();
    }
  });
});

/** WCAG contrast ratio of two colours; the plate is laid over black and over white, and the worse of the two counts. */
const contrastOverAnything = (fg: string, bg: string) => {
  const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
  const [fr, fgG, fb] = parse(fg), [br, bgG, bb, ba = 1] = parse(bg);
  const lum = (rgb: number[]) => {
    const [r, g, b] = rgb.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const text = lum([fr, fgG, fb]);
  return Math.min(...[0, 255].map((under) => ratio(text, lum([br, bgG, bb].map((v) => v * ba + under * (1 - ba))))));
};

// Б-56, fixed on the stand in c68fc48 (13 Dec 2026): the message was a dark plate with white text in every style; now
// a light plate in the tone of the style (colours from the Б-56 record), the copy error on the same plate.
test.describe('Слово дня · the copy message plate (Б-56) @ui', () => {
  test.use({ reducedMotion: 'reduce' });
  const PLATE = {
    paper: { bg: 'rgb(255, 250, 241)', fg: 'rgb(74, 52, 38)', blur: 'none' },
    neon: { bg: 'rgb(255, 230, 251)', fg: 'rgb(90, 31, 116)', blur: 'none' },
    glass: { bg: 'rgba(232, 234, 255, 0.92)', fg: 'rgb(58, 61, 140)', blur: 'blur(8px)' },
  } as const;

  // one test per style: a seeded style sticks to the page for every later load of the same test (seedStorage sets
  // only what is missing)
  for (const theme of ['paper', 'neon', 'glass'] as const)
  test(`a light plate in the tone of the style, text contrast at least 4.5:1, the copy error on the same plate: ${theme}`, async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 4, seed: { 'slovo-2027-hinted': true, 'slovo-theme': JSON.stringify(theme) } });
    const body = await page.locator('body').evaluate((b) => [b.classList.contains('th-neon'), b.classList.contains('th-glass')]);
    expect(body, `${theme}: the style is on`).toEqual([theme === 'neon', theme === 'glass']);
    const look = () =>
      slovo.copyMsg.evaluate((m) => {
        const cs = getComputedStyle(m) as CSSStyleDeclaration & { webkitBackdropFilter?: string };
        const blur = cs.backdropFilter && cs.backdropFilter !== 'none' ? cs.backdropFilter : cs.webkitBackdropFilter || cs.backdropFilter || 'none';
        return { bg: cs.backgroundColor, fg: cs.color, blur };
      });
    await slovo.press(slovo.copy);
    await expect(slovo.copyMsg).toHaveText('Скопировано');
    const okLook = await look();
    expect(okLook, `${theme}: plate colours`).toEqual(PLATE[theme]);
    const ratio = contrastOverAnything(okLook.fg, okLook.bg);
    expect(ratio, `${theme}: contrast ${ratio.toFixed(1)}:1`).toBeGreaterThanOrEqual(4.5);
    await failFromNow(page);
    await slovo.press(slovo.copy);
    await expect(slovo.copyMsg).toHaveText('Не получилось скопировать');
    expect(await look(), `${theme}: the copy error is on the same plate`).toEqual(okLook);
  });
});
