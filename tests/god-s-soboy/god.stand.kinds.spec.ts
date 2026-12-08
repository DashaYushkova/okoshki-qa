import { test, expect } from '../../src/fixtures/test';
import { answerDoor, jan, openStand } from './helpers';

/**
 * What can still be checked in January on the stand (it stops at 31 January): window kinds, the book's
 * month chip, clearing an answer, and the visitor's own midnight far from Tbilisi.
 */
test.use({ reducedMotion: 'reduce' });
const kind = async (god: Awaited<ReturnType<typeof openStand>>, d: number) => {
  await god.openDoor(jan(d));
  const k = (await god.page.locator('#sheet .sh-top span').nth(1).textContent())!.trim();
  await god.closeSheet();
  return k;
};

test.describe('Год с собой · kinds of windows @e2e', () => {
  test('1 January, Sundays, the 29th–31st and weekdays each carry their own kind', async ({ page }) => {
    const god = await openStand(page, 31);
    const k: Record<number, string> = {};
    for (const d of [1, 3, 10, 4, 11, 5, 29, 30, 31]) k[d] = await kind(god, d);
    expect(k[3], 'every Sunday is the same kind').toBe(k[10]);
    expect(k[4], 'the same weekday is the same kind').toBe(k[11]);
    expect(k[4], 'different weekdays differ').not.toBe(k[5]);
    expect(k[29]).toBe(k[30]);
    expect(new Set([k[1], k[3], k[4], k[29]]).size, 'anchor, Sunday, weekday and month-end are four kinds').toBe(4);
  });

  test('31 January is a Sunday, but the end of the month wins', async ({ page }) => {
    const god = await openStand(page, 31);
    expect(await kind(god, 31)).toBe(await kind(god, 29));
    expect(await kind(god, 31)).not.toBe(await kind(god, 24));
  });

  test('every window kind has its kind in English too', async ({ page }) => {
    const god = await openStand(page, 31, { lang: 'en' });
    for (const d of [1, 3, 4, 29]) expect(await kind(god, d)).toMatch(/^[\x20-\x7E’]+$/);
  });
});

test.describe('Год с собой · book month chips and clearing answers @e2e', () => {
  test('the book has a chip for January with the number of answers', async ({ page }) => {
    const god = await openStand(page, 5);
    for (const d of [2, 4]) await answerDoor(god, jan(d), `день ${d}`);
    await god.bookOpen.click();
    const chips = page.getByRole('group', { name: 'Месяц' }).getByRole('button');
    await expect(chips).toHaveCount(1);
    await expect(chips.first()).toHaveAttribute('aria-pressed', 'true');
    await expect(chips.first().locator('small')).toHaveText('2');
    await expect(chips.first()).toContainText('Янв');
  });

  test('clearing an answer takes it out of the counters, the door and the book', async ({ page }) => {
    const god = await openStand(page, 5);
    await answerDoor(god, jan(3), 'ответ');
    await expect(god.answered).toHaveText('1');
    await god.openDoor(jan(3));
    await god.answer('');
    await god.closeSheet();
    await expect(god.answered).toHaveText('0');
    await expect(god.opened).toHaveText('1'); // still opened
    await expect(god.door(jan(3))).not.toHaveClass(/\bdone\b/);
    await expect(god.bookOpen).toBeDisabled();
  });
});

test.describe('Год с собой · far from Tbilisi @e2e', () => {
  test.use({ timezoneId: 'America/New_York' });

  test('the new window opens at the visitor’s own midnight (New York)', async ({ page }) => {
    // 03:00 on 5 January in Tbilisi is still the evening of 4 January in New York
    const god = await openStand(page, 5, { hour: 3 });
    await expect(god.door(jan(4))).toHaveClass(/\btoday\b/);
    await expect(god.door(jan(5))).not.toHaveClass(/\btoday\b|\bavail\b/);
  });
});
