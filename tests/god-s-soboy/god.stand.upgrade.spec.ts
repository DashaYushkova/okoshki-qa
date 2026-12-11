import { test, expect } from '../../src/fixtures/test';
import { ROUTES } from '../../src/data/routes';
import { horizontalOverflow } from '../../src/utils/layout';
import { lostData, releasedStand, serveReleased, standStorage, unfitText, USER_TEXTS } from '../../src/utils/upgrade';
import { jan, openStand } from './helpers';

/**
 * Release gate (Dasha, 10 Dec 2026): what a visitor entered with the version in production must survive the release of
 * the stand, be shown in full and fit. Answers, a letter and «Он» are entered with the released stand page
 * (src/utils/upgrade.ts says which), then the same browser opens the stand as it is now.
 */
test.describe('Год с собой · data entered in the released version survives the update @e2e @upgrade', () => {
  test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });

  test('answers of six windows, a monthly letter and the form of address are kept, shown and fit', async ({ page }, info) => {
    // a long flow (two versions, every field twice): 35–47 s on iPad / desktop Safari, over the 45 s default (11 Dec 2026)
    test.slow();
    const { release, stand } = await releasedStand('god-s-soboy');
    info.annotations.push({ type: 'released', description: `site ${release.slice(0, 7)}, stand ${stand.slice(0, 7)}` });
    const back = await serveReleased(page, 'god-s-soboy', ROUTES.standGod);
    const god = await openStand(page, 31);

    // entered with the released code
    await god.gender('m').click();
    const texts = Object.entries(USER_TEXTS);
    const typed: Record<string, string> = {};
    for (const [i, [label, text]] of texts.entries()) {
      await god.openDoor(jan(i + 1));
      typed[label] = await (await god.answer(text)).inputValue(); // a one-line field keeps what it can: that is what was saved
      await god.closeSheet();
    }
    const letter = `${USER_TEXTS.long}\n\n${USER_TEXTS.word}`;
    await god.letterText.fill(letter);
    const counts = { opened: await god.opened.textContent(), answered: await god.answered.textContent() };
    const doors = await Promise.all(texts.map((_, i) => god.door(jan(i + 1)).getAttribute('class')));
    const before = await standStorage(page);

    // the stand as it is now
    await back();
    await god.reload();
    expect(lostData(before, await standStorage(page), { ...typed, letter }), 'nothing entered is lost').toEqual([]);
    await expect(god.answered).toHaveText(counts.answered!);
    await expect(god.opened).toHaveText(counts.opened!);
    for (const [i] of texts.entries()) await expect(god.door(jan(i + 1))).toHaveAttribute('class', doors[i]!);
    await expect(god.gender('m')).toHaveAttribute('aria-pressed', 'true');
    await expect(god.letterText).toHaveValue(letter);
    expect(await unfitText(page, '#lBox', { letter }), 'the letter fits').toEqual([]);

    for (const [i, [label]] of texts.entries()) {
      await god.openDoor(jan(i + 1));
      await expect(page.locator('#sheet textarea[data-i], #sheet input[type=text][data-i]').first(), label).toHaveValue(typed[label]);
      expect(await unfitText(page, '#sheet', { [label]: typed[label] }), `«${label}» fits in its window`).toEqual([]);
      expect(await horizontalOverflow(page), `nothing sticks out with «${label}» open`).toEqual([]);
      await god.closeSheet();
    }

    await god.bookOpen.click();
    await expect(god.bookVeil).toHaveClass(/\bon\b/);
    for (const [label, text] of Object.entries(typed)) await expect(god.bookEntries, label).toContainText(text.replace(/\s+/g, ' ').trim().slice(0, 40));
    await expect(page.locator('#ents .letter')).toContainText(USER_TEXTS.long.slice(0, 40));
    expect(await unfitText(page, '#ents', { ...typed, letter }), 'everything fits in the book').toEqual([]);
    expect(await horizontalOverflow(page), 'nothing sticks out with the book open').toEqual([]);
  });
});
