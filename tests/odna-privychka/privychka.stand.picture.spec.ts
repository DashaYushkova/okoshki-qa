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

/** П-5 (Dasha, 11 Dec 2026, 13:32: «надпись должна соответствовать росту»): growth g = «сделано» 1 + «по минимуму» 0.5. */
const GROWN = {
  crystal: {
    big: ['Друза выросла вместе с привычкой и сияет', 'The cluster grew along with your habit, and now it sparkles'],
    mid: ['Друза растёт вместе с привычкой и уже сияет', 'The cluster is growing along with your habit, and it already sparkles'],
    small: ['Друза только начала расти. Ещё 25 окон, и она подрастёт', 'The cluster has only just started to grow. Another 25 windows, and it’ll get bigger'],
    almost: ['Ещё немного, и друза полностью вырастет', 'Just a little more, and the cluster will be fully grown'],
  },
  camellia: {
    big: ['Камелия выросла вместе с привычкой и зацвела', 'The camellia grew along with your habit, and now it’s in bloom'],
    mid: ['Камелия растёт вместе с привычкой и уже зацвела', 'The camellia is growing along with your habit, and it’s already in bloom'],
    small: ['Камелия ещё маленькая, но уже зацвела', 'The camellia is still small, but it’s already in bloom'],
    almost: ['До полного цветения осталось совсем чуть-⁠чуть', 'Full bloom is just around the corner'],
  },
  pet: {
    big: ['Вырос вместе с привычкой!', 'All grown up, right along with your habit!'],
    mid: ['Растёт вместе с привычкой', 'Still growing, right along with your habit'],
    small: ['Ещё не вылупился, но уже готов ко второму кругу', 'Hasn’t hatched yet, but it’s ready for round two'],
    almost: ['Ещё чуть-чуть — и будет совсем взрослый', 'Just a bit more, and it’ll be all grown up'],
  },
} as const;

test.describe('Одна привычка · captions follow how much grew (П-5) @e2e @i18n', () => {
  // the boundaries: 20 and 5 for the crystal and the camellia; the tamagotchi is grown from 20 and still an egg below 1
  const FINAL: [Design, string, Mark[], keyof typeof GROWN.pet][] = [
    ['crystal', 'g 25', marks(25, 0, 0), 'big'], ['crystal', 'g 20', marks(20, 0, 5), 'big'], ['crystal', 'g 19.5', marks(19, 1, 5), 'mid'],
    ['crystal', 'g 5', marks(5, 0, 20), 'mid'], ['crystal', 'g 4.5', marks(4, 1, 20), 'small'], ['crystal', 'g 0', marks(0, 0, 25), 'small'],
    ['camellia', 'g 25', marks(25, 0, 0), 'big'], ['camellia', 'g 20', marks(20, 0, 5), 'big'], ['camellia', 'g 19.5', marks(19, 1, 5), 'mid'],
    ['camellia', 'g 5', marks(5, 0, 20), 'mid'], ['camellia', 'g 4.5', marks(4, 1, 20), 'small'], ['camellia', 'g 0', marks(0, 0, 25), 'small'],
    ['pet', 'g 20', marks(20, 0, 5), 'big'], ['pet', 'g 19.5', marks(19, 1, 5), 'mid'], ['pet', 'g 12.5 (all «по минимуму»)', marks(0, 25, 0), 'mid'],
    ['pet', 'g 1', marks(1, 0, 24), 'mid'], ['pet', 'g 0.5', marks(0, 1, 24), 'small'], ['pet', 'g 0', marks(0, 0, 25), 'small'],
  ];
  for (const [design, g, st, tier] of FINAL)
    test(`${design}, the final screen, ${g}: «${GROWN[design][tier][0]}»`, async ({ page }) => {
      await openAt(page, noonOf(START));
      const h = habitOf(st, design);
      await show(page, h, 'ru');
      expect(await caption(page)).toBe(GROWN[design][tier][0]);
      if (design === 'pet') await expect(page.locator('#stage svg[role=img]')).toHaveAttribute('aria-label', new RegExp(GROWN.pet[tier][0].replace(/[.*+?^${}()|[\]\\!]/g, '\\$&')));
      await show(page, h, 'en');
      expect(await caption(page)).toBe(GROWN[design][tier][1]);
    });

  // window 25, before its check-in: 24 check-ins so far, the same three captions
  for (const design of ['crystal', 'camellia'] as const)
    for (const [g, st, tier] of [['g 20', marks(20, 0, 4), 'big'], ['g 19.5', marks(19, 1, 4), 'mid'], ['g 4.5', marks(4, 1, 19), 'small']] as const)
      test(`${design}, window 25, ${g}: «${GROWN[design][tier][0]}»`, async ({ page }) => {
        await openAt(page, noonOf(START));
        const h = habitOf([...st], design);
        await show(page, h, 'ru');
        await expect(page.locator('#wK')).toContainText('25');
        expect(await caption(page)).toBe(GROWN[design][tier][0]);
        await show(page, h, 'en');
        expect(await caption(page)).toBe(GROWN[design][tier][1]);
      });

  // window 20 says «almost» only when 15 or more have grown by then (19 check-ins)
  for (const design of ['crystal', 'camellia', 'pet'] as const) {
    test(`${design}, window 20, g 15: «${GROWN[design].almost[0]}»`, async ({ page }) => {
      await openAt(page, noonOf(START));
      const h = habitOf(marks(15, 0, 4), design);
      await show(page, h, 'ru');
      expect(await caption(page)).toBe(GROWN[design].almost[0]);
      await show(page, h, 'en');
      expect(await caption(page)).toBe(GROWN[design].almost[1]);
    });
    test(`${design}, window 20, g 14.5: no «almost»`, async ({ page }) => {
      await openAt(page, noonOf(START));
      const h = habitOf(marks(14, 1, 4), design);
      await show(page, h, 'ru');
      expect(await caption(page)).not.toBe(GROWN[design].almost[0]);
      // the tamagotchi says how the last day went instead; the crystal and the camellia have nothing to say about window 20
      if (design === 'pet') expect(await caption(page)).toBe('Скучал, но ждёт тебя');
      if (design === 'camellia') expect(await caption(page)).toBe('');
      await show(page, h, 'en');
      expect(await caption(page)).not.toBe(GROWN[design].almost[1]);
      if (design === 'pet') expect(await caption(page)).toBe('Missed you, still waiting');
    });
  }
});

/**
 * The tamagotchi's line under the picture (40caa4a, 809a919): a new stage when it grows (g = «сделано» 1 + «по минимуму»
 * 0.5: hatched from 1, then 6, 13, 20), otherwise how the last day went; an egg until it hatches.
 */
test.describe('Одна привычка · what the tamagotchi says @e2e @i18n', () => {
  for (const [what, st, ru, en] of [
    ['after one «сделано» it hatches', marks(1, 0, 0), 'Вылупился!', 'Hatched!'],
    ['after one «по минимуму» it is still an egg', marks(0, 1, 0), 'Вот-вот вылупится и будет расти вместе с привычкой', 'About to hatch, and it’ll grow along with your habit'],
    ['a day done', marks(2, 0, 0), 'Сыт и счастлив', 'Full and happy'],
    ['a day at the minimum', ['d', 'm'], 'Перекусил, доволен', 'Had a snack, happy enough'],
    ['a day that did not happen', ['d', 'x'], 'Скучал, но ждёт тебя', 'Missed you, still waiting'],
    ['g 6: the second stage', marks(6, 0, 0), 'Подрос: уже не малыш', 'Growing up: not a baby anymore'],
    ['g 13: a teenager', marks(13, 0, 0), 'Уже подросток', 'A teenager already'],
    ['g 20: grown', marks(20, 0, 0), 'Вырос!', 'All grown up!'],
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
});

/** Where the captions sit, in the picture's 390 × 600 units (eefcde2, 4a07570; Dasha, 10 Dec 2026, 13:12–13:28). */
test.describe('Одна привычка · where the captions sit @ui', () => {
  test.slow(({ browserName }) => browserName === 'webkit', 'up to twelve page loads in one test');
  /** The page places a caption in percent of the 390 × 600 picture; back to its units, rounded to 0.1. */
  const style = (page: Page) => page.locator('#stage .note').evaluate((n) => {
    const st = (n as HTMLElement).style, u = (v: string, of: number) => (v.endsWith('%') ? Math.round(parseFloat(v) * of / 10) / 10 : v.endsWith('px') ? parseFloat(v) : NaN);
    return { left: u(st.left, 390), top: u(st.top, 600), width: u(st.width, 390), bottom: u(st.bottom, 600) };
  });

  for (const [what, st] of [['window 20', marks(19, 0, 0)], ['window 25', marks(24, 0, 0)], ['the final screen', marks(25, 0, 0)]] as const)
    test(`crystal, ${what}: left 234, top 128, 146 wide`, async ({ page }) => {
      await openAt(page, noonOf(START));
      await show(page, habitOf([...st], 'crystal'));
      expect(await style(page)).toMatchObject({ left: 234, top: 128, width: 146 });
    });

  test('camellia: the captions above the plant (windows 1, 13, 15, 17, 20) start at 206 and are 168 wide, with the same air above the plant in RU and EN', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openAt(page, noonOf(START));
    for (const n of [1, 13, 15, 17, 20]) {
      const h = habitOf(marks(n - 1, 0, 0), 'camellia');
      const air: number[] = [];
      for (const lang of ['ru', 'en'] as const) {
        await show(page, h, lang);
        expect(await caption(page), `window ${n}: a caption`).not.toBe('');
        expect(await style(page), `window ${n}, ${lang}`).toMatchObject({ left: 206, width: 168 });
        // the air between the caption and the highest bud or flower, on screen
        air.push(await page.evaluate(() => {
          const note = document.querySelector('#stage .note')!.getBoundingClientRect();
          const top = Math.min(...[...document.querySelectorAll('#stage svg [fill$="_budg)"], #stage svg [fill$="_cpA)"]')].map((e) => e.getBoundingClientRect().top));
          return top - note.bottom;
        }));
      }
      expect(Math.abs(air[0] - air[1]), `window ${n}: the same air in RU (${air[0]}) and EN (${air[1]})`).toBeLessThanOrEqual(1);
      expect(air[0], `window ${n}: the caption stays above the plant`).toBeGreaterThan(20);
      expect(air[0], `window ${n}: …and close to it`).toBeLessThan(50);
    }
  });

  test('camellia, the final screen: the caption starts 42 to the right of the top flower and ends 14 above its middle, 146 wide', async ({ page }) => {
    await openAt(page, noonOf(START));
    for (const lang of ['ru', 'en'] as const) {
      await show(page, habitOf(marks(25, 0, 0), 'camellia'), lang);
      // the top flower is the last one drawn; its group is placed at (x, y) = (top of the main stem, top − 10)
      const [x, y] = await page.evaluate(() => {
        const fl = [...document.querySelectorAll('#stage svg g')].filter((g) => /scale\(1 \.8\)/.test(g.getAttribute('transform') ?? '') && g.querySelector('[fill$="_cpA)"]'));
        const m = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(fl.at(-1)!.getAttribute('transform')!)!;
        return [Number(m[1]), Number(m[2])];
      });
      const s = await style(page);
      expect(s.left, `${lang}: left`).toBeCloseTo(x + 42, 0);
      expect(s.bottom, `${lang}: bottom`).toBeCloseTo(600 - (y + 10) + 14, 0);
      expect(s.width).toBe(146);
    }
  });
});

/** Camellia flowers (d79be4c, Dasha, 10 Dec 2026, 12:56–13:08): the first starts on window 13, full bloom only on 25. */
test.describe('Одна привычка · the camellia opens slowly @e2e', () => {
  test.slow(({ browserName }) => browserName === 'webkit', 'up to twelve page loads in one test');
  const flowers = (page: Page) => page.evaluate(() => [...document.querySelectorAll('#stage svg g')]
    .filter((g) => /scale\(1 \.8\)/.test(g.getAttribute('transform') ?? '') && g.querySelector('[fill$="_cpA)"]'))
    .map((g) => ({ width: (g as SVGGElement).getBBox().width, stamens: g.querySelectorAll('[fill$="_cst)"]').length })));

  test('no flower before window 13; the lower left opens on 13, the lower right on 15, the top one on 17', async ({ page }) => {
    await openAt(page, noonOf(START));
    for (const [n, count] of [[1, 0], [11, 0], [12, 0], [13, 1], [14, 1], [15, 2], [16, 2], [17, 3], [20, 3], [24, 3], [25, 3], [26, 3]] as const) {
      await show(page, habitOf(marks(Math.min(n - 1, 25), 0, 0), 'camellia'));
      expect((await flowers(page)).length, `window ${n === 26 ? 'the final screen' : n}`).toBe(count);
    }
  });

  test('each flower grows a little every window, stays at most 86 % of its full size until window 24 and opens fully on 25', async ({ page }) => {
    await openAt(page, noonOf(START));
    const sizes: number[][] = [];
    for (let n = 17; n <= 25; n++) {
      await show(page, habitOf(marks(n - 1, 0, 0), 'camellia'));
      sizes.push((await flowers(page)).map((f) => f.width));
    }
    for (let i = 1; i < sizes.length; i++)
      for (let f = 0; f < 3; f++) expect(sizes[i][f], `flower ${f + 1}, window ${17 + i}: bigger than the day before`).toBeGreaterThan(sizes[i - 1][f]);
    const [w24, w25] = sizes.slice(-2);
    for (let f = 0; f < 3; f++) expect(w24[f] / w25[f], `flower ${f + 1} on window 24`).toBeLessThanOrEqual(0.87);
  });

  test('stamens show only once a flower is well open: none before window 23, all three flowers have them on 25', async ({ page }) => {
    await openAt(page, noonOf(START));
    for (let n = 13; n <= 22; n++) {
      await show(page, habitOf(marks(n - 1, 0, 0), 'camellia'));
      expect((await flowers(page)).map((f) => f.stamens).every((s) => s === 0), `window ${n}`).toBe(true);
    }
    await show(page, habitOf(marks(24, 0, 0), 'camellia'));
    expect((await flowers(page)).map((f) => f.stamens > 0)).toEqual([true, true, true]);
  });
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

  test('an old camellia saved with the tamagotchi colour (aqua) is shown cream: page, pot and saucer', async ({ page }) => {
    await openAt(page, noonOf(START));
    await show(page, habitOf(marks(3, 0, 0), 'camellia', 'cream'));
    const cream = await paint(page);
    await show(page, habitOf(marks(3, 0, 0), 'camellia', 'aqua'));
    expect(await paint(page)).toEqual(cream);
  });
});

/** The crystal (eefcde2, Dasha, 10 Dec 2026): its shape follows the check-ins only, never the colour. */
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

  test('…and other check-ins draw other crystals', async ({ page }) => {
    await openAt(page, noonOf(START));
    await show(page, habitOf(st, 'crystal'));
    const a = await shape(page);
    await show(page, habitOf(st.map((m) => (m === 'm' ? 'd' : m)), 'crystal'));
    expect(await shape(page)).not.toBe(a);
  });
});

/** The design cards on the start screen show how each picture starts, not what it grows into (99908b0, 1174a18). */
test.describe('Одна привычка · the design cards show the beginning @ui', () => {
  const drawing = (page: Page, root: string) => page.evaluate((r) => [...document.querySelectorAll(`${r} svg path, ${r} svg polygon, ${r} svg ellipse, ${r} svg rect, ${r} svg circle`)]
    .filter((e) => !e.closest('.spark, .mote'))
    .map((e) => ['d', 'points', 'cx', 'cy', 'rx', 'ry', 'r', 'x', 'y', 'width', 'height', 'transform'].map((a) => e.getAttribute(a) ?? '').join(','))
    .join('|'), root);

  for (const design of ['pet', 'crystal', 'camellia'] as const)
    test(`${design}: the card draws exactly window 1 of a new habit`, async ({ page }) => {
      await openAt(page, noonOf(START));
      const card = await drawing(page, `[data-prev="${design}"]`);
      expect(card.length, 'the card has a picture').toBeGreaterThan(100);
      await show(page, habitOf([], design));
      await expect(page.locator('#wK')).toContainText('1');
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
  const tx = (page: Page) => page.locator('#stage').evaluate((s) => (s as HTMLElement).style.getPropertyValue('--tx'));

  test.describe('motion allowed', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('crystal: sparkles, specks and both highlights shimmer', async ({ page }) => {
      await openAt(page, noonOf(START));
      await show(page, habitOf(marks(10, 2, 1), 'crystal'));
      for (const sel of ['#stage .spark', '#stage .mote', '#stage .spec', '#stage .spec2']) {
        await expect(page.locator(sel).first(), sel).toBeAttached();
        expect(await running(page, sel), sel).toBeGreaterThan(0);
      }
    });

    test('tamagotchi: it bobs', async ({ page }) => {
      await openAt(page, noonOf(START));
      await show(page, habitOf(marks(8, 0, 0), 'pet'));
      expect(await running(page, '#stage .pet-bob')).toBeGreaterThan(0);
    });

    test('crystal: the highlights follow the pointer, up to 10 px either way', async ({ page }) => {
      await openAt(page, noonOf(START));
      await show(page, habitOf(marks(10, 0, 0), 'crystal'));
      const r = (await page.locator('#stage').boundingBox())!;
      await page.mouse.move(r.x + 1, r.y + r.height / 2);
      await expect.poll(() => tx(page)).toMatch(/^-9\.\d+px$|^-10\.00px$/);
      await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
      await expect.poll(() => tx(page)).toMatch(/^-?0\.\d+px$/);
      await page.mouse.move(r.x + r.width - 1, r.y + r.height / 2);
      await expect.poll(() => tx(page)).toMatch(/^9\.\d+px$|^10\.00px$/);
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
      for (const [g, want] of [[15, '5.00px'], [30, '10.00px'], [-60, '-10.00px'], [0, '0.00px']] as const) {
        await tilt(g);
        await expect.poll(() => tx(page), `gamma ${g}`).toBe(want);
      }
    });

    test('camellia and tamagotchi: nothing follows the pointer', async ({ page }) => {
      await openAt(page, noonOf(START));
      for (const design of ['camellia', 'pet'] as const) {
        await show(page, habitOf(marks(5, 0, 0), design));
        const r = (await page.locator('#stage').boundingBox())!;
        await page.mouse.move(r.x + 2, r.y + r.height / 2);
        await page.mouse.move(r.x + r.width - 2, r.y + r.height / 2);
        expect(await tx(page), design).toBe('');
      }
    });
  });

  test('with «reduce motion» nothing moves: no shimmer, no bobbing, no glide', async ({ page }) => {
    await openAt(page, noonOf(START));
    await show(page, habitOf(marks(10, 2, 1), 'crystal'));
    expect(await running(page, '#stage .spark, #stage .mote, #stage .spec, #stage .spec2')).toBe(0);
    expect(await page.locator('#stage .spec').first().evaluate((e) => getComputedStyle(e).transitionDuration)).toBe('0s');
    await show(page, habitOf(marks(8, 0, 0), 'pet'));
    expect(await running(page, '#stage .pet-bob, #stage .pet-jump, #stage .pet-mood')).toBe(0);
  });
});
