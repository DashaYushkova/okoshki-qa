import { test, expect } from '../../src/fixtures/test';
import { captureDownload } from '../../src/utils/files';
import { icsLineProblems, readIcs } from '../../src/utils/ics';
import { addDays, day, DAY_KEY, fresh, habit, KEY, noonOf, openAt, startHabit, type Design, type Habit } from './helpers';

/**
 * Everything «Одна привычка» got while its tests were paused (10 Dec 2026, 00:06–19:59), from the entries in
 * «Изменения для тестов»: fdc2272, ef4ce0f, 7ffbbdd, 9702064, 9145c53, 809a919, f9e8a7d, b7bb356, 035c56e, d415fa7,
 * e015654, 6305e5d, d79be4c, 4a07570, 0702091, ffd9fbe. Windows 1–3 hold Dasha's draft texts: nothing here reads them.
 */
test.use({ reducedMotion: 'reduce' });
type Page = import('@playwright/test').Page;
const done25 = (o: Parameters<typeof habit>[1] = {}) => habit(Array(25).fill('d'), { start: day(1, 1), ...o });
const finishedState = () => ({ h: done25({ design: 'crystal', color: 'silver', name: 'медитировать', mini: '3 вдоха' }), later: [{ id: 'l1', t: 'бегать' }, { id: 'l2', t: 'учить испанский' }] });

test.describe('Одна привычка · the start screen @e2e', () => {
  const BASIS = {
    ru: 'В основе — идеи книги Джеймса Клира «Атомные привычки». Пересказ наш, задания тоже, плюс пара сюрпризов по пути.',
    en: 'Built on the ideas in James Clear’s Atomic Habits. Retold in our words, with tasks of our own and a few surprises along the way.',
  };
  // the lead, Dasha «да» 13 Dec 2026, 14:32 (395f1b6): «С каждым шагом растёт то, что выберешь» is gone
  const LEAD = {
    ru: 'Месяц на одну привычку. Каждое утро маленький шаг: послание и небольшое задание. Вечером одна отметка: «сделано», «по минимуму» или «не вышло».',
    en: 'A month for one habit. Every morning, a small step: a note and a little task. Every evening, one check-in: “done,” “the minimum,” or “didn’t happen.”',
  };
  for (const lang of ['ru', 'en'] as const)
    for (const [screen, iso] of [['the start screen', noonOf(day(1, 5))], ['«Откроется 1 января»', '2026-12-15T12:00']] as const)
      test(`${lang.toUpperCase()}, ${screen}: the line about the book it builds on comes right after the lead (9145c53, 809a919)`, async ({ page }) => {
        await openAt(page, iso, { lang });
        await expect(page.locator('.card .lead').first(), 'the approved lead (395f1b6)').toHaveText(LEAD[lang]);
        const honest = page.locator('.card p.honest');
        await expect(honest.first()).toHaveText(BASIS[lang]);
        await expect(page.locator('.card .lead + p.honest')).toHaveCount(1);
        if (lang === 'en') await expect(honest.first().locator('i')).toHaveText('Atomic Habits');
        else await expect(honest.first().locator('i')).toHaveCount(0);
      });

  for (const [lang, q1, q2] of [['ru', 'Читать полчаса в день', '2 страницы'], ['en', 'Read 30 minutes a day', '2 pages']] as const)
    test(`${lang.toUpperCase()}: the examples are «${q1}» and «${q2}», the same in the edit sheet (035c56e)`, async ({ page }) => {
      const p = await openAt(page, noonOf(day(1, 5)), { lang });
      await expect(p.name).toHaveAttribute('placeholder', q1);
      await expect(p.mini).toHaveAttribute('placeholder', q2);
      await startHabit(p, { mini: '' });
      await p.act('edit').click();
      await expect(page.locator('#e2')).toHaveAttribute('placeholder', q2);
    });

  test('the four habit fields are one-row text areas of up to 80 characters (f9e8a7d)', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    for (const f of [p.name, p.mini]) {
      await expect(f).toHaveJSProperty('tagName', 'TEXTAREA');
      await expect(f).toHaveClass(/\bone\b/);
      await expect(f).toHaveAttribute('rows', '1');
      await expect(f).toHaveAttribute('maxlength', '80');
    }
    await startHabit(p);
    await p.act('edit').click();
    for (const id of ['#e1', '#e2']) {
      await expect(page.locator(id)).toHaveJSProperty('tagName', 'TEXTAREA');
      await expect(page.locator(id)).toHaveAttribute('maxlength', '80');
    }
  });

  for (const design of ['camellia', 'crystal', 'pet'] as const)
    for (const lang of ['ru', 'en'] as const)
      test(`${design}, ${lang.toUpperCase()}: both examples fit on one line at 320, 360 and 390 px (035c56e)`, async ({ page }) => {
        const p = await openAt(page, noonOf(day(1, 5)), { lang, state: { draft: { name: '', mini: '', design, cols: {} } } });
        for (const w of [320, 360, 390]) {
          await page.setViewportSize({ width: w, height: 800 });
          for (const f of [p.name, p.mini]) {
            const [text, room] = await f.evaluate((el: HTMLTextAreaElement) => {
              const cs = getComputedStyle(el), c = document.createElement('canvas').getContext('2d')!;
              c.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
              return [c.measureText(el.placeholder).width, el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)];
            });
            expect(text, `${w} px: «${await f.getAttribute('placeholder')}» fits`).toBeLessThanOrEqual(room);
          }
        }
      });

  test('a long habit wraps and the field grows; line breaks become spaces (f9e8a7d)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const p = await openAt(page, noonOf(day(1, 5)));
    const h1 = await p.name.evaluate((e) => e.getBoundingClientRect().height);
    await p.name.fill('каждый вечер перед сном читать бумажную книгу не меньше получаса');
    await expect.poll(() => p.name.evaluate((e) => e.getBoundingClientRect().height)).toBeGreaterThan(h1 + 8); // at least one more line
    expect(await p.name.evaluate((e) => e.scrollHeight - e.clientHeight), 'all of it shows, no scrolling inside').toBeLessThanOrEqual(1);
    await p.mini.fill('две\nминуты');
    await expect(p.mini).toHaveValue('две минуты');
    expect((await p.state())?.draft.mini).toBe('две минуты');
  });

  test('Enter in the habit field starts only once a design is chosen; it never adds a line', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await p.name.fill('читать');
    await p.name.press('Enter');
    await expect(p.kicker).toHaveCount(0);
    await expect(p.name).toHaveValue('читать');
    await p.design('camellia').click();
    await p.name.focus();
    await p.name.press('Enter');
    await expect(p.kicker).toHaveText('Утро · шаг 1 из 25');
  });

  test('Enter in the tiny version of the edit sheet saves it and closes the sheet', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await startHabit(p);
    await p.act('edit').click();
    await page.locator('#e2').fill('две страницы');
    await page.locator('#e2').press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect((await p.state())?.h?.mini).toBe('две страницы');
  });
});

test.describe('Одна привычка · the window line @e2e', () => {
  for (const n of [1, 2, 8, 12, 13, 24, 25])
    test(`window ${n}: just «Утро · шаг ${n} из 25», nothing behind or left (9702064)`, async ({ page }) => {
      const p = await openAt(page, noonOf(addDays(day(1, 1), n - 1)), { state: { h: habit(Array(n - 1).fill('d'), { start: day(1, 1) }) } });
      await expect(p.kicker).toHaveText(`Утро · шаг ${n} из 25`);
      await p.lang('en').click();
      await expect(p.kicker).toHaveText(`Morning · step ${n} of 25`);
    });
});

/** «Стереть всё» in the footer (fdc2272): there whenever there is anything to erase. */
test.describe('Одна привычка · «Стереть всё» in the footer @e2e', () => {
  const wipe = (page: Page) => page.locator('footer button.chip[data-act=wipe]');
  test('a fresh start screen has nothing to erase, so no «Стереть всё»', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)));
    await expect(page.locator('footer button.chip[data-act=how]')).toBeVisible();
    await expect(wipe(page)).toHaveCount(0);
  });

  for (const [what, state] of [
    ['only «На потом»', { later: [{ id: 'l1', t: 'бегать' }] }],
    ['only «Мои привычки»', { past: [done25({ id: 'old' })] }],
    ['a habit under way', { h: habit(['d'], { start: day(1, 4) }) }],
  ] as const)
    test(`with ${what} there is «Стереть всё»`, async ({ page }) => {
      await openAt(page, noonOf(day(1, 5)), { state: state as never });
      await expect(wipe(page)).toHaveText('Стереть всё');
      await expect(wipe(page)).toHaveAttribute('aria-expanded', 'false');
    });

  test('its question opens right under the footer buttons and says so with aria-expanded', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)), { state: { later: [{ id: 'l1', t: 'бегать' }] } });
    await wipe(page).click();
    await expect(wipe(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('footer .wp #wpQ')).toBeVisible();
    const [chipBottom, qTop] = await page.evaluate(() => [document.querySelector('footer [data-act=wipe]')!.getBoundingClientRect().bottom, document.querySelector('#wpQ')!.getBoundingClientRect().top]);
    expect(qTop).toBeGreaterThanOrEqual(chipBottom);
    expect(qTop - chipBottom, 'right under it').toBeLessThan(80);
    await page.locator('[data-act=wipeno]').click();
    await expect(page.locator('#wpQ')).toHaveCount(0);
    await expect(wipe(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(wipe(page)).toBeFocused();
  });

  test('EN: the question and its buttons', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)), { lang: 'en', state: { later: [{ id: 'l1', t: 'run' }] } });
    await wipe(page).click();
    await expect(page.locator('#wpQ')).toHaveText('Erase all your habits, check-ins, and answers on this device? This can’t be undone.');
    await expect(page.locator('[data-act=wipeyes]')).toHaveText('Yes, erase everything');
    await expect(page.locator('[data-act=wipeno]')).toHaveText('Cancel');
  });

  test('after «Да, стереть всё» the focus is on the page, not lost: the first field of the start screen', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)), { state: { h: habit(['d'], { start: day(1, 4) }) } });
    await wipe(page).click();
    await page.locator('[data-act=wipeyes]').click();
    await expect(p.name).toBeVisible();
    const where = await page.evaluate(() => { const a = document.activeElement; return !a || a === document.body ? 'body' : (a.id || a.tagName); });
    // Б-57, fixed in 378b8ad: the pressed button goes with the question, so the focus moves to the first field
    expect(where, 'focus after erasing everything').toBe('q1');
  });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()} at 320 px: the open question and both buttons fit, nothing sticks out`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      await openAt(page, noonOf(day(1, 5)), { lang, state: { h: habit(['d'], { start: day(1, 4) }) } });
      await wipe(page).click();
      for (const b of await page.locator('[data-act=wipeyes], [data-act=wipeno]').all()) {
        expect(await b.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'the label fits its button').toBe(true);
        const r = (await b.boundingBox())!;
        expect(r.x + r.width).toBeLessThanOrEqual(320);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    });
});

/** «‹ Назад к итогам» (ef4ce0f): a way back from the start screen to the final screen, until «Начать». */
test.describe('Одна привычка · «‹ Назад к итогам» @e2e', () => {
  const back = (page: Page) => page.locator('button.chip[data-act=back]');

  test('«Ещё 25 окон» → back: the final screen again, nothing filed under «Мои привычки»', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 26)), { state: finishedState() });
    await p.act('again').click();
    await expect(back(page)).toHaveText('‹ Назад к итогам');
    await back(page).click();
    await expect(page.locator('#nxH')).toHaveText('Что дальше?');
    const st = (await p.state())!;
    expect(st.h?.name).toBe('медитировать');
    expect(st.past).toEqual([]);
    await expect(page.locator('#past [data-pi]')).toHaveCount(0);
  });

  test('a habit from «На потом» → back: the final screen again, the habit back at the top of «На потом»', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 26)), { state: finishedState() });
    await page.locator('button[data-next=l2]').click();
    await expect(p.name).toHaveValue('учить испанский');
    expect((await p.state())!.later.map((x) => x.id)).toEqual(['l1']);
    await back(page).click();
    await expect(page.locator('#nxH')).toBeVisible();
    expect((await p.state())!.later.map((x) => x.t)).toEqual(['учить испанский', 'бегать']);
    await expect(page.locator('button[data-next]')).toHaveText(['учить испанский', 'бегать']);
  });

  test('«Другая привычка» → back: the final screen again', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 26)), { state: finishedState() });
    await p.act('next').click();
    await expect(p.name).toHaveValue('');
    await back(page).click();
    await expect(page.locator('#nxH')).toBeVisible();
    expect((await p.state())!.h?.w).toHaveLength(25);
  });

  test('the way back survives a reload, and is gone once «Начать» is pressed', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 26)), { state: finishedState() });
    await p.act('next').click();
    await page.reload({ waitUntil: 'load' });
    await expect(back(page)).toBeVisible();
    await p.name.fill('бегать');
    await p.design('pet').click();
    await p.start.click();
    await expect(p.kicker).toHaveText('Утро · шаг 1 из 25');
    await page.reload({ waitUntil: 'load' });
    await expect(back(page)).toHaveCount(0);
    const st = (await p.state()) as unknown as { back?: unknown; past: Habit[] };
    expect(st.back ?? null).toBeNull();
    expect(st.past.map((x) => x.name)).toEqual(['медитировать']);
  });

  test('a first habit has no way back: the start screen of a new visitor shows none', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)));
    await expect(back(page)).toHaveCount(0);
  });

  test('in English: «‹ Back to your results»', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 26)), { lang: 'en', state: finishedState() });
    await p.act('next').click();
    await expect(back(page)).toHaveText('‹ Back to your results');
  });
});

/** «Мои привычки» for many habits (ef4ce0f): newest first, six at a time, the tally as coloured squares. */
test.describe('Одна привычка · «Мои привычки» @e2e', () => {
  const pastOf = (n: number) => Array.from({ length: n }, (_, i) => habit(Array(25).fill(i % 3 === 0 ? 'd' : i % 3 === 1 ? 'm' : 'x'), { start: addDays(day(1, 1, 2025), i * 30), id: `p${i + 1}`, name: `привычка ${i + 1}` }));
  const items = (page: Page) => page.locator('#past [data-pi]');
  const all = (page: Page) => page.locator('button.chip[data-act=pastall]');

  for (const n of [1, 6, 7, 15])
    test(`${n} habit${n > 1 ? 's' : ''}: newest first, ${Math.min(n, 6)} shown${n > 6 ? ', «Показать все» and «Свернуть»' : ', no button'}`, async ({ page }) => {
      await openAt(page, noonOf(day(1, 5)), { state: { past: pastOf(n) } });
      const names = Array.from({ length: n }, (_, i) => `привычка ${n - i}`);
      await expect(items(page).locator('b')).toHaveText(names.slice(0, 6));
      if (n <= 6) { await expect(all(page)).toHaveCount(0); return; }
      await expect(all(page)).toHaveText(`Показать все (${n})`);
      await expect(all(page)).toHaveAttribute('aria-expanded', 'false');
      await all(page).click();
      await expect(items(page).locator('b')).toHaveText(names);
      await expect(all(page)).toHaveText('Свернуть');
      await expect(all(page)).toHaveAttribute('aria-expanded', 'true');
      await all(page).click();
      await expect(items(page)).toHaveCount(6);
    });

  test('each habit: short dates and the tally as squares named in words; an unfinished one says where it stopped', async ({ page }) => {
    const stopped = habit(['d', 'd', 'm', 'x', 'd'], { start: day(12, 1, 2026), id: 'cut', name: 'бросил', open: false });
    await openAt(page, noonOf(day(1, 5)), { state: { past: [done25({ start: day(11, 1, 2026), id: 'full', name: 'дошёл' }), stopped] } });
    const [cut, full] = [items(page).nth(0), items(page).nth(1)];
    await expect(cut.locator('.dt').first()).toHaveText('1 дек. — 5 дек.');
    await expect(cut.locator('.cnt')).toHaveAttribute('role', 'img');
    await expect(cut.locator('.cnt')).toHaveAttribute('aria-label', 'Сделано 3, по минимуму 1, не вышло 1');
    // the step of its last attempt (929c585): «сделано», «сделано», «по минимуму», «не вышло» on step 4, then step 4 again
    await expect(cut.locator('.dt').last()).toHaveText('Остановлено на шаге 4 из 25'); // 395f1b6
    await expect(full.locator('.dt')).toHaveCount(1);
    await expect(full.locator('.cnt')).toHaveAttribute('aria-label', 'Сделано 25, по минимуму 0, не вышло 0');
    for (const it of [cut, full]) await expect(it.locator('svg')).toHaveCount(1);
  });

  test('in English: «Show all», «Show less», the tally and «Stopped at step N»', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)), { lang: 'en', state: { past: [...pastOf(6), habit(['d', 'x'], { start: day(12, 1, 2026), id: 'cut', name: 'cut', open: false })] } });
    await expect(all(page)).toHaveText('Show all (7)');
    await expect(items(page).first().locator('.cnt')).toHaveAttribute('aria-label', 'Done 1, the minimum 0, didn’t happen 1');
    await expect(items(page).first().locator('.dt').last()).toHaveText('Stopped at step 2 of 25');
    await all(page).click();
    await expect(all(page)).toHaveText('Show less');
  });
});

/**
 * Captions on the picture (4a07570, d79be4c, 0702091; new camellia and П-5 in 929c585): the camellia's flowers open from
 * step 18 (lower left), 19 (lower right) and 21 (the top bud); the crystal and the tamagotchi tie the end to the habit,
 * and since 929c585 the end always has one caption, whatever the mix of check-ins (Dasha, 13 Dec 2026, 11:18: «да»).
 */
test.describe('Одна привычка · captions on the picture @e2e', () => {
  const caption = async (page: Page, h: Habit, iso: string, lang: 'ru' | 'en') => {
    await page.evaluate(([k, v, dk, dv]) => { localStorage.setItem(k, v); localStorage.setItem(dk, dv); }, [KEY, JSON.stringify({ ...fresh(), h }), DAY_KEY, iso] as const);
    await page.goto(`/test/odna-privychka/?lang=${lang}`, { waitUntil: 'load' });
    const n = page.locator('#stage .note');
    return (await n.count()) ? (await n.textContent())!.replace(/ /g, ' ').trim() : '';
  };
  const at = (design: Design, n: number, fill: 'd' | 'm' | 'x' = 'd') => [habit(Array(Math.min(n - 1, 25)).fill(fill), { start: day(1, 1), design }), noonOf(addDays(day(1, 1), n - 1))] as const;

  for (const [design, n, fill, ru, en] of [
    ['camellia', 1, 'd', 'Камелия будет расти вместе с привычкой', 'The camellia will grow along with your habit'],
    ['camellia', 7, 'd', 'Появился первый бутон', 'The first bud has appeared'], // 395f1b6, Dasha «да» 13 Dec, 14:32
    ['camellia', 11, 'd', 'Бутонов уже три', 'Three buds now'],
    ['camellia', 7, 'm', 'Появился первый бутон', 'The first bud has appeared'],
    ['camellia', 18, 'd', 'Раскрывается первый цветок', 'The first flower is opening'],
    ['camellia', 19, 'd', 'Раскрывается второй цветок', 'The second flower is opening'],
    ['camellia', 21, 'd', 'Раскрывается верхний бутон', 'The top bud is opening'],
    ['camellia', 18, 'm', 'Раскрывается первый цветок', 'The first flower is opening'],
    ['camellia', 20, 'd', 'До полного цветения осталось совсем чуть-⁠чуть', 'Full bloom is just around the corner'],
    ['camellia', 25, 'd', 'Камелия выросла вместе с привычкой и зацвела', 'The camellia grew along with your habit, and now it’s in bloom'],
    ['camellia', 26, 'd', 'Камелия выросла вместе с привычкой и зацвела', 'The camellia grew along with your habit, and now it’s in bloom'],
    ['crystal', 20, 'd', 'Ещё немного, и друза полностью вырастет', 'Just a little more, and the cluster will be fully grown'],
    ['crystal', 25, 'd', 'Друза выросла вместе с привычкой и сияет', 'The cluster grew along with your habit, and now it sparkles'],
    ['crystal', 26, 'd', 'Друза выросла вместе с привычкой и сияет', 'The cluster grew along with your habit, and now it sparkles'],
    ['pet', 20, 'd', 'Ещё чуть-чуть — и будет совсем взрослый', 'Just a bit more, and it’ll be all grown up'],
    ['pet', 26, 'd', 'Вырос вместе с привычкой!', 'All grown up, right along with your habit!'],
    ['pet', 26, 'm', 'Вырос вместе с привычкой!', 'All grown up, right along with your habit!'],
    ['crystal', 26, 'm', 'Друза выросла вместе с привычкой и сияет', 'The cluster grew along with your habit, and now it sparkles'],
  ] as const)
    test(`${design}, ${n === 26 ? 'the final screen' : `window ${n}`}${fill === 'd' ? '' : ' (all «по минимуму»)'}: «${ru}»`, async ({ page }) => {
      await openAt(page, noonOf(day(1, 1)));
      const [h, iso] = at(design, n, fill);
      expect(await caption(page, h, iso, 'ru')).toBe(ru);
      if (design === 'pet') await expect(page.locator('#stage svg[role=img]')).toHaveAttribute('aria-label', new RegExp(ru.replace(/[.*+?^${}()|[\]\\!]/g, '\\$&')));
      expect(await caption(page, h, iso, 'en')).toBe(en);
    });

  test('the camellia never says «Распустился …» any more, in any window', async ({ page, browserName }) => {
    test.slow(browserName === 'webkit', 'twenty-six page loads in one test');
    await openAt(page, noonOf(day(1, 1)));
    for (let n = 1; n <= 26; n++) {
      const [h, iso] = at('camellia', n);
      expect(await caption(page, h, iso, 'ru'), `window ${n}`).not.toMatch(/Распустил/);
    }
  });

  for (const lang of ['ru', 'en'] as const)
    for (const w of [320, 390])
      test(`${lang.toUpperCase()} at ${w} px: every caption stays inside the picture and off the heading`, async ({ page, browserName }) => {
        test.slow(browserName === 'webkit', 'eleven page loads in one test');
        await page.setViewportSize({ width: w, height: 800 });
        await openAt(page, noonOf(day(1, 1)));
        for (const [design, n] of [['camellia', 1], ['camellia', 18], ['camellia', 19], ['camellia', 21], ['camellia', 20], ['camellia', 25], ['crystal', 2], ['crystal', 20], ['crystal', 25], ['pet', 20], ['pet', 26]] as const) {
          const [h, iso] = at(design, n);
          await caption(page, h, iso, lang);
          // the heading's text, not its box: since 929c585 the camellia's last caption sits beside the title, upper right
          const box = await page.evaluate(() => {
            const note = document.querySelector('#stage .note'), stage = document.querySelector('#stage'), h1 = document.querySelector('h1');
            if (!note || !stage || !h1) return null;
            const r = note.getBoundingClientRect(), s = stage.getBoundingClientRect(), range = document.createRange();
            range.selectNodeContents(h1);
            const off = [...range.getClientRects()].every((t) => r.bottom <= t.top || r.top >= t.bottom || r.right <= t.left || r.left >= t.right);
            return { inside: r.left >= s.left - 1 && r.right <= s.right + 1 && r.top >= s.top - 1 && r.bottom <= s.bottom + 1, offHeading: off };
          });
          expect(box, `${design} ${n}: there is a caption`).not.toBeNull();
          expect(box!.inside, `${design} ${n}: inside the picture`).toBe(true);
          expect(box!.offHeading, `${design} ${n}: off the heading`).toBe(true);
        }
      });
});

/** The tab and home-screen icon follow the design and the colour (d415fa7, e015654). */
test.describe('Одна привычка · the app icon @pwa', () => {
  // since 87fe335 (17 Dec 2026) every address carries ?v=2, so the new icons reach phones: names are compared without it
  const links = (page: Page) => page.evaluate(() => ['icon', 'apple-touch-icon', 'manifest'].map((r) => document.querySelector(`link[rel="${r}"]`)?.getAttribute('href')?.replace(/^.*\//, '').replace(/\?.*$/, '')));
  const queries = (page: Page) => page.evaluate(() => ['icon', 'apple-touch-icon', 'manifest'].map((r) => new URL(document.querySelector<HTMLLinkElement>(`link[rel="${r}"]`)!.href).search));
  const setOf = (design: Design | null, color: string, en = false) =>
    !design || design === 'pet' || design === 'crystal'
      ? [`icon-${design ?? 'pet'}-${color}-192.png`, `apple-touch-icon-${design ?? 'pet'}-${color}.png`, `manifest-${design ?? 'pet'}-${color}${en ? '-en' : ''}.webmanifest`]
      : ['icon-192.png', 'apple-touch-icon.png', `manifest${en ? '-en' : ''}.webmanifest`];

  for (const [what, o, expected] of [
    ['nothing chosen yet', {}, setOf(null, 'aqua')],
    ['nothing chosen yet, EN', { lang: 'en' }, setOf(null, 'aqua', true)],
    ['a crystal draft in violet', { state: { draft: { name: '', mini: '', design: 'crystal', cols: { crystal: 'violet' } } } }, setOf('crystal', 'violet')],
    ['a tamagotchi draft with no colour yet, EN', { lang: 'en', state: { draft: { name: '', mini: '', design: 'pet', cols: {} } } }, setOf('pet', 'aqua', true)],
    ['a camellia draft in sage', { state: { draft: { name: '', mini: '', design: 'camellia', cols: { camellia: 'sage' } } } }, setOf('camellia', 'sage')],
    ['a tamagotchi habit in peach, EN', { lang: 'en', state: { h: habit(['d'], { start: day(1, 4), design: 'pet', color: 'peach' }) } }, setOf('pet', 'peach', true)],
    ['a crystal habit in silver', { state: { h: habit(['d'], { start: day(1, 4), design: 'crystal', color: 'silver' }) } }, setOf('crystal', 'silver')],
    ['a camellia habit in terracotta', { state: { h: habit(['d'], { start: day(1, 4), design: 'camellia', color: 'terra' }) } }, setOf('camellia', 'terra')],
  ] as const)
    test(`${what}: ${expected[0]}`, async ({ page, request }) => {
      await openAt(page, noonOf(day(1, 5)), o as never);
      expect(await links(page)).toEqual(expected);
      expect(await queries(page), 'every address ends in ?v=2 (87fe335)').toEqual(['?v=2', '?v=2', '?v=2']);
      for (const r of ['icon', 'apple-touch-icon', 'manifest']) {
        const href = await page.locator(`link[rel="${r}"]`).evaluate((l: HTMLLinkElement) => l.href);
        expect((await request.get(href)).status(), href).toBe(200);
      }
    });

  test('the icon changes as soon as a design, a colour or the language is picked', async ({ page }) => {
    const p = await openAt(page, noonOf(day(1, 5)));
    await p.design('pet').click();
    await p.color('violet').click();
    expect(await links(page)).toEqual(setOf('pet', 'violet'));
    await p.design('crystal').click();
    expect(await links(page)).toEqual(setOf('crystal', 'aqua'));
    await p.lang('en').click();
    expect(await links(page)).toEqual(setOf('crystal', 'aqua', true));
    await p.design('camellia').click();
    expect(await links(page)).toEqual(setOf('camellia', 'cream', true));
  });
});

/** The morning reminder read the way a calendar app reads it (ical.js), Dasha 10 Dec 2026. */
test.describe('Одна привычка · the reminder as a calendar app reads it @e2e', () => {
  test('30 mornings from tomorrow at the chosen time, local time, with an alert', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)), { state: { h: habit([], { start: day(1, 5) }) } });
    await page.locator('#remT').fill('07:30');
    const { text } = await captureDownload(page, () => page.locator('button[data-act=rem]').click());
    const ics = readIcs(text, 40);
    expect(ics).toEqual(expect.objectContaining({ version: '2.0', events: 1, dtstampUtc: true, floating: true, summary: 'Одна привычка: шаг на сегодня' }));
    expect(ics.uid).toMatch(/@okoshki\.space$/);
    expect(ics.next).toHaveLength(30);
    expect(ics.next[0]).toBe('2027-01-06T07:30:00');
    expect(ics.next.at(-1)).toBe('2027-02-04T07:30:00');
    expect(ics.alarm).toEqual({ action: 'DISPLAY', trigger: 'PT0S', description: 'Одна привычка' });
    // Б-50 (fixed on the stand in 030179d): lines folded at 75 octets, CRLF at the end
    expect(icsLineProblems(text)).toEqual([]);
  });
});
