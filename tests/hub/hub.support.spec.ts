import { test, expect } from '../../src/fixtures/test';
import { HubPage } from '../../src/pages/HubPage';
import { at } from '../../src/utils/dates';
import { isBic, isTronAddress, isValidIban } from '../../src/utils/finance';

/** «Поддержать проект»: payment details must be exact, valid and copy without spaces. */
const PAY = [
  { bank: 'TBC Bank · Грузия', shown: 'GE02 TB74 7874 5061 2000 05', copied: 'GE02TB7478745061200005', kind: 'iban' },
  { bank: 'Wise · Европа', shown: 'BE81 9676 1540 2924', copied: 'BE81967615402924', kind: 'iban' },
  { bank: 'USDT · сеть TRON (TRC-20)', shown: 'TWFfHywYKQfUzeLtNSBd33Sg91xNPvYMLJ', copied: 'TWFfHywYKQfUzeLtNSBd33Sg91xNPvYMLJ', kind: 'tron' },
] as const;

test.describe('Hub · support the project @e2e', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: at(2026, 12, 10) });
  });

  for (const [i, p] of PAY.entries()) {
    test(`${p.bank}: details are shown and valid`, async ({ page }) => {
      const hub = new HubPage(page);
      await hub.open();
      const block = hub.payBlocks.nth(i);
      await expect(block.locator('h5')).toHaveText(p.bank);
      await expect(block.locator('.num')).toHaveText(p.shown);
      expect(p.shown.replace(/\s/g, '')).toBe(p.copied);
      expect(p.kind === 'iban' ? isValidIban(p.copied) : isTronAddress(p.copied), `${p.copied} must be a valid ${p.kind}`).toBe(true);
    });

    test(`${p.bank}: «Скопировать» copies the value without spaces`, async ({ page, clipboard }) => {
      const hub = new HubPage(page);
      await hub.open();
      await hub.copyButtons.nth(i).click();
      expect(await clipboard.last()).toBe(p.copied);
    });

    test(`${p.bank}: the button confirms with ✓ and then restores its label`, async ({ page, clipboard }) => {
      void clipboard;
      const hub = new HubPage(page);
      await hub.open();
      const btn = hub.copyButtons.nth(i);
      await btn.click();
      await expect(btn).toHaveText('✓');
      await page.clock.runFor(1600);
      await expect(btn).toHaveText('Скопировать');
    });
  }

  test('the English page copies the same values', async ({ page, clipboard }) => {
    const hub = new HubPage(page);
    await hub.open({ lang: 'en' });
    for (const [i, p] of PAY.entries()) {
      await hub.copyButtons.nth(i).click();
      expect(await clipboard.last()).toBe(p.copied);
    }
    await page.clock.runFor(1600);
    await expect(hub.copyButtons).toHaveText(['Copy', 'Copy', 'Copy']);
  });

  test('beneficiary names and the Wise BIC are shown', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.payBlocks.nth(0)).toContainText('P/E Darya Yushkova'); // since 15d8711 (stand 7201ecf), was in capitals
    await expect(hub.payBlocks.nth(1)).toContainText('Darya Yushkova');
    const bic = (await hub.payBlocks.nth(1).locator('.pmeta', { hasText: 'BIC' }).innerText()).replace('BIC', '').trim();
    expect(bic).toBe('TRWIBEB1XXX');
    expect(isBic(bic)).toBe(true);
  });

  test('currencies are listed for each account', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.payBlocks.nth(0).locator('.chip')).toHaveText(['GEL', 'EUR', 'USD']);
    await expect(hub.payBlocks.nth(1).locator('.chip')).toHaveText(['EUR', 'USD', 'GBP', 'AUD', 'CAD', 'JPY']);
  });

  test('the USDT block has a QR code', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    const qr = hub.payBlocks.nth(2).locator('svg.qr');
    await expect(qr).toBeVisible();
    await expect(qr).toHaveAttribute('role', 'img');
    const box = await qr.boundingBox();
    expect(box!.width).toBeGreaterThan(60);
    expect(Math.abs(box!.width - box!.height)).toBeLessThan(2);
  });

  test('a failing clipboard does not break the page', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => { throw new Error('denied'); } } }));
    const hub = new HubPage(page);
    await hub.open();
    await hub.copyButtons.first().click();
    await expect(hub.copyButtons.first()).toHaveText('Скопировать');
  });
});
