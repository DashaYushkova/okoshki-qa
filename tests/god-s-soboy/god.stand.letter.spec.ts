import { test, expect } from '../../src/fixtures/test';
import { answerDoor, jan, openStand } from './helpers';

/** «Письмо»: on the last day of a month, an AI chat can turn the month's answers into a letter. */
test.describe('Год с собой · monthly letter @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('before the month ends the card only promises something', async ({ page }) => {
    const god = await openStand(page, 30);
    await expect(god.letterIntro).toBeVisible();
    await expect(god.letterIntro).toHaveText('В последний день каждого месяца здесь будет появляться ещё одна вещь.');
    await expect(god.letterBox).toBeHidden();
  });

  test('on the last day of January the letter tools appear', async ({ page }) => {
    const god = await openStand(page, 31);
    await expect(god.letterIntro).toBeHidden();
    await expect(god.letterBox).toBeVisible();
    await expect(god.letterSelect.locator('option')).toHaveText(['Январь']);
    await expect(god.letterBox.getByRole('link', { name: 'claude.ai' })).toHaveAttribute('href', 'https://claude.ai');
    await expect(god.letterBox.getByRole('link', { name: 'chatgpt.com' })).toHaveAttribute('href', 'https://chatgpt.com');
  });

  test('asks for at least three answered windows first', async ({ page, clipboard }) => {
    const god = await openStand(page, 31);
    await answerDoor(god, jan(1), 'один');
    await answerDoor(god, jan(2), 'два');
    await god.letterPrompt.click();
    await expect(god.letterMsg).toHaveText('Нужно хотя бы три окна с ответами в этом месяце.');
    expect(await clipboard.texts()).toEqual([]);
  });

  test('copies the request together with the month’s answers', async ({ page, clipboard }) => {
    const god = await openStand(page, 31);
    for (const d of [3, 10, 31]) await answerDoor(god, jan(d), `ответ ${d}`);
    await god.letterPrompt.click();
    await expect(god.letterMsg).toHaveText('Скопировано. Теперь открой ИИ-чат и вставь текст в поле сообщения.');
    const p = (await clipboard.last())!;
    expect(p.startsWith('Ниже мои ответы за январь 2027 года')).toBe(true);
    expect(p).toContain('# Январь 2027');
    for (const d of [3, 10, 31]) expect(p).toContain(`ответ ${d}`);
  });

  test('a pasted letter is saved and shows up in the book', async ({ page }) => {
    const god = await openStand(page, 31);
    await answerDoor(god, jan(31), 'последний день');
    await god.letterText.fill('Дорогая я, январь был хорошим.');
    await god.reload();
    await expect(god.letterText).toHaveValue('Дорогая я, январь был хорошим.');
    await god.bookOpen.click();
    await expect(page.locator('#ents .letter')).toContainText('Письмо о месяце');
    await expect(page.locator('#ents .letter')).toContainText('Дорогая я, январь был хорошим.');
  });

  test('the Markdown export includes the letter', async ({ page, clipboard }) => {
    const god = await openStand(page, 31);
    await answerDoor(god, jan(31), 'x');
    await god.letterText.fill('Письмо себе');
    await god.copyText.click();
    expect(await clipboard.last()).toContain('**Письмо о месяце**\n\nПисьмо себе');
  });
});
