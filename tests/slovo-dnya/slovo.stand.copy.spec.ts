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
    expect([Math.round(c.width), Math.round(c.height)]).toEqual([42, 42]);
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

  test('«Фраза скопирована» for two seconds, the icon turns into a tick and back', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await expect(slovo.copyMsg).toHaveAttribute('role', 'status');
    await expect(slovo.copyMsg).toBeEmpty();
    await slovo.press(slovo.copy);
    await expect(slovo.copy).toHaveClass(/\bdone\b/);
    await expect(slovo.copy.locator('path')).toHaveAttribute('d', CHECK_PATH);
    await expect(slovo.copyMsg).toHaveText('Фраза скопирована');
    await expect(slovo.copyMsg).toHaveClass(/\bon\b/);
    await expect(slovo.copyMsg).toBeVisible();
    await page.clock.runFor(2_400);
    await expect(slovo.copy).not.toHaveClass(/\bdone\b/);
    await expect(slovo.copy.locator('path')).not.toHaveAttribute('d', CHECK_PATH);
    await expect(slovo.copy).toBeVisible();
    await expect(slovo.copyMsg).not.toHaveClass(/\bon\b/);
    await expect(slovo.copyMsg).toBeEmpty();
  });

  test('known issue: the tick stays visible in place of the copy icon', async ({ page }) => {
    test.fail(true, 'Б-15: the class «done» of the button is also the old end-of-year overlay rule .done{display:none;position:absolute}, so the button vanishes for two seconds');
    const slovo = await openStand(page, 5);
    const before = (await slovo.copy.boundingBox())!;
    await slovo.press(slovo.copy);
    await expect(slovo.copy).toHaveClass(/\bdone\b/);
    // one-shot reads: the tick lasts only two seconds, so a retrying assertion would wait it out
    expect(await slovo.copy.isVisible()).toBe(true);
    const after = await slovo.copy.evaluate((b) => { const r = b.getBoundingClientRect(); return [r.x, r.y, r.width]; });
    expect(after).toEqual([before.x, before.y, before.width]);
  });

  test('known issue: the button keeps the keyboard focus after copying, so Space does not tear the sheet', async ({ page }) => {
    test.fail(true, 'Б-15: the hidden button drops the focus to the page, and the next Space tears the sheet');
    const slovo = await openStand(page, 6, { idx: 2 });
    await slovo.copy.focus();
    await page.keyboard.press('Enter');
    await expect(slovo.copyMsg).toHaveText('Фраза скопирована');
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
    await expect(slovo.copyMsg).toHaveText('Фраза скопирована');
    expect(await slovo.topIndex()).toBe(2);
    await expect(slovo.date).toHaveText(/^3\s*января/);
    await expect(slovo.fav).toHaveAttribute('aria-pressed', 'false');
    await expect(slovo.favCount).toBeEmpty();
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
    await expect(slovo.copyMsg).toHaveText('Фраза скопирована');
    expect(await clipboard.texts()).toEqual(['Страница 2']);
    await expect(page.locator('body > textarea')).toHaveCount(0); // the helper field is removed again
  });

  test('when copying fails it says so and keeps the copy icon', async ({ page }) => {
    await copyFails(page);
    const slovo = await openStand(page, 5);
    await slovo.press(slovo.copy);
    await expect(slovo.copyMsg).toHaveText('Не получилось скопировать');
    await expect(slovo.copy).not.toHaveClass(/\bdone\b/);
    await expect(slovo.copy.locator('path')).not.toHaveAttribute('d', CHECK_PATH);
  });

  test('in English: the name and both messages', async ({ page }) => {
    const slovo = await openStand(page, 5, { lang: 'en' });
    await expect(slovo.copy).toHaveAttribute('aria-label', 'Copy the phrase');
    await slovo.press(slovo.copy);
    await expect(slovo.copyMsg).toHaveText('Phrase copied');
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
    await slovo.press(slovo.favs);
    await slovo.press(slovo.favMinis.first());
    const cp = slovo.viewPage.locator('button.cp');
    await expect(cp).toHaveCount(1);
    await expect(slovo.viewPage.locator('button.fav')).toHaveCount(0);
    await slovo.animationsDone();
    // measured in one go, so the opening animation of the view cannot move one box between two reads
    const gap = await slovo.viewPage.evaluate((pg) => { const b = pg.querySelector('button.cp')!.getBoundingClientRect(), r = pg.getBoundingClientRect(); return (r.right - b.right) / r.width; });
    expect(gap).toBeLessThan(0.08);
    await slovo.press(cp);
    expect(await clipboard.texts()).toEqual(['Страница 4']);
    await expect(slovo.viewPage.locator('.cpmsg')).toHaveText('Фраза скопирована');
    await expect(slovo.view).toHaveClass(/\bon\b/);
  });

  test('text on the page still cannot be selected', async ({ page }) => {
    await openStand(page, 5);
    expect(await page.evaluate(() => getComputedStyle(document.body).userSelect || getComputedStyle(document.body).webkitUserSelect)).toBe('none');
  });
});
