import { test, expect } from '../../src/fixtures/test';
import { at } from '../../src/utils/dates';
import { readStorage, seedStorage } from '../../src/utils/storage';
import { openItogi, SPOILER_SAFE } from './helpers';

/**
 * «Загрузить копию» merges a backup into what is on the device: per window the answer changed last wins,
 * the letter likewise, opened windows add up, and anything that is not a window of December is ignored.
 * Spoiler-safe: only our own seeded answers are compared, as yes/no.
 */
test.use({ ...SPOILER_SAFE, reducedMotion: 'reduce' });
type State = { opened?: Record<string, number>; ans?: Record<string, Record<string, unknown> | unknown>; t?: Record<string, number>; letter?: string; lt?: number };
type Stored = { opened: Record<string, number>; ans: Record<string, Record<string, string>>; t: Record<string, number>; letter: string; lt: number };

async function restore(page: import('@playwright/test').Page, here: State, file: State) {
  await seedStorage(page, { 'itogi-2026': { opened: {}, ans: {}, t: {}, letter: '', lt: 0, ...here } });
  const it = await openItogi(page, at(2026, 12, 8));
  await it.importInput.setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'itogi', year: 2026, ...file })) });
  await expect(it.backupMsg).toHaveText('Копия загружена.');
  return { it, st: (await readStorage<Stored>(page, 'itogi-2026'))! };
}

test.describe('Итоги · how a backup is merged @e2e', () => {
  test('an answer changed here later than in the copy is kept', async ({ page }) => {
    const { st } = await restore(page, { opened: { 1: 1 }, ans: { 1: { 0: 'новее, здесь' } }, t: { 1: 2000 } }, { opened: { 1: 1 }, ans: { 1: { 0: 'старее, в копии' } }, t: { 1: 1000 } });
    expect(st.ans['1']['0'] === 'новее, здесь').toBe(true);
  });

  test('an answer changed in the copy later than here replaces it', async ({ page }) => {
    const { st } = await restore(page, { opened: { 1: 1 }, ans: { 1: { 0: 'старее, здесь' } }, t: { 1: 1000 } }, { opened: { 1: 1 }, ans: { 1: { 0: 'новее, в копии' } }, t: { 1: 2000 } });
    expect(st.ans['1']['0'] === 'новее, в копии').toBe(true);
    expect(st.t['1']).toBe(2000);
  });

  test('the letter written later wins, whichever side it is on', async ({ page }) => {
    const a = await restore(page, { letter: 'письмо здесь', lt: 1000 }, { letter: 'письмо в копии', lt: 2000 });
    expect(a.st.letter === 'письмо в копии').toBe(true);
  });

  test('an older letter in the copy does not replace the one here', async ({ page }) => {
    const { st } = await restore(page, { letter: 'письмо здесь', lt: 2000 }, { letter: 'письмо в копии', lt: 1000 });
    expect(st.letter === 'письмо здесь').toBe(true);
  });

  test('opened windows add up', async ({ page }) => {
    const { it, st } = await restore(page, { opened: { 1: 1 } }, { opened: { 2: 1, 3: 1 } });
    expect(Object.keys(st.opened).sort()).toEqual(['1', '2', '3']);
    await expect(it.opened).toHaveText('3');
  });

  test('anything that is not a December window is ignored, and answers are kept as text', async ({ page }) => {
    const { it, st } = await restore(page, { opened: { 1: 1 } }, {
      opened: { 0: 1, 32: 1, 5: 1, x: 1 },
      ans: { 0: { 0: 'нулевой' }, 40: { 0: 'сороковой' }, 5: 'не объект', 6: { 0: 7 } },
      t: { 0: 5, 40: 5, 5: 5, 6: 5 },
    });
    expect(Object.keys(st.opened).sort()).toEqual(['1', '5']);
    expect(Object.keys(st.ans).sort()).toEqual(['6']);
    expect(st.ans['6']['0']).toBe('7');
    await expect(it.opened).toHaveText('2');
  });
});
