import { test, expect } from '../../src/fixtures/test';
import { HubPage } from '../../src/pages/HubPage';
import { at } from '../../src/utils/dates';

/**
 * Each calendar card shows a status chip that depends on today's date.
 * The table walks the whole cycle, including the edges between years.
 */
type Row = { when: [number, number, number]; itogi: [string, string]; god: [string, string]; slovo: [string, string] };
const START = ['Старт 1 января 2027', 'Starts January 1, 2027'] as [string, string];
const ALL_YEAR = ['Идёт весь год', 'Running all year'] as [string, string];

const ROWS: Row[] = [
  { when: [2026, 11, 30], itogi: ['Каждый декабрь', 'Every December'], god: START, slovo: START },
  { when: [2026, 12, 1], itogi: ['Идёт сейчас', 'Running now'], god: START, slovo: START },
  { when: [2026, 12, 31], itogi: ['Идёт сейчас', 'Running now'], god: START, slovo: START },
  { when: [2027, 1, 1], itogi: ['Можно дописать', 'You can still finish it'], god: ALL_YEAR, slovo: ALL_YEAR },
  { when: [2027, 1, 31], itogi: ['Можно дописать', 'You can still finish it'], god: ALL_YEAR, slovo: ALL_YEAR },
  { when: [2027, 2, 1], itogi: ['Каждый декабрь', 'Every December'], god: ALL_YEAR, slovo: ALL_YEAR },
  { when: [2027, 7, 15], itogi: ['Каждый декабрь', 'Every December'], god: ALL_YEAR, slovo: ALL_YEAR },
  { when: [2027, 12, 20], itogi: ['Идёт сейчас', 'Running now'], god: ALL_YEAR, slovo: ALL_YEAR },
  { when: [2028, 1, 10], itogi: ['Можно дописать', 'You can still finish it'], god: ALL_YEAR, slovo: ['2027', '2027'] },
  { when: [2028, 6, 1], itogi: ['Каждый декабрь', 'Every December'], god: ALL_YEAR, slovo: ['2027', '2027'] },
];

test.describe('Hub · status chips follow the calendar @e2e', () => {
  for (const r of ROWS) {
    const label = r.when.join('-');
    for (const [li, lang] of (['ru', 'en'] as const).entries()) {
      test(`${label} · ${lang.toUpperCase()}`, async ({ page }) => {
        await page.clock.install({ time: at(...r.when) });
        const hub = new HubPage(page);
        await hub.open({ lang });
        if (lang === 'ru') await expect(hub.chipItogi).toHaveText(r.itogi[li]);
        else await expect(hub.chipItogi).toHaveText(r.itogi[li]); // shown on the English page too since 7 Dec 2026
        await expect(hub.chipGod).toHaveText(r.god[li]);
        await expect(hub.chipSlovo).toHaveText(r.slovo[li]);
      });
    }
  }

  test('the chip updates its language when the switch is pressed', async ({ page }) => {
    await page.clock.install({ time: at(2026, 12, 10) });
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.chipGod).toHaveText('Старт 1 января 2027');
    await hub.switchTo('en');
    await expect(hub.chipGod).toHaveText('Starts January 1, 2027');
  });
});
