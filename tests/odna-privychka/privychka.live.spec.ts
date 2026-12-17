import { test, expect } from '../../src/fixtures/test';
import type { Page } from '@playwright/test';
import { axeViolations } from '../../src/utils/a11y';
import { at } from '../../src/utils/dates';
import { horizontalOverflow, settle } from '../../src/utils/layout';
import { release, releasedAfter16Dec } from '../../src/utils/release';

/**
 * The REAL «Одна привычка» at okoshki.space/odna-privychka/, from its release (Dasha, 13 Dec 2026, 23:04: production
 * unfrozen, «все можно пускать в прод»; the site build tells whether it is out, src/utils/release.ts). Before the
 * release these tests are skipped and privychka.static.spec.ts checks the 404.
 *
 * No spoilers (CLAUDE.md): the real page holds the real windows, so these tests follow the rules of «Итоги» — no trace,
 * screenshot, video or page snapshot — and never start a habit (that would open window 1). They check the screen before
 * the start and the start form only: headings, buttons, classes and states. Behaviour inside the windows is tested on
 * the stand, which has the same code (privychka.stand.*).
 */
test.use({ trace: 'off', screenshot: 'off', video: 'off', pageSnapshotOnFailure: false });
test.beforeEach(async () => {
  test.skip(!(await release()).privychka, '«Одна привычка» is not released yet: privychka.static.spec.ts checks the 404');
});

const ROUTE = '/odna-privychka/';
async function openReal(page: Page, when: Date, lang?: 'ru' | 'en') {
  await page.clock.install({ time: when });
  await page.goto(ROUTE + (lang ? `?lang=${lang}` : ''), { waitUntil: 'load' });
  await settle(page);
  await expect(page.locator('#app')).not.toBeEmpty();
}
/** The label of a design card: its own text, without the text inside the preview picture. */
const labels = (page: Page, sel: string) =>
  page.locator(sel).evaluateAll((b) => b.map((x) => [...x.childNodes].filter((n) => n.nodeName.toLowerCase() !== 'svg').map((n) => n.textContent).join('').trim()));

test.describe('Одна привычка (live) · before the start @e2e @live', () => {
  test('15 December: «Откроется 1 января», «Через 17 дней», the three designs, no way to start, no stand panel', async ({ page }) => {
    await openReal(page, at(2026, 12, 15));
    await expect(page.locator('h2')).toHaveText('Откроется 1 января');
    await expect(page.locator('.card .p').first()).toHaveText('Через 17 дней. Начать можно в любой удобный день.');
    expect(await labels(page, '#dzs [data-prev]')).toEqual(['Тамагочи', 'Кристалл', 'Камелия']);
    await expect(page.locator('#q1')).toHaveCount(0);
    await expect(page.locator('button[data-design]')).toHaveCount(0);
    await expect(page.locator('#pStand'), 'no stand panel on the real site').toHaveCount(0);
  });

  test('in English: «Opens on January 1»', async ({ page }) => {
    await openReal(page, at(2026, 12, 15), 'en');
    await expect(page.locator('h2')).toHaveText('Opens on January 1');
    await expect(page.locator('.card .p').first()).toHaveText('In 17 days. You can start on any day that works for you.');
    expect(await labels(page, '#dzs [data-prev]')).toEqual(['Tamagotchi', 'Crystal', 'Camellia']);
  });

  // Б-66 (stand 3276734, 17 Dec 2026): from the release after it the form opens at 12:00 on 31 December (it was 4:00)
  test('31 December, 3:30: «Уже завтра»; the start form from 4:00 (12:00 from the release with Б-66), a day early', async ({ page }) => {
    const opens = (await releasedAfter16Dec('privychka')) ? 12 : 4;
    await openReal(page, at(2026, 12, 31, 3, 30));
    await expect(page.locator('h2')).toHaveText('Откроется 1 января');
    await expect(page.locator('.card .p').first()).toContainText('Уже завтра.');
    if (opens === 12) {
      await page.clock.setSystemTime(at(2026, 12, 31, 11, 59));
      await page.reload({ waitUntil: 'load' });
      await expect(page.locator('h2')).toHaveText('Откроется 1 января');
    }
    await page.clock.setSystemTime(at(2026, 12, 31, opens, 0));
    await page.reload({ waitUntil: 'load' });
    await expect(page.locator('#q1')).toBeVisible();
    await expect(page.locator('h2', { hasText: 'Откроется 1 января' })).toHaveCount(0);
  });
});

test.describe('Одна привычка (live) · the start form @e2e @live', () => {
  // The form's logic, not its motion (that is the next block): the growing cards keep WebKit in CI too busy for a click
  test.use({ reducedMotion: 'reduce' });
  test('«Начать» waits for a habit and a design; the tiny version is optional (nothing is started here)', async ({ page }) => {
    await openReal(page, at(2027, 1, 5));
    const start = page.locator('form[data-form=setup] [type=submit]');
    await expect(start).toBeDisabled();
    await expect(page.locator('form[data-form=setup] .hint').last()).toHaveText(/^Напиши\s+привычку\s+и\s+выбери,\s+что\s+будет\s+расти(?:\s+вместе\s+с\s+ней)?\.$/); // «…вместе с ней» from the release after 8bc9de8
    expect(await labels(page, 'button[data-design]')).toEqual(['Тамагочи', 'Кристалл', 'Камелия']);
    await page.locator('#q1').fill('читать');
    await expect(start).toBeDisabled();
    await page.locator('button[data-design="crystal"]').click();
    await expect(start).toBeEnabled();
    await expect(page.locator('label[for=q2]')).toHaveText('Крошечная версия (необязательно)');
    // Б-62, fixed in production 0f07031: the hint follows the button on every keystroke — gone once «Начать» is on,
    // back when the habit is cleared, never two
    const hints = page.locator('form[data-form=setup] .hint', { hasText: 'Напиши привычку' });
    await expect(hints).toHaveCount(0);
    await page.locator('#q1').fill('   ');
    await expect(start).toBeDisabled();
    await expect(hints).toHaveCount(1);
    await page.locator('#q1').fill('читать');
    await expect(hints).toHaveCount(0);
    await page.locator('#q1').fill('');
    await expect(start).toBeDisabled();
    // the draft is kept, as on the stand, and nothing else is stored: no habit has started
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('privychka') ?? 'null'));
    expect(stored?.h ?? null, 'no habit started').toBeNull();
  });

  test('in English the form reads «Tiny version (optional)» and the designs are Tamagotchi, Crystal, Camellia', async ({ page }) => {
    await openReal(page, at(2027, 1, 5), 'en');
    await expect(page.locator('label[for=q2]')).toHaveText('Tiny version (optional)');
    expect(await labels(page, 'button[data-design]')).toEqual(['Tamagotchi', 'Crystal', 'Camellia']);
  });
});

test.describe('Одна привычка (live) · the start cards grow @ui @live', () => {
  test.use({ reducedMotion: 'no-preference' });
  /**
   * 9 frames in privychka-v3 (release 0f07031), 13 from privychka-v4 (stand ced0362), read from the live service worker;
   * from the release after 17 Dec 2026 (stand 1d4b630) a short looped video (pv-<design>-<colour>.mp4) instead of frames.
   */
  const framesNow = async (page: Page) => {
    const sw = await (await page.request.get(ROUTE + 'sw.js')).text();
    const v = Number(/privychka-v(\d+)/.exec(sw)?.[1]);
    expect(v, 'the cache version in sw.js').toBeGreaterThanOrEqual(3);
    return v >= 4 ? 13 : 9;
  };

  test('crystal and camellia grow (frames before the 17 Dec release, a video after it), the tamagotchi does not; hidden from readers', async ({ page }) => {
    const video = await releasedAfter16Dec('privychka');
    await openReal(page, at(2027, 1, 5));
    if (video) {
      await expect(page.locator('button[data-design] video.pvv')).toHaveCount(2);
      expect(await page.locator('button[data-design] video.pvv').evaluateAll((vs) => vs.map((v) => [v.closest('button')!.getAttribute('data-design'), v.getAttribute('aria-hidden'), /pv-(crystal|camellia)-\w+\.mp4/.test((v as HTMLVideoElement).src)]))).toEqual([['crystal', 'true', true], ['camellia', 'true', true]]);
      await expect(page.locator('button[data-design] svg.fr')).toHaveCount(0);
      return;
    }
    const n = await framesNow(page);
    await expect(page.locator('button[data-design="crystal"] svg.fr')).toHaveCount(n);
    await expect(page.locator('button[data-design="camellia"] svg.fr')).toHaveCount(n);
    await expect(page.locator('button[data-design="pet"] svg.fr')).toHaveCount(0);
    expect(await page.locator('button[data-design] svg.fr').evaluateAll((fs) =>
      fs.every((f) => f.getAttribute('aria-hidden') === 'true' && !f.querySelector('text') && f.getAnimations().length === 1))).toBe(true);
  });

  test('with reduce motion the cards keep the grown picture only', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openReal(page, at(2027, 1, 5));
    await expect(page.locator('button[data-design="crystal"] svg')).toHaveCount(1);
    await expect(page.locator('button[data-design] svg.fr')).toHaveCount(0);
    await expect(page.locator('button[data-design] video')).toHaveCount(0);
  });
});

test.describe('Одна привычка (live) · quality @a11y @ui @live', () => {
  for (const [what, when] of [['before the start', at(2026, 12, 15)], ['the start form', at(2027, 1, 5)]] as const)
    test(`${what}: no accessibility violations; nothing wider than the screen at 320 px`, async ({ page }, testInfo) => {
      await openReal(page, when);
      expect(await axeViolations(page, testInfo)).toEqual([]);
      await page.setViewportSize({ width: 320, height: 640 });
      expect(await horizontalOverflow(page)).toEqual([]);
    });

  test('the page loads nothing from the stands (/test/)', async ({ page, network }) => {
    await openReal(page, at(2027, 1, 5));
    expect(network.requests.map((r) => new URL(r.url()).pathname).filter((p) => p.startsWith('/test/'))).toEqual([]);
  });
});

test.describe('Одна привычка (live) · the card on the main page @e2e @live', () => {
  test('#aHab links to odna-privychka/ with the language, and its picture answers 200', async ({ page }) => {
    await page.clock.install({ time: at(2026, 12, 20) });
    await page.goto('/', { waitUntil: 'load' });
    const card = page.locator('a.cal#aHab');
    await expect(card).toHaveAttribute('href', 'odna-privychka/?lang=ru');
    await page.locator('#lang button[data-l="en"]').click();
    await expect(card).toHaveAttribute('href', 'odna-privychka/?lang=en');
    expect((await page.request.get('/privychka-card.jpg')).status()).toBe(200);
  });
});
