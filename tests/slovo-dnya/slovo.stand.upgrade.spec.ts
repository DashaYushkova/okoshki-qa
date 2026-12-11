import { test, expect } from '../../src/fixtures/test';
import { ROUTES } from '../../src/data/routes';
import { horizontalOverflow } from '../../src/utils/layout';
import { lostData, releasedStand, serveReleased, standStorage } from '../../src/utils/upgrade';
import { openStand } from './helpers';

/**
 * Release gate (Dasha, 10 Dec 2026): what a visitor did with the version in production must survive the release of the
 * stand. Torn sheets, favourites, the style and muted sound are set with the released stand page (src/utils/upgrade.ts
 * says which), then the same browser opens the stand as it is now. «Слово дня» has no free text: what must fit is the
 * favourites list and a saved sheet.
 */
test.describe('Слово дня · what was saved in the released version survives the update @e2e @upgrade', () => {
  test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });

  test('favourites, the torn sheets, the style and muted sound are kept, shown and fit', async ({ page }, info) => {
    // a long flow (two versions, every field twice): 35–47 s on iPad / desktop Safari, over the 45 s default (11 Dec 2026)
    test.slow();
    const { release, stand } = await releasedStand('slovo-dnya');
    info.annotations.push({ type: 'released', description: `site ${release.slice(0, 7)}, stand ${stand.slice(0, 7)}` });
    const back = await serveReleased(page, 'slovo-dnya', ROUTES.standSlovo);
    const slovo = await openStand(page, 9, { idx: 0 });

    // set with the released code
    for (const fav of [true, false, true, false, true, true]) {
      if (fav) await slovo.press(slovo.fav);
      await slovo.tearByKey();
    }
    await slovo.chooseTheme('neon');
    await slovo.press(slovo.styleClose);
    const iconOn = await slovo.sound.innerHTML();
    await slovo.press(slovo.sound);
    await slovo.animationsDone();
    const was = {
      favs: await slovo.favNumber(),
      top: await slovo.topIndex(),
      body: await page.evaluate(() => document.body.className),
      color: await page.locator('meta[name="theme-color"]').getAttribute('content'),
      sound: await slovo.sound.innerHTML(),
    };
    expect(was.sound, 'the sound was muted').not.toBe(iconOn);
    await slovo.press(slovo.favs);
    await expect(slovo.favSheet).toHaveClass(/\bon\b/);
    const dates = await slovo.favMinis.locator('.md').allTextContents();
    await slovo.press(slovo.favClose);
    const before = await standStorage(page);

    // the stand as it is now
    await back();
    await slovo.reload();
    await slovo.ready();
    expect(lostData(before, await standStorage(page), {}), 'nothing saved is lost').toEqual([]);
    expect(await slovo.favNumber()).toBe(was.favs);
    expect(await slovo.topIndex(), 'the same sheet is on top').toBe(was.top);
    expect(await page.evaluate(() => document.body.className), 'the same style').toBe(was.body);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', was.color!);
    expect(await slovo.sound.innerHTML(), 'the sound is still muted').toBe(was.sound);
    expect(await horizontalOverflow(page), 'nothing sticks out on the calendar').toEqual([]);

    await slovo.press(slovo.favs);
    await expect(slovo.favSheet).toHaveClass(/\bon\b/);
    await expect(slovo.favMinis.locator('.md')).toHaveText(dates);
    expect(await horizontalOverflow(page), 'nothing sticks out in the favourites').toEqual([]);
    await slovo.press(slovo.favMinis.last());
    await expect(slovo.view).toHaveClass(/\bon\b/);
    expect(await horizontalOverflow(page), 'nothing sticks out on a saved sheet').toEqual([]);
  });
});
