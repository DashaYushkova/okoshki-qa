import { test, expect } from '../../src/fixtures/test';
import type { Page } from '@playwright/test';
import { addDays, day, DAY_KEY, fresh, habit, KEY, noonOf, openAt, type Design, type Habit, type Mark } from './helpers';

/**
 * The picture of «Одна привычка» (stand): what the captions say as it grows (П-5, site 010763f), where they sit
 * (eefcde2, 4a07570), how the camellia flowers open (d79be4c, 6305e5d), the saucer (809a919), old camellia records
 * with the tamagotchi colour (c5e3c61), the crystal shape (eefcde2) and what moves (40caa4a, c506dcb).
 * Windows 1–3 hold Dasha's draft texts: nothing here reads the window texts, only the picture.
 */
test.use({ reducedMotion: 'reduce' });

const START = day(1, 1);
/** `d` «сделано», `m` «по минимуму», `x` «не вышло», in this order. */
const marks = (d: number, m: number, x: number): Mark[] => [...Array(d).fill('d'), ...Array(m).fill('m'), ...Array(x).fill('x')];
/** A habit with these check-ins; with fewer than 25, the next window is open today. */
const habitOf = (st: Mark[], design: Design, color?: string): Habit => habit(st, { start: START, design, ...(color ? { color } : {}) });
/** The day the habit is shown on: the open window's day, or the day after the 25th. */
const dayOf = (h: Habit) => noonOf(addDays(START, h.w.filter((w) => w.m).length));

/** Show `h` on the stand in `lang` (the page must already be on the stand: openAt first). */
async function show(page: Page, h: Habit, lang: 'ru' | 'en' = 'ru') {
  await page.evaluate(([k, v, dk, dv]) => { localStorage.setItem(k, v); localStorage.setItem(dk, dv); }, [KEY, JSON.stringify({ ...fresh(), h }), DAY_KEY, dayOf(h)] as const);
  await page.goto(`/test/odna-privychka/?lang=${lang}`, { waitUntil: 'load' });
  await expect(page.locator('#stage svg[role=img]')).toBeVisible();
}
const caption = async (page: Page) => {
  const n = page.locator('#stage .note');
  return (await n.count()) ? ((await n.textContent()) ?? '').replace(/\u00a0/g, ' ').trim() : '';
};

/**
 * П-5, since stand 929c585 (Dasha, 13 Dec 2026, 11:18: «да» on six captions): the end comes only once step 25 counts,
 * so the picture is always full grown there, and step 20 always has 19 counted steps behind it: one caption each,
 * whatever the mix of «Сделано», «По минимуму» and «Не вышло». The captions for partial growth are gone.
 */
const GROWN = {
  crystal: {
    end: ['Друза выросла вместе с привычкой и сияет', 'The cluster grew along with your habit, and now it sparkles'],
    almost: ['Ещё немного, и друза полностью вырастет', 'Just a little more, and the cluster will be fully grown'],
  },
  camellia: {
    end: ['Камелия выросла вместе с привычкой и зацвела', 'The camellia grew along with your habit, and now it’s in bloom'],
    almost: ['До полного цветения осталось совсем чуть-⁠чуть', 'Full bloom is just around the corner'],
  },
  pet: {
    end: ['Вырос вместе с привычкой!', 'All grown up, right along with your habit!'],
    almost: ['Ещё чуть-чуть — и будет совсем взрослый', 'Just a bit more, and it’ll be all grown up'],
  },
} as const;
/** The captions for partial growth that 929c585 removed: they must not come back. */
const GONE = [
  'Друза растёт вместе с привычкой и уже сияет', 'Друза только начала расти. Ещё 25 окон, и она подрастёт',
  'Камелия растёт вместе с привычкой и уже зацвела', 'Камелия ещё маленькая, но уже зацвела',
  'Растёт вместе с привычкой', 'Ещё не вылупился, но уже готов ко второму кругу',
];
/** `k` counted steps in a mix of «Сделано» and «По минимуму», with `x` «не вышло» days spread among them. */
const mixed = (k: number, x: number): Mark[] => {
  const out: Mark[] = [];
  for (let i = 0; i < k; i++) { out.push(i % 3 === 1 ? 'm' : 'd'); if (x > 0 && i % 4 === 2) { out.push('x'); x--; } }
  while (x-- > 0) out.splice(1, 0, 'x');
  return out;
};

test.describe('Одна привычка · one caption at the end and on step 20 (П-5) @e2e @i18n', () => {
  const MIXES: [string, Mark[], Mark[]][] = [
    ['all «сделано»', marks(25, 0, 0), marks(19, 0, 0)],
    ['all «по минимуму»', marks(0, 25, 0), marks(0, 19, 0)],
    ['a mix with six «не вышло» days', mixed(25, 6), mixed(19, 6)],
  ];
  for (const design of ['crystal', 'camellia', 'pet'] as const)
    for (const [what, end, before20] of MIXES) {
      test(`${design}, the final screen, ${what}: «${GROWN[design].end[0]}»`, async ({ page }) => {
        await openAt(page, noonOf(START));
        const h = habitOf(end, design);
        expect(h.w.at(-1)?.m, 'step 25 counted: the end').not.toBeNull();
        await show(page, h, 'ru');
        await expect(page.locator('.stats')).toBeVisible();
        expect(await caption(page)).toBe(GROWN[design].end[0]);
        if (design === 'pet') await expect(page.locator('#stage svg[role=img]')).toHaveAttribute('aria-label', new RegExp(GROWN.pet.end[0].replace(/[.*+?^${}()|[\]\\!]/g, '\\$&')));
        await show(page, h, 'en');
        expect(await caption(page)).toBe(GROWN[design].end[1]);
      });

      test(`${design}, step 20, ${what}: «${GROWN[design].almost[0]}»`, async ({ page }) => {
        await openAt(page, noonOf(START));
        const h = habitOf(before20, design);
        await show(page, h, 'ru');
        await expect(page.locator('#wK')).toContainText('20');
        expect(await caption(page)).toBe(GROWN[design].almost[0]);
        await show(page, h, 'en');
        expect(await caption(page)).toBe(GROWN[design].almost[1]);
      });
    }

  for (const design of ['crystal', 'camellia'] as const)
    test(`${design}, step 25 before its check-in: the end caption already («${GROWN[design].end[0]}»)`, async ({ page }) => {
      await openAt(page, noonOf(START));
      for (const st of [marks(24, 0, 0), mixed(24, 3)]) {
        const h = habitOf(st, design);
        await show(page, h, 'ru');
        await expect(page.locator('#wK')).toContainText('25');
        expect(await caption(page)).toBe(GROWN[design].end[0]);
      }
    });

  test('the captions for partial growth never show any more: the end and steps 18–25 in every design', async ({ page, browserName }) => {
    test.slow(browserName === 'webkit', 'nine page loads in one test');
    await openAt(page, noonOf(START));
    for (const design of ['crystal', 'camellia', 'pet'] as const)
      for (const st of [mixed(25, 4), mixed(19, 7), mixed(24, 2)]) {
        await show(page, habitOf(st, design), 'ru');
        expect(GONE, `${design}, ${st.length} days`).not.toContain(await caption(page));
      }
  });
});

/**
 * The tamagotchi's line under the picture (40caa4a, 809a919; 929c585): a new stage when it grows (counted steps, «Сделано»
 * and «По минимуму» alike: hatched from 1, then 6, 13, 20), otherwise how the last day went, «Не вышло» included; an egg
 * until it hatches.
 */
test.describe('Одна привычка · what the tamagotchi says @e2e @i18n', () => {
  for (const [what, st, ru, en] of [
    ['after one «сделано» it hatches', marks(1, 0, 0), 'Вылупился!', 'Hatched!'],
    ['after one «по минимуму» it hatches too (929c585)', marks(0, 1, 0), 'Вылупился!', 'Hatched!'],
    ['after a first «не вышло» it is still an egg', marks(0, 0, 1), 'Вот-вот вылупится и будет расти вместе с привычкой', 'About to hatch, and it’ll grow along with your habit'],
    ['a day done', marks(2, 0, 0), 'Сыт и счастлив', 'Full and happy'],
    ['a day at the minimum', ['d', 'm'], 'Перекусил, доволен', 'Had a snack, happy enough'],
    ['a day that did not happen', ['d', 'x'], 'Скучал, но ждёт тебя', 'Missed you, still waiting'],
    ['6 counted: the second stage', marks(6, 0, 0), 'Подрос: уже не малыш', 'Growing up: not a baby anymore'],
    ['6 counted, all «по минимуму»: the second stage too', marks(0, 6, 0), 'Подрос: уже не малыш', 'Growing up: not a baby anymore'],
    ['20 counted: grown', marks(20, 0, 0), 'Вырос!', 'All grown up!'],
    ['the day after it grew: how the day went again', marks(21, 0, 0), 'Сыт и счастлив', 'Full and happy'],
  ] as const)
    test(`${what}: «${ru}»`, async ({ page }) => {
      await openAt(page, noonOf(START));
      const h = habitOf([...st] as Mark[], 'pet');
      await show(page, h, 'ru');
      expect(await caption(page)).toBe(ru);
      await expect(page.locator('#stage svg[role=img]')).toHaveAttribute('aria-label', new RegExp(ru.replace(/[.*+?^${}()|[\]\\!]/g, '\\$&')));
      await show(page, h, 'en');
      expect(await caption(page)).toBe(en);
    });

  /**
   * The teenager line (13efa2f, d449692; Dasha, 13 Dec 2026, 21:35 and 21:51): one of four, the same for the whole habit,
   * picked by the day of its first step (the sum of the date's character codes, modulo 4).
   */
  const TEEN = {
    ru: ['Уже не маленький', 'Почти взрослый', 'Совсем большой стал', 'Растёт не по дням, а по часам'],
    en: ['Not so little anymore', 'Almost grown up', 'Getting so big!', 'Growing like a weed'],
  };
  const teenOf = (start: string) => [...start].reduce((t, c) => t + c.charCodeAt(0), 0) % 4;
  test('four first days, four different teenager lines', () => {
    expect(new Set([day(1, 1), day(1, 2), day(1, 3), day(1, 4)].map(teenOf)).size).toBe(4);
  });
  // one test per first day: all sixteen page loads in one test did not fit the 45 s limit in WebKit (iPhone SE 3,
  // iPhone 17 Pro Max; runs 49155316376 and 49195702594, 13–14 Dec 2026)
  for (const start of [day(1, 1), day(1, 2), day(1, 3), day(1, 4)])
  test(`13 counted, first step on ${start}: a teenager, the line its day picks; «не вышло» days change nothing`, async ({ page }) => {
    await openAt(page, noonOf(START));
    {
      const k = teenOf(start);
      for (const st of [marks(13, 0, 0), mixed(13, 5)]) {
        const h = habit(st, { start, design: 'pet' });
        await page.evaluate(([kk, v, dk, dv]) => { localStorage.setItem(kk, v); localStorage.setItem(dk, dv); }, [KEY, JSON.stringify({ ...fresh(), h }), DAY_KEY, noonOf(addDays(start, h.w.length - 1))] as const);
        for (const lang of ['ru', 'en'] as const) {
          await page.goto(`/test/odna-privychka/?lang=${lang}`, { waitUntil: 'load' });
          expect(await caption(page), `${start}, ${st.length} days, ${lang}`).toBe(TEEN[lang][k]);
        }
      }
    }
  });

  test('the old «Уже подросток» never shows (d449692)', async ({ page }) => {
    await openAt(page, noonOf(START));
    for (const start of [day(1, 1), day(1, 2), day(1, 3), day(1, 4)]) {
      await show(page, habit(marks(13, 0, 0), { start, design: 'pet' }));
      expect(await caption(page)).not.toBe('Уже подросток');
    }
  });
});

/** The hearts at the bottom of the tamagotchi count the fives of steps (7b85109; Dasha, 13 Dec 2026, 20:09): min(5, ceil(N/5)). */
test.describe('Одна привычка · the tamagotchi hearts @e2e', () => {
  // an empty heart is drawn as four faint cells (opacity .18), a full one in the screen ink
  const hearts = (page: Page) => page.locator('#stage svg[role=img]').evaluate((s) => 5 - s.querySelectorAll('rect[opacity="0.18"]').length / 4);
  // one test per border pair: all eleven page loads in one test did not fit the 45 s limit on iPhone 15 and 17 Pro Max
  // (run 49225338769, 14 Dec 2026)
  for (const pair of [[[1, 1], [5, 1]], [[6, 2], [10, 2]], [[11, 3], [15, 3]], [[16, 4], [20, 4]], [[21, 5], [25, 5], [26, 5]]] as const)
  test(`${pair.map(([n, want]) => `${n === 26 ? 'the end' : `step ${n}`}: ${want}`).join(', ')}`, async ({ page }) => {
    await openAt(page, noonOf(START));
    for (const [n, want] of pair) {
      await show(page, habitOf(marks(n - 1, 0, 0), 'pet'));
      expect(await hearts(page), n === 26 ? 'the end' : `step ${n}`).toBe(want);
    }
  });
  test('«не вышло» days add no heart, «по минимуму» counts like «сделано»', async ({ page }) => {
    await openAt(page, noonOf(START));
    await show(page, habitOf(mixed(10, 4), 'pet')); // step 11 after four «не вышло» days
    expect(await hearts(page)).toBe(3);
    await show(page, habitOf(marks(0, 5, 0), 'pet')); // step 6
    expect(await hearts(page)).toBe(2);
  });
});

/**
 * The crystal's halfway caption (c8581cd; Dasha, 13 Dec 2026, 23:04: «да»): step 13 says «Половина пути позади», in the
 * place of the step 20 caption, instead of the «вчерашний» note; steps 12 and 14 do not, nor do the other designs.
 */
const HALF = ['Половина пути позади', 'You’re halfway there'] as const;
test.describe('Одна привычка · the crystal says «halfway» on step 13 @e2e @i18n', () => {
  for (const [what, st] of [['12 «сделано»', marks(12, 0, 0)], ['12 «по минимуму»', marks(0, 12, 0)], ['12 counted with three «не вышло» days', mixed(12, 3)]] as const)
    test(`crystal, step 13 after ${what}: «${HALF[0]}» in RU, «${HALF[1]}» in EN`, async ({ page }) => {
      await openAt(page, noonOf(START));
      const h = habitOf([...st], 'crystal');
      await show(page, h, 'ru');
      await expect(page.locator('#wK')).toContainText('13');
      expect(await caption(page)).toBe(HALF[0]);
      await show(page, h, 'en');
      expect(await caption(page)).toBe(HALF[1]);
    });

  test('crystal, steps 12 and 14: no «halfway» caption, in RU or EN', async ({ page }) => {
    await openAt(page, noonOf(START));
    for (const n of [12, 14]) {
      const h = habitOf(marks(n - 1, 0, 0), 'crystal');
      for (const lang of ['ru', 'en'] as const) {
        await show(page, h, lang);
        await expect(page.locator('#wK')).toContainText(String(n));
        expect(HALF, `step ${n}, ${lang}`).not.toContain(await caption(page));
      }
    }
  });

  test('camellia and tamagotchi, step 13: no «halfway» caption (the crystal only)', async ({ page }) => {
    await openAt(page, noonOf(START));
    for (const design of ['camellia', 'pet'] as const) {
      await show(page, habitOf(marks(12, 0, 0), design), 'ru');
      expect(await caption(page), design).not.toBe(HALF[0]);
    }
  });
});

/** Where the captions sit, in the picture's 390 × 600 units (eefcde2, 4a07570; Dasha, 10 Dec 2026, 13:12–13:28). */
test.describe('Одна привычка · where the captions sit @ui', () => {
  test.slow(({ browserName }) => browserName === 'webkit', 'up to twelve page loads in one test');
  /** The page places a caption in percent of the 390 × 600 picture; back to its units, rounded to 0.1. */
  const style = (page: Page) => page.locator('#stage .note').evaluate((n) => {
    const st = (n as HTMLElement).style, u = (v: string, of: number) => (v.endsWith('%') ? Math.round(parseFloat(v) * of / 10) / 10 : v.endsWith('px') ? parseFloat(v) : NaN);
    return { left: u(st.left, 390), top: u(st.top, 600), width: u(st.width, 390), bottom: u(st.bottom, 600) };
  });

  for (const [what, st] of [['window 13 (c8581cd)', marks(12, 0, 0)], ['window 20', marks(19, 0, 0)], ['window 25', marks(24, 0, 0)], ['the final screen', marks(25, 0, 0)]] as const)
    test(`crystal, ${what}: left 234, top 128, 146 wide`, async ({ page }) => {
      await openAt(page, noonOf(START));
      await show(page, habitOf([...st], 'crystal'));
      expect(await style(page)).toMatchObject({ left: 234, top: 128, width: 146 });
    });

  /** The top of the highest bud or flower on screen (buds: budG / budL / budP fills; flowers: petals pA–pD). */
  const plantTop = (page: Page) => page.evaluate(() => Math.min(...[...document.querySelectorAll('#stage svg [fill^="url("]')]
    .filter((e) => /(bud[GLP]|p[ABCD])\)$/.test(e.getAttribute('fill')!)).map((e) => e.getBoundingClientRect().top)));
  const noteBox = (page: Page) => page.locator('#stage .note').evaluate((n) => n.getBoundingClientRect().bottom);

  test('camellia: the captions above the plant (steps 1, 18, 19, 20, 21) start at 206, are 168 wide and sit as high in RU as in EN', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openAt(page, noonOf(START));
    for (const n of [1, 18, 19, 20, 21]) {
      const h = habitOf(marks(n - 1, 0, 0), 'camellia');
      const at: number[] = [];
      for (const lang of ['ru', 'en'] as const) {
        await show(page, h, lang);
        expect(await caption(page), `step ${n}: a caption`).not.toBe('');
        const st = await style(page);
        expect(st, `step ${n}, ${lang}`).toMatchObject({ left: 206, width: 168 });
        at.push(st.bottom);
        if (n >= 18) {
          // the same air between the caption's last line and the highest bud or flower, whatever the language and the lines
          const air = (await plantTop(page)) - (await noteBox(page));
          expect(air, `step ${n}, ${lang}: the caption stays above the plant`).toBeGreaterThan(20);
          expect(air, `step ${n}, ${lang}: …and close to it`).toBeLessThan(50);
        }
      }
      expect(at[0], `step ${n}: anchored at the same height in RU and EN`).toBe(at[1]);
    }
  });

  test('camellia, step 25 and the final screen: the caption sits upper right (262, 120 wide), just above the top flower', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openAt(page, noonOf(START));
    for (const st of [marks(24, 0, 0), marks(25, 0, 0)])
      for (const lang of ['ru', 'en'] as const) {
        await show(page, habitOf(st, 'camellia'), lang);
        expect(await style(page), `${st.length === 25 ? 'the end' : 'step 25'}, ${lang}`).toMatchObject({ left: 262, width: 120 });
        // 8 units above the top flower's middle row, its arrow pointing down to it: the outer petals may reach a hair higher
        const air = (await plantTop(page)) - (await noteBox(page));
        expect(air, `${lang}: above the top flower`).toBeGreaterThanOrEqual(-4);
        expect(air, `${lang}: …and close to it`).toBeLessThan(30);
      }
  });
});

/**
 * The new camellia (929c585, Dasha's sketch of 12 Dec 2026, 23:16–23:21): it grows from the counted steps only. Main buds
 * on steps 7 (top), 9 (lower right) and 11 (lower left), two small green ones on 13 and 15; the flowers open one after
 * another: lower left 18–22, lower right 19–23, the top one 21–25; all three are open on 25 and at the end.
 */
test.describe('Одна привычка · the camellia grows from the counted steps @e2e', () => {
  test.slow(({ browserName }) => browserName === 'webkit', 'up to fourteen page loads in one test');
  const plant = (page: Page) => page.evaluate(() => {
    const svg = document.querySelector('#stage svg')!;
    const buds = [...svg.querySelectorAll('ellipse[fill^="url("]')].filter((e) => /bud[GLP]\)$/.test(e.getAttribute('fill')!)).length;
    const flowers = [...svg.querySelectorAll('g[transform*="rotate("]')]
      .filter((g) => /^translate\([^)]*\) rotate\(/.test(g.getAttribute('transform')!) && [...g.querySelectorAll('[fill^="url("]')].some((e) => /p[ABCD]\)$/.test(e.getAttribute('fill')!)))
      .map((g) => Math.round((g as SVGGElement).getBBox().width * 10) / 10);
    return { buds, flowers };
  });
  /** Everything the picture draws, without the ids that differ from one drawing to the next. */
  const drawing = (page: Page) => page.evaluate(() => [...document.querySelectorAll('#stage svg *')]
    .map((e) => [e.tagName, ...['d', 'cx', 'cy', 'rx', 'ry', 'r', 'transform', 'points', 'x', 'y', 'width', 'height', 'opacity'].map((a) => e.getAttribute(a) ?? ''), (e.getAttribute('fill') ?? '').replace(/#[^_)]*_/, '#')].join(','))
    .join('|'));

  test('buds on 7, 9, 11, 13 and 15; the flowers open from 18, 19 and 21', async ({ page }) => {
    await openAt(page, noonOf(START));
    for (const [n, buds, flowers] of [[1, 0, 0], [6, 0, 0], [7, 1, 0], [8, 1, 0], [9, 2, 0], [11, 3, 0], [13, 4, 0], [15, 5, 0], [17, 5, 0], [18, 4, 1], [19, 3, 2], [20, 3, 2], [21, 2, 3], [25, 2, 3], [26, 2, 3]] as const) {
      await show(page, habitOf(marks(n - 1, 0, 0), 'camellia'));
      const p = await plant(page);
      expect([p.buds, p.flowers.length], `${n === 26 ? 'the end' : `step ${n}`}: buds and flowers`).toEqual([buds, flowers]);
    }
  });

  test('each flower opens a little more every step of its own five and is fully open on 25 and at the end', async ({ page }) => {
    await openAt(page, noonOf(START));
    const sizes: number[][] = [];
    for (let n = 21; n <= 26; n++) {
      await show(page, habitOf(marks(Math.min(n - 1, 25), 0, 0), 'camellia'));
      sizes.push((await plant(page)).flowers);
    }
    // the top flower (21–25) is the last one drawn and grows every step up to 25
    for (let i = 1; i < 5; i++) expect(sizes[i][2], `the top flower, step ${21 + i}: bigger than the day before`).toBeGreaterThan(sizes[i - 1][2]);
    expect(sizes[5], 'the end looks like step 25').toEqual(sizes[4]);
  });

  test('«не вышло» days add nothing: the same counted steps draw the same camellia, and «по минимуму» grows it like «сделано»', async ({ page }) => {
    await openAt(page, noonOf(START));
    for (const k of [8, 18, 22]) {
      await show(page, habitOf(marks(k, 0, 0), 'camellia'));
      const plain = await drawing(page);
      await show(page, habitOf(mixed(k, 5), 'camellia'));
      expect(await drawing(page), `${k} counted with five «не вышло» days`).toBe(plain);
      await show(page, habitOf(marks(0, k, 0), 'camellia'));
      expect(await drawing(page), `${k} counted, all «по минимуму»`).toBe(plain);
    }
  });

  // «Цветёт зимой…» is gone since 395f1b6: privychka.stand.flow.spec.ts › «no camellia winter caption»
});

/** The saucer (809a919) and the camellia colours (c5e3c61). */
test.describe('Одна привычка · the camellia pot and colours @ui', () => {
  // the page colour changes with a transition when the theme is set: read it once it has settled
  const paint = (page: Page) => page.evaluate(async () => (await Promise.all(document.body.getAnimations().map((a) => a.finished)), {
    sau: Object.fromEntries([...document.querySelectorAll('#stage svg [data-sau]')].map((e) => [e.getAttribute('data-sau'), e.getAttribute('fill')])),
    pot: [...document.querySelectorAll('#stage svg [id$="_pot"] stop')].map((s) => s.getAttribute('stop-color')),
    bg: getComputedStyle(document.body).backgroundColor,
  }));

  test('the saucer has a side, a rim and a well, painted to match the camellia colour', async ({ page }) => {
    await openAt(page, noonOf(START));
    const seen = new Map<string, string>();
    for (const color of ['cream', 'terra', 'sage', 'powder']) {
      await show(page, habitOf(marks(3, 0, 0), 'camellia', color));
      const p = await paint(page);
      expect(Object.keys(p.sau).sort(), color).toEqual(['rim', 'side', 'well']);
      seen.set(color, JSON.stringify(p.sau));
    }
    expect(new Set(seen.values()).size, 'every colour paints the saucer its own way').toBe(4);
  });

  test('only the light (cream) and sage pots are speckled; terracotta and powder have no [data-speck] (13efa2f)', async ({ page }) => {
    await openAt(page, noonOf(START));
    for (const [color, n] of [['cream', 1], ['sage', 1], ['terra', 0], ['powder', 0]] as const) {
      await show(page, habitOf(marks(3, 0, 0), 'camellia', color));
      await expect(page.locator('#stage svg [data-speck]'), color).toHaveCount(n);
    }
  });

  test('an old camellia saved with the tamagotchi colour (aqua) is shown cream: page, pot and saucer', async ({ page }) => {
    await openAt(page, noonOf(START));
    await show(page, habitOf(marks(3, 0, 0), 'camellia', 'cream'));
    const cream = await paint(page);
    await show(page, habitOf(marks(3, 0, 0), 'camellia', 'aqua'));
    expect(await paint(page)).toEqual(cream);
  });
});

/**
 * The crystal (eefcde2, Dasha, 10 Dec 2026): its shape follows the check-ins only, never the colour. Since 929c585 it
 * grows from the counted steps: «По минимуму» grows a crystal of the same size as «Сделано», «Не вышло» grows nothing.
 */
test.describe('Одна привычка · the crystal shape @ui', () => {
  const shape = (page: Page) => page.evaluate(() => [...document.querySelectorAll('#stage svg path, #stage svg polygon')]
    .filter((e) => !e.closest('.spark, .mote'))
    .map((e) => e.getAttribute('d') ?? e.getAttribute('points')).join('|'));
  const st = ['d', 'm', 'x', 'd', 'd', 'm', 'd', 'x', 'd', 'd', 'd', 'm'] as Mark[];

  test('the same check-ins draw the same crystals in every colour', async ({ page }) => {
    await openAt(page, noonOf(START));
    await show(page, habitOf(st, 'crystal', 'aqua'));
    const first = await shape(page);
    await show(page, habitOf(st, 'crystal', 'aqua'));
    expect(await shape(page), 'the same colour twice: the same picture').toBe(first);
    for (const color of ['pink', 'violet', 'silver']) {
      await show(page, habitOf(st, 'crystal', color));
      expect(await shape(page), color).toBe(first);
    }
  });

  test('«по минимуму» draws the same crystals as «сделано», «не вышло» days draw none, one more counted step draws more', async ({ page }) => {
    await openAt(page, noonOf(START));
    await show(page, habitOf(st, 'crystal'));
    const a = await shape(page);
    await show(page, habitOf(st.map((m) => (m === 'm' ? 'd' : m)), 'crystal'));
    expect(await shape(page), '«по минимуму» → «сделано»').toBe(a);
    await show(page, habitOf(st.filter((m) => m !== 'x'), 'crystal'));
    expect(await shape(page), 'without the «не вышло» days').toBe(a);
    await show(page, habitOf([...st, 'd'], 'crystal'));
    expect(await shape(page), 'one more counted step').not.toBe(a);
  });
});

/**
 * The design cards on the start screen ([data-prev]) show each design in its final form since 395f1b6 (Dasha, 13 Dec
 * 2026): the grown tamagotchi, the full cluster, the camellia in bloom, as on the final screen (25 counted). No text in
 * the pictures (Б-42); the button names stay «Тамагочи», «Кристалл», «Камелия». Before 395f1b6 they showed window 1.
 */
test.describe('Одна привычка · the design cards show the final form @ui', () => {
  const drawing = (page: Page, root: string) => page.evaluate((r) => [...document.querySelectorAll(`${r} svg path, ${r} svg polygon, ${r} svg ellipse, ${r} svg rect, ${r} svg circle`)]
    .filter((e) => !e.closest('.spark, .mote, .note')) // the caption's drawn arrow is not part of the picture
    .map((e) => ['d', 'points', 'cx', 'cy', 'rx', 'ry', 'r', 'x', 'y', 'width', 'height', 'transform'].map((a) => e.getAttribute(a) ?? '').join(','))
    .join('|'), root);

  for (const design of ['pet', 'crystal', 'camellia'] as const)
    test(`${design}: the card draws exactly the final screen's picture, with no text in it`, async ({ page }) => {
      await openAt(page, noonOf(START));
      const card = await drawing(page, `[data-prev="${design}"]`);
      expect(card.length, 'the card has a picture').toBeGreaterThan(100);
      await expect(page.locator(`[data-prev="${design}"] svg text`), 'no <text> in the card (Б-42)').toHaveCount(0);
      await show(page, habitOf(marks(25, 0, 0), design));
      await expect(page.locator('.stats'), 'the final screen').toBeVisible();
      expect(card).toBe(await drawing(page, '#stage'));
    });
});

/**
 * What moves (40caa4a, c506dcb): the crystal's sparkles, specks and highlights shimmer and the highlights follow the
 * tilt of the phone or the pointer on a computer; the tamagotchi bobs. With «reduce motion» everything stands still.
 */
test.describe('Одна привычка · what moves @ui', () => {
  const running = (page: Page, sel: string) => page.evaluate((s) => [...document.querySelectorAll(s)]
    .reduce((n, e) => n + e.getAnimations().filter((a) => a.playState === 'running').length, 0), sel);
  // 8a57e2a: the tilt moves two light layers (#stage > svg.tl.tlm), smoothed, in fractional px; the picture itself and
  // the stage never carry --tx. tx(): the layers' values (both equal) as numbers; NaN when there are none.
  const txs = (page: Page) => page.evaluate(() => [...document.querySelectorAll('#stage > svg.tlm')].map((l) => (l as HTMLElement).style.getPropertyValue('--tx')));
  const tx = async (page: Page) => {
    const v = await txs(page);
    return v.length && v.every((x) => x === v[0]) ? parseFloat(v[0]) : NaN;
  };
  const off = async (page: Page, want: number) => Math.abs((await tx(page)) - want); // NaN without layers: never passes

  test.describe('motion allowed', () => {
    test.use({ reducedMotion: 'no-preference' });

    // b202c46 and 37844f7 (Dasha, 13 Dec 2026, 22:46 and 22:58): sparkles, specks and the glint live on their own svg.fx
    // over the picture, so their motion never redraws it; the highlights on the faces no longer move by themselves
    test('crystal: sparkles, specks and the glint move on their own layer (svg.fx); the highlights stay put', async ({ page }) => {
      await openAt(page, noonOf(START));
      await show(page, habitOf(marks(10, 2, 1), 'crystal'));
      const fx = page.locator('#stage > svg.fx');
      await expect(fx).toHaveCount(1);
      await expect(fx).toHaveAttribute('aria-hidden', 'true');
      expect(await fx.evaluate((s) => getComputedStyle(s).pointerEvents), 'the layer takes no clicks').toBe('none');
      for (const sel of ['#stage svg.fx .spark', '#stage svg.fx .mote', '#stage svg.fx .glint .glint-band']) { // the band runs across, clipped to the crystals
        await expect(page.locator(sel).first(), sel).toBeAttached();
        expect(await running(page, sel), sel).toBeGreaterThan(0);
      }
      await expect(page.locator('#stage svg.fx .glint'), 'one glint').toHaveCount(1);
      for (const sel of ['.spark', '.mote', '.glint']) await expect(page.locator(`#stage svg[role=img] ${sel}`), `${sel} not in the picture itself`).toHaveCount(0);
      for (const sel of ['#stage .spec', '#stage .spec2']) {
        await expect(page.locator(sel).first(), sel).toBeAttached();
        expect(await running(page, sel), `${sel}: no animation of its own`).toBe(0);
      }
    });

    // 37844f7: the glint runs on the step screen only; in the design cards of the start form it stands off the edge
    test('crystal: no glint runs in the design cards of the start form, only on the step screen', async ({ page }) => {
      await openAt(page, noonOf(START));
      await expect(page.locator('button[data-design="crystal"]')).toBeVisible();
      expect(await running(page, '.glint, .glint-band'), 'the start form').toBe(0);
      await show(page, habitOf(marks(3, 0, 0), 'crystal'));
      expect(await running(page, '#stage svg.fx .glint-band'), 'the step screen').toBeGreaterThan(0);
    });

    test('tamagotchi: it bobs', async ({ page }) => {
      await openAt(page, noonOf(START));
      await show(page, habitOf(marks(8, 0, 0), 'pet'));
      expect(await running(page, '#stage .pet-bob')).toBeGreaterThan(0);
    });

    // 1d4b630 (stand, 17 Dec 2026): the crystal and camellia cards play a short looped video of their own drawing growing
    // (pv-<design>-<colour>.mp4) over the grown picture, instead of the cross-faded svg.fr frames of 8a57e2a / ced0362
    const videos = (page: Page) => page.locator('button[data-design] video.pvv').evaluateAll((vs) =>
      vs.map((v) => {
        const x = v as HTMLVideoElement;
        return {
          design: x.closest('button')!.getAttribute('data-design'),
          src: new URL(x.src).pathname.replace(/^.*\//, '') + new URL(x.src).search,
          attrs: ['muted', 'playsinline', 'autoplay', 'loop'].filter((a) => x.hasAttribute(a)),
          hidden: x.getAttribute('aria-hidden'),
          overPicture: x.parentElement!.matches('span.pv') && x.parentElement!.querySelector(':scope > svg') !== null,
          clicks: getComputedStyle(x).pointerEvents,
        };
      }));

    test('start cards: a growth video in the crystal and the camellia card, over the grown picture; none in the tamagotchi card; no frames left', async ({ page }) => {
      await openAt(page, noonOf(START));
      await expect(page.locator('button[data-design] video.pvv')).toHaveCount(2);
      expect(await videos(page)).toEqual([
        { design: 'crystal', src: 'pv-crystal-aqua.mp4?v=1', attrs: ['muted', 'playsinline', 'autoplay', 'loop'], hidden: 'true', overPicture: true, clicks: 'none' },
        { design: 'camellia', src: 'pv-camellia-cream.mp4?v=1', attrs: ['muted', 'playsinline', 'autoplay', 'loop'], hidden: 'true', overPicture: true, clicks: 'none' },
      ]);
      await expect(page.locator('button[data-design] svg.fr'), 'the svg.fr frames are gone').toHaveCount(0);
      for (const d of ['pet', 'crystal', 'camellia'] as const) await expect(page.locator(`button[data-design="${d}"]`)).toHaveAccessibleName(d === 'pet' ? 'Тамагочи' : d === 'crystal' ? 'Кристалл' : 'Камелия');
    });

    test('start cards: the video follows the chosen colour', async ({ page }) => {
      const p = await openAt(page, noonOf(START));
      await p.design('crystal').click();
      await p.color('violet').click();
      await expect.poll(async () => (await videos(page)).find((v) => v.design === 'crystal')?.src).toBe('pv-crystal-violet.mp4?v=1');
      await p.design('camellia').click();
      await p.color('sage').click();
      await expect.poll(async () => (await videos(page)).find((v) => v.design === 'camellia')?.src).toBe('pv-camellia-sage.mp4?v=1');
    });

    test('start cards: the tamagotchi keeps jumping and blinking (0.9 s and 1.4 s)', async ({ page }) => {
      await openAt(page, noonOf(START));
      await expect(page.locator('button[data-design="pet"]')).toBeVisible();
      const durations = await page.locator('button[data-design="pet"]').evaluate((b) =>
        b.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').map((a) => a.effect?.getComputedTiming().duration));
      expect(durations).toEqual(expect.arrayContaining([900, 1400]));
    });

    test('crystal: the step screen draws the tilt on its own layers: picture, 4 .tl layers (2 .tlm), sparkles', async ({ page }) => {
      await openAt(page, noonOf(START));
      await show(page, habitOf(marks(10, 0, 0), 'crystal'));
      await expect(page.locator('#stage > svg')).toHaveCount(6);
      await expect(page.locator('#stage > svg').first()).toHaveAttribute('role', 'img');
      await expect(page.locator('#stage > svg.tl')).toHaveCount(4);
      await expect(page.locator('#stage > svg.tl.tlm')).toHaveCount(2);
      await expect(page.locator('#stage > svg.fx')).toHaveCount(1);
      await expect(page.locator('#stage > svg').first(), 'its own crystals hidden under the layers').toHaveClass(/\btilted\b/);
    });

    test('crystal: the highlights follow the pointer, up to 10 px either way; the picture never moves', async ({ page }) => {
      await openAt(page, noonOf(START));
      await show(page, habitOf(marks(10, 0, 0), 'crystal'));
      const r = (await page.locator('#stage').boundingBox())!;
      await page.mouse.move(r.x + 1, r.y + r.height / 2);
      await expect.poll(() => tx(page)).toBeLessThanOrEqual(-9.5);
      expect(await tx(page)).toBeGreaterThanOrEqual(-10);
      await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
      await expect.poll(() => off(page, 0)).toBeLessThanOrEqual(0.5);
      await page.mouse.move(r.x + r.width - 1, r.y + r.height / 2);
      await expect.poll(() => tx(page)).toBeGreaterThanOrEqual(9.5);
      expect(await tx(page)).toBeLessThanOrEqual(10);
      const still = await page.evaluate(() => [document.getElementById('stage')!, document.querySelector('#stage > svg')!, ...document.querySelectorAll('#stage > svg.tl:not(.tlm)')]
        .map((e) => (e as HTMLElement).style.getPropertyValue('--tx')));
      expect(still, 'the stage, the picture, the stone and the reflection carry no --tx').toEqual(still.map(() => ''));
    });

    test('crystal: the highlights follow the tilt of the phone, 10 px at 30° and no further', async ({ page }) => {
      await openAt(page, noonOf(START));
      await show(page, habitOf(marks(10, 0, 0), 'crystal'));
      const tilt = (gamma: number) => page.evaluate((g) => {
        let e: Event;
        try { e = new DeviceOrientationEvent('deviceorientation', { gamma: g, beta: 0, alpha: 0 }); }
        catch { e = new Event('deviceorientation'); Object.defineProperty(e, 'gamma', { value: g }); }
        window.dispatchEvent(e);
      }, gamma);
      // 8a57e2a: smoothed toward gamma / 3 px, in fractional px
      for (const [g, want] of [[15, 5], [10, 10 / 3], [30, 10], [-60, -10], [-30, -10], [0, 0]] as const) {
        await tilt(g);
        await expect.poll(() => off(page, want), `gamma ${g}`).toBeLessThanOrEqual(0.3);
      }
    });

    test('camellia and tamagotchi: nothing follows the pointer', async ({ page }) => {
      await openAt(page, noonOf(START));
      for (const design of ['camellia', 'pet'] as const) {
        await show(page, habitOf(marks(5, 0, 0), design));
        const r = (await page.locator('#stage').boundingBox())!;
        await page.mouse.move(r.x + 2, r.y + r.height / 2);
        await page.mouse.move(r.x + r.width - 2, r.y + r.height / 2);
        expect(await txs(page), `${design}: no tilt layers`).toEqual([]);
      }
    });
  });

  test('with «reduce motion» nothing moves: no shimmer, no bobbing, no glide', async ({ page }) => {
    await openAt(page, noonOf(START));
    await show(page, habitOf(marks(10, 2, 1), 'crystal'));
    expect(await running(page, '#stage .spark, #stage .mote, #stage .spec, #stage .spec2')).toBe(0);
    expect(await running(page, '#stage .glint, #stage .glint-band'), 'no glint running across the crystals (37844f7)').toBe(0);
    expect(await page.locator('#stage .spec').first().evaluate((e) => getComputedStyle(e).transitionDuration)).toBe('0s');
    await show(page, habitOf(marks(8, 0, 0), 'pet'));
    expect(await running(page, '#stage .pet-bob, #stage .pet-jump, #stage .pet-mood')).toBe(0);
  });

  // 8a57e2a: with «reduce motion» no tilt layers and no growing previews
  test('with «reduce motion» the crystal has no tilt layers (the picture and the sparkles layer only), the start cards no growth video', async ({ page }) => {
    await openAt(page, noonOf(START));
    await expect(page.locator('button[data-design] svg').first()).toBeVisible();
    await expect(page.locator('button[data-design] video'), 'no video: the grown picture stays (1d4b630)').toHaveCount(0);
    await expect(page.locator('button[data-design] svg.fr')).toHaveCount(0);
    await show(page, habitOf(marks(10, 0, 0), 'crystal'));
    await expect(page.locator('#stage > svg')).toHaveCount(2);
    await expect(page.locator('#stage > svg.tl')).toHaveCount(0);
  });
});
