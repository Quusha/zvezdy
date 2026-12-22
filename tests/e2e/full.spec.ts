import { test, expect } from '@playwright/test';
import { MockServer } from './mock';
import { QUESTIONS, afterGroup, answer, noHorizontalScroll, open, watchErrors } from './helpers';

const SIZES = [
  { w: 390, h: 844, reduced: false },
  { w: 360, h: 740, reduced: true },
  { w: 1280, h: 800, reduced: true },
];

for (const s of SIZES) {
  test(`полный проход 42 вопросов на ${s.w}px${s.reduced ? ' (уменьшенное движение)' : ''}`, async ({ browser }) => {
    const ctx = await browser.newContext({
      viewport: { width: s.w, height: s.h },
      hasTouch: s.w < 700,
      reducedMotion: s.reduced ? 'reduce' : 'no-preference',
    });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    const server = new MockServer();
    await server.attach(page);
    await open(page);

    await expect(page.locator('h1')).toHaveText('42 звезды о тебе');
    await expect(page.locator('.hint')).toContainText('ответ сразу приходит мне');
    await noHorizontalScroll(page);
    await page.locator('#go').click();

    for (let i = 0; i < 42; i++) {
      const special = i === 4 ? '=1+1' : i === 6 ? 'Әнім: «Қазақ елі» 🌟 ұлы өңір, һәм ғажап, і, ү, қ, ң' : undefined;
      await answer(page, i, special);
      await noHorizontalScroll(page);
      if (QUESTIONS[i].star === 6) await afterGroup(page, QUESTIONS[i].group);
    }

    await expect(page.locator('h1')).toHaveText('Небо собрано');
    await expect(page.locator('.lead')).toHaveText('Все звёзды горят. Спасибо, что рассказала.');
    await expect(page.getByRole('button', { name: 'Скопировать ответы' })).toBeVisible();
    await noHorizontalScroll(page);

    // всё дошло до сервера: 42 строки, без дублей, с правильными типами
    await expect.poll(() => server.rows.size, { timeout: 15000 }).toBe(42);
    await expect(page.locator('#saveStatus')).toHaveText('Сохранено');
    expect(server.rows.get('q05')!.text).toBe('=1+1');
    expect(server.rows.get('q07')!.text).toBe('Әнім: «Қазақ елі» 🌟 ұлы өңір, һәм ғажап, і, ү, қ, ң');
    expect(server.rows.get('q09')!.type).toBe('multi');
    expect(server.rows.get('q09')!.value.split(', ')).toHaveLength(3);
    expect(server.rows.get('q02')!.value).toBe('70');
    expect(server.rows.get('q04')!.value).toBe('Бирюзовый');
    expect(server.rows.get('q17')!.section).toBe('Твои люди');
    // запросы простые: text/plain, без предварительного CORS-запроса
    expect(server.requests.every((r) => r.method === 'POST' && r.contentType.startsWith('text/plain'))).toBe(true);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test('пропуск оставляет звезду тусклой и ничего не отправляет', async ({ page }) => {
  const server = new MockServer();
  await server.attach(page);
  await open(page);
  await page.locator('#go').click();
  await expect(page.locator('#next')).toHaveText('Пропустить');
  await page.locator('#next').click();
  await expect(page.locator('#qh')).toHaveText(QUESTIONS[1].text);
  await page.waitForTimeout(500);
  expect(server.requests.filter((r) => r.body?.action === 'save')).toHaveLength(0);
});

test('черновик не уходит на сервер, пока не нажата кнопка', async ({ page }) => {
  const server = new MockServer();
  await server.attach(page);
  await open(page);
  await page.locator('#go').click();
  await page.locator('#note').fill('пишу, но не подтверждаю');
  await page.waitForTimeout(800);
  expect(server.requests.filter((r) => r.body?.action === 'save')).toHaveLength(0);
  await page.reload();
  await expect(page.locator('#note')).toHaveValue('пишу, но не подтверждаю');
});
