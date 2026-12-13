import { test, expect } from '../../src/fixtures/test';
import { release } from '../../src/utils/release';
import { HubPage } from '../../src/pages/HubPage';
import { at } from '../../src/utils/dates';

test.describe('Hub · smoke @smoke', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: at(2026, 12, 10) });
  });

  test('opens with HTTP 200 and the Russian title', async ({ page }) => {
    const hub = new HubPage(page);
    const res = await hub.open();
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle('Okoshki · Календари для рефлексии');
    expect(await hub.htmlLang()).toBe('ru');
  });

  test('shows the main heading and the intro', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.h1).toHaveText('Календари для рефлексии');
    await expect(hub.h1).toHaveCount(1);
    await expect(hub.lead).toContainText('Ответы остаются только на твоём устройстве');
  });

  // four since the release of 11 Dec 2026 (15d8711, «(stand 8025185)»): «Офлайн-субботы» moved from «Скоро»
  test('lists the four live calendars in order', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    if ((await release()).nextHub) {
      // the next main page (production since its release): «Одна привычка» joins; sections and order follow the date
      // (hub.stand.next.spec.ts); every calendar that has a page is a link card with its h3
      for (const [id, name] of [['aGod', 'Год с собой'], ['aSlovo', 'Слово дня'], ['aSub', 'Офлайн-субботы'], ['aHab', 'Одна привычка']] as const) {
        await expect(page.locator(`a.cal#${id}`), name).toBeVisible();
        await expect(page.locator(`#${id} h3`)).toHaveText(name);
      }
      return;
    }
    await expect(hub.cards).toHaveCount(4);
    await expect(hub.cards.locator('h2')).toHaveText(['Итоги года', 'Год с собой', 'Слово дня', 'Офлайн-субботы']);
    for (const card of await hub.cards.all()) await expect(card.locator('.go')).toHaveText('Открыть календарь →');
  });

  test('lists four upcoming calendars under «Скоро»', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.soon.locator('h2')).toHaveText('Скоро');
    // the next main page: always the next four of the plan, by date (hub.stand.next.spec.ts names them day by day)
    if ((await release()).nextHub) return void (await expect(hub.soonCards).toHaveCount(4));
    await expect(hub.soonCards.locator('h3')).toHaveText(['Одна привычка', 'Что-то новое', 'Креативность', 'ИИ в повседневной жизни']);
  });

  test('shows the footer: privacy, install guide, author, contacts, copyright', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.footer).toContainText('Личные данные'); // a tile of «О проекте» since 15d8711, no full stop
    await expect(hub.footer).toContainText('На экран „Домой“');
    await expect(hub.about.locator('h3')).toHaveText('Об авторе');
    await expect(hub.contacts.locator('h3')).toHaveText('Контакты проекта');
    await expect(hub.copyright).toHaveText('© 2026 Okoshki');
  });

  test('never writes the project name in Cyrillic', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    const text = await page.locator('html').innerText();
    expect(text).not.toMatch(/Окошки/i);
    await expect(page).toHaveTitle(/Okoshki/);
  });

  test('loads without failed or 4xx/5xx requests', async ({ page, network }) => {
    const hub = new HubPage(page);
    await hub.open();
    await page.waitForLoadState('networkidle');
    const own = network.badStatus.filter((r) => !/fonts\.(googleapis|gstatic)/.test(r.url));
    expect(own, 'requests that returned an error status').toEqual([]);
  });
});
