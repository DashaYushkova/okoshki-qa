import { test, expect } from '../../src/fixtures/test';
import { captureDownload } from '../../src/utils/files';
import { readStorage, seedStorage } from '../../src/utils/storage';
import { answerDoor, jan, openStand } from './helpers';

type Backup = { app: string; year: number; opened: Record<string, number>; ans: Record<string, Record<string, string>>; t: Record<string, number>; start: string; letters: Record<string, string>; lt: Record<string, number> };
const file = (data: unknown, name = 'kopiya.json') => ({ name, mimeType: 'application/json', buffer: Buffer.from(typeof data === 'string' ? data : JSON.stringify(data)) });
const backup = (ans: Record<string, string>, t = 1, extra: Partial<Backup> = {}): Backup => ({
  app: 'god-s-soboy', year: 2027, opened: Object.fromEntries(Object.keys(ans).map((k) => [k, 1])),
  ans: Object.fromEntries(Object.entries(ans).map(([k, v]) => [k, { 0: v }])), t: Object.fromEntries(Object.keys(ans).map((k) => [k, t])),
  start: '2027-01-01', letters: {}, lt: {}, ...extra,
});

/** Backups: the only way answers move between devices, so every path is covered. */
test.describe('Год с собой · backup and restore @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('«Сохранить копию» downloads a JSON backup of the year', async ({ page }) => {
    const god = await openStand(page, 3);
    await answerDoor(god, jan(2), 'в копию');
    const { name, text } = await captureDownload(page, () => god.backup.click());
    expect(name).toBe('god-s-soboy-2027-kopiya.json');
    const b = JSON.parse(text) as Backup;
    expect(b.app).toBe('god-s-soboy');
    expect(b.year).toBe(2027);
    expect(b.opened[jan(2)]).toBe(1);
    expect(Object.values(b.ans[jan(2)])).toContain('в копию');
    expect(b.start).toBe(jan(3));
    await expect(god.backupMsg).toHaveText('Копия скачивается. Её можно загрузить на другом устройстве.');
  });

  test('a backup restores answers on a "new device"', async ({ page }) => {
    const god = await openStand(page, 5);
    await god.importInput.setInputFiles(file(backup({ [jan(1)]: 'с телефона', [jan(4)]: 'ещё одна' })));
    await expect(god.backupMsg).toHaveText('Копия загружена.');
    await expect(god.opened).toHaveText('2');
    await expect(god.answered).toHaveText('2');
    await god.openDoor(jan(4));
    await expect(page.locator('#sheet textarea, #sheet input[type=text]').first()).toHaveValue('ещё одна');
  });

  test('a round trip (save → clear → load) brings everything back', async ({ page }) => {
    const god = await openStand(page, 4);
    for (const d of [1, 2, 3]) await answerDoor(god, jan(d), `день ${d}`);
    const { text } = await captureDownload(page, () => god.backup.click());
    await page.evaluate(() => localStorage.clear());
    await god.reload();
    await expect(god.answered).toHaveText('0');
    await god.importInput.setInputFiles(file(text));
    await expect(god.answered).toHaveText('3');
  });

  // Б-64 (stand 6d0375e, Dasha, 16 Dec 2026, 21:46): what is written in the copy replaces what is here, whatever the times
  test('restoring: the copy’s answer replaces the one here even when this one is newer (Б-64)', async ({ page }) => {
    await seedStorage(page, { 'god-2027': backup({ [jan(1)]: 'на этом устройстве (новее)' }, 2000) }, { stand: true });
    const god = await openStand(page, 2);
    await god.importInput.setInputFiles(file(backup({ [jan(1)]: 'из копии (старее)', [jan(2)]: 'только в копии' }, 1000)));
    await expect(god.backupMsg).toHaveText('Копия загружена.'); // the file is read asynchronously
    const st = await readStorage<Backup>(page, 'god-2027', { stand: true });
    expect(st!.ans[jan(1)]['0']).toBe('из копии (старее)');
    expect(st!.ans[jan(2)]['0']).toBe('только в копии');
  });

  test('restoring (Б-64): a wiped day takes the copy’s text, an answer empty in the copy keeps the one here, and so do letters', async ({ page }) => {
    const here: Backup = {
      ...backup({}, 0),
      opened: { [jan(3)]: 1, [jan(5)]: 1, [jan(6)]: 1, [jan(7)]: 1 },
      ans: { [jan(3)]: { 0: ' ' }, [jan(5)]: { 0: 'local5' }, [jan(6)]: { 0: 'L6a', 1: 'L6b' }, [jan(7)]: { 0: 'L7' } },
      t: { [jan(3)]: 9000, [jan(5)]: 9000, [jan(6)]: 9000, [jan(7)]: 1000 },
      letters: { 1: '', year: 'Lyear' }, lt: { 1: 9000, year: 1000 },
    };
    await seedStorage(page, { 'god-2027': here }, { stand: true });
    const god = await openStand(page, 9);
    const copy: Backup = {
      ...backup({}, 0),
      opened: { [jan(3)]: 1, [jan(5)]: 1, [jan(6)]: 1, [jan(7)]: 1 },
      ans: { [jan(3)]: { 0: 'B3' }, [jan(5)]: { 0: 'B5' }, [jan(6)]: { 0: 'B6a', 1: '' }, [jan(7)]: { 0: '' } },
      t: { [jan(3)]: 1000, [jan(5)]: 1000, [jan(6)]: 1000, [jan(7)]: 9000 },
      letters: { 1: 'Blet', year: '' }, lt: { 1: 1000, year: 9000 },
    };
    await god.importInput.setInputFiles(file(copy));
    await expect(god.backupMsg).toHaveText('Копия загружена.');
    const st = await readStorage<Backup>(page, 'god-2027', { stand: true });
    expect(st!.ans[jan(3)]['0'], 'typed in and wiped here: the copy’s text').toBe('B3');
    expect(st!.ans[jan(5)]['0'], 'newer here: still the copy’s text').toBe('B5');
    expect(st!.ans[jan(6)], 'answer by answer').toEqual({ 0: 'B6a', 1: 'L6b' });
    expect(st!.ans[jan(7)]['0'], 'a day empty in the copy keeps this one').toBe('L7');
    expect(st!.letters['1'], 'a wiped letter takes the copy’s').toBe('Blet');
    expect(st!.letters.year, 'a letter empty in the copy keeps this one').toBe('Lyear');
    await god.openDoor(jan(6));
    await expect(page.locator('#sheet textarea, #sheet input[type=text]').first()).toHaveValue('B6a');
  });

  test('restoring (Б-64): a copy of another app or broken JSON changes nothing here', async ({ page }) => {
    await seedStorage(page, { 'god-2027': backup({ [jan(1)]: 'здесь' }, 1000) }, { stand: true });
    const god = await openStand(page, 2);
    const before = await readStorage<Backup>(page, 'god-2027', { stand: true });
    for (const bad of [{ app: 'subboty', v: 1, data: {} }, '{"app":"god-s-soboy",']) {
      await god.importInput.setInputFiles(file(bad));
      await expect(god.backupMsg).toHaveText('Не получилось прочитать файл. Нужна копия, сохранённая этой страницей.');
      expect(await readStorage<Backup>(page, 'god-2027', { stand: true })).toEqual(before);
    }
  });

  test('restoring merges: a newer answer from the backup replaces the local one', async ({ page }) => {
    await seedStorage(page, { 'god-2027': backup({ [jan(1)]: 'старое' }, 1000) }, { stand: true });
    const god = await openStand(page, 2);
    await god.importInput.setInputFiles(file(backup({ [jan(1)]: 'новое' }, 5000)));
    await expect(god.backupMsg).toHaveText('Копия загружена.'); // the file is read asynchronously
    const st = await readStorage<Backup>(page, 'god-2027', { stand: true });
    expect(st!.ans[jan(1)]['0']).toBe('новое');
    await expect(god.backupMsg).toHaveText('Копия загружена.');
  });

  test('the earliest personal start is kept when merging', async ({ page }) => {
    const god = await openStand(page, 9);
    await god.importInput.setInputFiles(file(backup({ [jan(2)]: 'x' }, 1, { start: jan(2) })));
    await expect(god.backupMsg).toHaveText('Копия загружена.'); // the file is read asynchronously
    const st = await readStorage<Backup>(page, 'god-2027', { stand: true });
    expect(st!.start).toBe(jan(2));
  });

  test('entries with dates outside the backup year are ignored', async ({ page }) => {
    const god = await openStand(page, 3);
    await god.importInput.setInputFiles(file(backup({ '2026-12-31': 'не тот год', '../hack': 'x', [jan(1)]: 'ok' })));
    await expect(god.backupMsg).toHaveText('Копия загружена.'); // the file is read asynchronously
    const st = await readStorage<Backup>(page, 'god-2027', { stand: true });
    expect(Object.keys(st!.ans)).toEqual([jan(1)]);
  });

  const BAD: [string, string | object][] = [
    ['not JSON at all', 'hello'],
    ['JSON of another app', { app: 'itogi', year: 2027, ans: {} }],
    ['a backup for a year before the launch', { app: 'god-s-soboy', year: 2026, ans: {} }],
    ['a backup from the future', { app: 'god-s-soboy', year: 2031, ans: {} }],
    ['an empty object', {}],
    ['JSON null', 'null'],
  ];
  for (const [what, data] of BAD) {
    test(`rejects ${what} with a clear message`, async ({ page }) => {
      const god = await openStand(page, 3);
      await god.importInput.setInputFiles(file(data));
      await expect(god.backupMsg).toHaveText('Не получилось прочитать файл. Нужна копия, сохранённая этой страницей.');
      await expect(god.answered).toHaveText('0');
    });
  }

  test('the file picker accepts JSON only', async ({ page }) => {
    const god = await openStand(page, 1);
    await expect(god.importInput).toHaveAttribute('accept', '.json,application/json');
  });

  test('the same file can be loaded twice in a row', async ({ page }) => {
    const god = await openStand(page, 2);
    const f = file(backup({ [jan(1)]: 'дважды' }));
    await god.importInput.setInputFiles(f);
    await expect(god.backupMsg).toHaveText('Копия загружена.');
    await expect(god.importInput).toHaveValue('');
    await god.importInput.setInputFiles(f);
    await expect(god.answered).toHaveText('1');
  });
});
