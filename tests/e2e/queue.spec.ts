import { test, expect } from '@playwright/test';
import { MockServer } from './mock';
import { QUESTIONS, answer, open, watchErrors } from './helpers';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test('три ответа без сети доходят после её возвращения, без дублей и потерь', async ({ page, context }) => {
  const errors = watchErrors(page);
  const server = new MockServer();
  await server.attach(page);
  await open(page);
  await page.locator('#go').click();
  await expect(page.locator('#qh')).toHaveText(QUESTIONS[0].text);

  server.offline = true;
  await context.setOffline(true);
  await answer(page, 0, 'первый');
  await answer(page, 1);
  await answer(page, 2, 'третий');
  await expect(page.locator('#saveStatus')).toHaveText('Нет сети, сохраню позже');
  expect(server.rows.size).toBe(0);

  server.offline = false;
  await context.setOffline(false);
  await expect(page.locator('#saveStatus')).toHaveText('Сохранено', { timeout: 20000 });
  expect([...server.rows.keys()].sort()).toEqual(['q01', 'q02', 'q03']);
  expect(server.rows.get('q01')!.text).toBe('первый');
  expect(server.rows.get('q03')!.text).toBe('третий');
  expect(await page.evaluate(() => localStorage.getItem('z42:queue'))).toBe('{}');
  expect(errors).toEqual([]);
});

test('повторы идут сами, когда сервер снова отвечает', async ({ page }) => {
  const server = new MockServer();
  await server.attach(page);
  await open(page);
  await page.locator('#go').click();
  server.offline = true;
  await answer(page, 0);
  await expect(page.locator('#saveStatus')).toHaveText(/Нет сети|Не получилось/);
  server.offline = false;
  // первая повторная попытка через 2 секунды
  await expect.poll(() => server.rows.size, { timeout: 8000 }).toBe(1);
  await expect(page.locator('#saveStatus')).toHaveText('Сохранено');
});

test('вкладку закрыли сразу после нажатия: ответ досылается при следующем открытии', async ({ context }) => {
  const server = new MockServer();
  const page = await context.newPage();
  await server.attach(page);
  await open(page);
  await page.locator('#go').click();
  server.offline = true;
  await answer(page, 0, 'успела нажать');
  await page.close({ runBeforeUnload: true });
  expect(server.rows.size).toBe(0);

  server.offline = false;
  const again = await context.newPage();
  await server.attach(again);
  await open(again);
  await expect.poll(() => server.rows.size, { timeout: 10000 }).toBe(1);
  expect(server.rows.get('q01')!.text).toBe('успела нажать');
});

test('изменённый ответ обновляет ту же строку, стёртый удаляется', async ({ page }) => {
  const server = new MockServer();
  await server.attach(page);
  await open(page);
  await page.locator('#go').click();
  await answer(page, 0, 'было');
  await expect.poll(() => server.rows.get('q01')?.text).toBe('было');
  const created = server.rows.get('q01')!.createdAt;

  await page.getByRole('button', { name: 'Назад' }).click();
  await page.locator('#note').fill('стало');
  await expect(page.locator('#next')).toHaveText('Обновить ответ');
  await page.locator('#next').click();
  await expect.poll(() => server.rows.get('q01')?.text).toBe('стало');
  expect(server.rows.size).toBe(1);
  expect(server.rows.get('q01')!.createdAt).toBe(created);

  await page.getByRole('button', { name: 'Назад' }).click();
  await page.locator('#note').fill('');
  await page.locator('.opts button[aria-pressed="true"]').click();
  await expect(page.locator('#next')).toHaveText('Стереть ответ');
  await page.locator('#next').click();
  await expect.poll(() => server.rows.has('q01')).toBe(false);
  await expect(page.locator('#saveStatus')).toHaveText('Сохранено');
});

test('на втором устройстве по той же ссылке видны прежние ответы', async ({ browser }) => {
  const server = new MockServer();
  const one = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p1 = await one.newPage();
  await server.attach(p1);
  await open(p1);
  await p1.locator('#go').click();
  for (let i = 0; i < 3; i++) await answer(p1, i, `с телефона ${i + 1}`);
  await expect.poll(() => server.rows.size).toBe(3);
  await one.close();

  const two = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p2 = await two.newPage();
  await server.attach(p2);
  await open(p2);
  await expect(p2.locator('#go')).toHaveText('Продолжить');
  await p2.locator('#go').click();
  await expect(p2.locator('#qh')).toHaveText(QUESTIONS[3].text);
  await p2.getByRole('button', { name: 'Назад' }).click();
  await expect(p2.locator('#answer')).toHaveValue('с телефона 3');
  await expect(p2.locator('#where')).toHaveText('Разминка: 3 из 7');
  await two.close();
});

test('с неверным ключом нельзя ни прочитать, ни записать', async ({ page }) => {
  const server = new MockServer();
  server.rows.set('q01', { id: 'q01', section: 'Разминка', question: '', type: 'choice', value: 'Секрет', text: '', createdAt: '2026-12-21T10:00:00.000Z', updatedAt: '2026-12-21T10:00:00.000Z' });
  await server.attach(page);
  await open(page, 'wrong_key_wrong_key_wrong_key_wrong_key');
  await expect(page.getByRole('heading', { name: 'Нужна личная ссылка' })).toBeVisible();
  await expect(page.locator('#go')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('Секрет');
  expect(server.rows.size).toBe(1);
});

test('без ключа в адресе спокойный экран', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Нужна личная ссылка' })).toBeVisible();
});

test('медленная загрузка при открытии не стирает только что сохранённый ответ', async ({ page }) => {
  const server = new MockServer();
  server.loadDelay = 3000;
  await server.attach(page);
  await open(page);
  await page.locator('#go').click();
  await answer(page, 0, 'успела до загрузки');
  await expect.poll(() => server.rows.get('q01')?.text).toBe('успела до загрузки');
  await page.waitForTimeout(3500); // снимок без ответа приходит уже после сохранения
  await page.getByRole('button', { name: 'Назад' }).click();
  await expect(page.locator('.opts button[aria-pressed="true"]')).toHaveCount(1);
  await expect(page.locator('#note')).toHaveValue('успела до загрузки');
  await page.locator('#note').fill('исправила');
  await page.locator('#next').click();
  await expect.poll(() => server.rows.get('q01')?.text).toBe('исправила');
  expect(server.rows.get('q01')!.value).toBe(QUESTIONS[0].options![0]);
});
