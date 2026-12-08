import { test, expect } from '../../src/fixtures/test';
import { at } from '../../src/utils/dates';
import { openItogi, SPOILER_SAFE } from './helpers';

/**
 * The backup is a file everywhere (a670cf7 reverted the "paste a backup" and app-browser text copy of 9fcea07):
 * no paste field, and an app browser gets the same buttons as any other. Spoiler-safe: nothing is opened.
 */
test.use({ ...SPOILER_SAFE, reducedMotion: 'reduce' });
const INSTAGRAM = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 360.0.0.0.0';

test.describe('Итоги · the backup is a file everywhere @e2e', () => {
  test('there is no paste field: copies are loaded from a file', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 8));
    await expect(page.locator('#bPaste, #pBox, #pTa')).toHaveCount(0);
    await expect(it.importInput).toHaveAttribute('type', 'file');
  });

  for (const [lang, name] of [['ru', 'itogi-2026-kopiya.json'], ['en', 'itogi-2026-backup.json']] as const) {
    test(`«Сохранить копию» downloads ${name} (${lang})`, async ({ page }) => {
      const it = await openItogi(page, at(2026, 12, 8), { lang });
      const [dl] = await Promise.all([page.waitForEvent('download'), it.backup.click()]);
      expect(dl.suggestedFilename()).toBe(name);
    });
  }

  test.describe('inside an app browser (Instagram)', () => {
    test.use({ userAgent: INSTAGRAM });

    test('the same buttons as anywhere: .md, PDF, and the backup downloads a file', async ({ page }) => {
      const it = await openItogi(page, at(2026, 12, 8));
      await expect(page.locator('#bDl')).toBeVisible();
      await expect(page.locator('#bPdf')).toBeVisible();
      await expect(page.locator('#kTa')).toHaveCount(0);
      const [dl] = await Promise.all([page.waitForEvent('download'), it.backup.click()]);
      expect(dl.suggestedFilename()).toBe('itogi-2026-kopiya.json');
    });
  });
});
