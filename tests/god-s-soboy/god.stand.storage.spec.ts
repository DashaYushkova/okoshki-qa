import { test, expect } from '../../src/fixtures/test';
import { readStorage } from '../../src/utils/storage';
import { answerDoor, jan, openStand } from './helpers';

/**
 * Edge cases around the browser's storage: the visitor blocks site data, the storage is full, or the
 * calendar is open in two tabs at once (a browser tab and the installed app, two windows, a tab left open).
 */
test.describe('Год с собой · when the browser can’t save @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const how of ['blocked', 'full'] as const) {
    test(`storage ${how}: the calendar still opens and windows can be answered`, async ({ page }) => {
      const god = await openStand(page, 5, { storage: how });
      await expect(god.h1).toHaveText('Год с собой');
      await expect(god.doors.first()).toBeVisible();
      await god.openDoor(jan(3));
      await god.answer('ответ без сохранения');
      // the answer stays for this visit: the counters see it
      await god.closeSheet();
      await expect(god.answered).toHaveText('1');
    });

    test(`storage ${how}: the window says it can’t save and suggests copying the answer`, async ({ page }) => {
      const god = await openStand(page, 5, { storage: how });
      await god.openDoor(jan(3));
      await god.answer('ответ без сохранения');
      await expect(god.saveState).toHaveText('Этот браузер не даёт сохранять. Скопируй ответ, чтобы не потерять');
    });
  }

  test('storage blocked: the warning in English', async ({ page }) => {
    const god = await openStand(page, 5, { storage: 'blocked' });
    await god.langButton('en').click();
    await god.openDoor(jan(3));
    await god.answer('an answer');
    await expect(god.saveState).toHaveText('This browser won’t let the page save. Copy your answer so you don’t lose it');
  });

  for (const how of ['blocked', 'full'] as const) {
    test(`storage ${how}: an English link (?lang=en) still opens the English calendar (fixed 8 Dec 2026)`, async ({ page }) => {
      const god = await openStand(page, 5, { storage: how, lang: 'en' });
      await expect(god.langButton('en')).toHaveAttribute('aria-pressed', 'true');
      await expect(god.h1).toHaveText(/^A\sYear\sWith\sYourself$/i);
    });
  }

  test('storage blocked: Она / Он and RU / EN still switch for this visit', async ({ page }) => {
    const god = await openStand(page, 5, { storage: 'blocked' });
    await god.gender('m').click();
    await expect(god.gender('m')).toHaveAttribute('aria-pressed', 'true');
    await god.langButton('en').click();
    await expect(god.langButton('en')).toHaveAttribute('aria-pressed', 'true');
    await expect(god.h1).toHaveText(/^A\sYear\sWith\sYourself$/i);
  });
});

test.describe('Год с собой · open in two tabs @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('a tab opened later sees the answers written in the first one', async ({ page, context }) => {
    const a = await openStand(page, 5);
    await answerDoor(a, jan(1), 'из первой вкладки');
    const b = await openStand(await context.newPage(), 5);
    await expect(b.answered).toHaveText('1');
  });

  test('answers written in two open tabs are both kept (fixed 8 Dec 2026)', async ({ page, context }) => {
    const a = await openStand(page, 5);
    const b = await openStand(await context.newPage(), 5);
    await answerDoor(a, jan(1), 'из первой вкладки');
    await answerDoor(b, jan(2), 'из второй вкладки');
    const st = await readStorage<{ ans?: Record<string, unknown> }>(page, 'god-2027', { stand: true });
    expect(Object.keys(st?.ans ?? {}).sort()).toEqual([jan(1), jan(2)]);
    await a.reload();
    await expect(a.answered).toHaveText('2');
  });

  test('an answer written in one tab shows up in the other one right away, without a reload', async ({ page, context }) => {
    const a = await openStand(page, 5);
    const b = await openStand(await context.newPage(), 5);
    await answerDoor(a, jan(1), 'из первой вкладки');
    await expect(b.answered).toHaveText('1');
    await expect(b.opened).toHaveText('1');
  });

  test('the real calendar and the stand do not mix, even in two tabs', async ({ page, context }) => {
    const a = await openStand(page, 5);
    const real = await context.newPage();
    await real.clock.install({ time: new Date('2026-12-08T12:00:00+04:00') });
    await real.goto('/god-s-soboy/');
    await answerDoor(a, jan(1), 'на стенде');
    expect(await readStorage(real, 'god-2027')).toBeNull();
  });
});
