import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { MockServer } from './mock';
import { GROUPS, QUESTIONS, afterGroup, answer, noHorizontalScroll, open, watchErrors } from './helpers';

/** Все строки, которые страница пишет на холсты: так видно, что попало на картинку. */
async function recordCanvasText(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __texts: string[] };
    w.__texts = [];
    const orig = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t: string, x: number, y: number, m?: number) {
      w.__texts.push(String(t));
      return m == null ? orig.call(this, t, x, y) : orig.call(this, t, x, y, m);
    };
  });
}

/** Подготовить уже пройденную часть анкеты прямо в хранилище страницы. */
async function seed(page: Page, lit: number, place: object) {
  await page.addInitScript(([lit, ids, place]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    const answers: Record<string, unknown> = {};
    (ids as string[]).slice(0, lit as number).forEach((id) => (answers[id] = { t: 'тест', at: '2026-01-01T00:00:00Z' }));
    localStorage.setItem('z42:answers', JSON.stringify(answers));
    localStorage.setItem('z42:place', JSON.stringify(place));
    localStorage.setItem('z42:seen', '1');
  }, [lit, QUESTIONS.map((q) => q.id), place] as const);
}

test('полный проход от звезды на входе до картинки неба', async ({ browser }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = watchErrors(page);
  await recordCanvasText(page);
  const server = new MockServer();
  await server.attach(page);
  await open(page);

  // вход: чёрное небо и одна звезда
  const seedBtn = page.locator('.seed');
  await expect(seedBtn).toHaveText('Коснись звезды');
  await expect(page.getByRole('switch', { name: 'Со звуком' })).toHaveAttribute('aria-checked', 'false');
  await seedBtn.click();
  await expect(seedBtn).toHaveCount(0);
  await expect(page.locator('h1')).toHaveText('42 звезды о тебе');
  await page.locator('#go').click();

  for (let i = 0; i < 42; i++) {
    await answer(page, i, QUESTIONS[i].kind === 'text' || QUESTIONS[i].kind === 'phrase' ? `Секретный ответ ${i + 1}` : undefined);
    if (QUESTIONS[i].star === 6) await afterGroup(page, QUESTIONS[i].group);
  }

  // финал: кнопки доступны сразу, заголовок приходит в конце
  await expect(page.locator('h1')).toHaveText('Небо собрано');
  await expect(page.locator('#saveSky')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Скопировать ответы' })).toBeVisible();
  await expect(page.locator('h1')).toBeVisible({ timeout: 25_000 });
  await expect(page.locator('.lead')).toHaveText('Все звёзды горят. Спасибо, что рассказала.');
  await noHorizontalScroll(page);

  // небо осталось игрушкой: касание и смахивание ничего не ломают и никуда не уводят
  await page.mouse.click(120, 120);
  await page.mouse.move(80, 260);
  await page.mouse.down();
  await page.mouse.move(300, 120, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('h1')).toHaveText('Небо собрано');

  // картинка неба
  const textsBefore = await page.evaluate(() => (window as unknown as { __texts: string[] }).__texts.length);
  const dl = page.waitForEvent('download');
  await page.locator('#saveSky').click();
  const file = await dl;
  expect(file.suggestedFilename()).toMatch(/\.png$/);
  const png = readFileSync((await file.path())!);
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  expect(png.readUInt32BE(16)).toBe(1080);
  expect(png.readUInt32BE(20)).toBe(1350);
  expect(png.length).toBeGreaterThan(50_000);

  // на картинке только созвездия и подписи, ответов нет
  const drawn = (await page.evaluate(() => (window as unknown as { __texts: string[] }).__texts)).slice(textsBefore);
  expect(drawn).toContain('Моё небо');
  expect(drawn).toContain('Зажжено звёзд: 42 из 42');
  for (const g of GROUPS) expect(drawn).toContain(`${g.name} · ${g.figure.toLowerCase()}`);
  expect(drawn).toHaveLength(GROUPS.length + 2);
  for (const t of drawn) expect(t).not.toContain('Секретный ответ');

  await expect.poll(() => server.rows.size, { timeout: 15000 }).toBe(42);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('вход начинается сам через 4 секунды, повторный вход короткий', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = watchErrors(page);
  const server = new MockServer();
  await server.attach(page);
  await open(page);
  await expect(page.locator('.seed')).toBeVisible();
  await page.waitForTimeout(3000);
  await expect(page.locator('.seed')).toBeVisible();
  await expect(page.locator('.seed')).toHaveCount(0, { timeout: 3000 });
  await expect(page.locator('#go')).toBeVisible();
  // весь вход укладывается в 6 секунд
  await expect(page.locator('.lead')).toBeVisible({ timeout: 6000 });

  await page.reload();
  await expect(page.locator('#go')).toBeVisible();
  await expect(page.locator('.seed')).toHaveCount(0);
  const start = Date.now();
  await page.locator('#go').click();
  await expect(page.locator('#qh')).toHaveText(QUESTIONS[0].text);
  expect(Date.now() - start).toBeLessThan(2500);
  expect(errors).toEqual([]);
});

test('финал пропускается касанием', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = watchErrors(page);
  const server = new MockServer();
  await server.attach(page);
  await seed(page, 41, { v: 'q', i: 41, max: 41, done: [0, 1, 2, 3, 4] });
  await open(page);
  await answer(page, 41);
  await afterGroup(page, 5);
  await expect(page.locator('#saveSky')).toBeVisible();
  await expect(page.locator('h1')).toBeHidden();
  await page.waitForTimeout(1500);
  await page.mouse.click(200, 150);
  await expect(page.locator('h1')).toBeVisible({ timeout: 2000 });
  await expect(page.locator('h1')).toHaveText('Небо собрано');
  expect(errors).toEqual([]);
});

test('не все звёзды: финал короче, пустые звёзды тихо мигают, к ним можно вернуться', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = watchErrors(page);
  const server = new MockServer();
  await server.attach(page);
  await seed(page, 30, { v: 'q', i: 41, max: 41, done: [0, 1, 2, 3, 4] });
  await open(page);
  await answer(page, 41);
  await afterGroup(page, 5);
  const t0 = Date.now();
  await expect(page.locator('h1')).toHaveText('Почти всё небо');
  await expect(page.locator('h1')).toBeVisible({ timeout: 15_000 });
  expect(Date.now() - t0).toBeLessThan(12_000);
  await expect(page.locator('#heavens')).toHaveClass(/\bwait\b/);
  await expect(page.locator('.picklist button')).toHaveCount(6);
  await page.locator('.picklist button').nth(4).click();
  await expect(page.locator('#qh')).toHaveText(QUESTIONS[30].text);
  await expect(page.locator('#heavens')).not.toHaveClass(/\bwait\b/);
  expect(errors).toEqual([]);
});

test('карта неба: небо поворачивается пальцем, касание мира влетает в него', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = watchErrors(page);
  const server = new MockServer();
  await server.attach(page);
  await seed(page, 17, { v: 'map', i: 17, max: 17, done: [0, 1] });
  await open(page);
  await expect(page.locator('#stage h2')).toHaveText('Твоё небо');
  await expect(page.locator('#heavens')).toHaveClass(/\borbit\b/);
  await expect(page.locator('.picklist button')).toHaveCount(6);
  await page.waitForTimeout(1500);

  // поворот: миры меняют места
  const where = () => page.evaluate(() => [...document.querySelectorAll('#heavens .con')].map((c) => c.getAttribute('transform')).join('|'));
  const box = (await page.locator('#heavens').boundingBox())!;
  const y = box.y + 190;
  const before = await where();
  await page.mouse.move(320, y);
  await page.mouse.down();
  await page.mouse.move(120, y, { steps: 8 });
  await page.mouse.up();
  expect(await where()).not.toBe(before);
  await expect(page.locator('#stage h2')).toHaveText('Твоё небо');

  // касание ближнего мира: камера влетает, открывается вопрос этого созвездия
  const front = await page.evaluate(() => {
    const cons = [...document.querySelectorAll('#heavens .con')];
    const c = cons[cons.length - 1];
    const r = c.querySelector('.hit')!.getBoundingClientRect();
    return { g: Number(c.getAttribute('data-group')), x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.mouse.click(front.x, front.y);
  // первая погасшая звезда созвездия; у собранных первая звезда
  const want = front.g === 2 ? 17 : front.g * 7;
  await expect(page.locator('#qh')).toHaveText(QUESTIONS[want].text, { timeout: 4000 });
  await expect(page.locator('#heavens')).not.toHaveClass(/\borbit\b/);
  expect(errors).toEqual([]);
});

test('уменьшенное движение: без входной сцены, финал сразу, картинка сохраняется', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce', acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = watchErrors(page);
  const server = new MockServer();
  await server.attach(page);
  await page.addInitScript(() => localStorage.removeItem('z42:seen'));
  await open(page);
  await expect(page.locator('.seed')).toHaveCount(0);
  await expect(page.locator('#go')).toBeVisible();
  await ctx.close();

  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce', acceptDownloads: true });
  const page2 = await ctx2.newPage();
  const errors2 = watchErrors(page2);
  await new MockServer().attach(page2);
  await seed(page2, 41, { v: 'q', i: 41, max: 41, done: [0, 1, 2, 3, 4] });
  await open(page2);
  await answer(page2, 41);
  await afterGroup(page2, 5);
  await expect(page2.locator('h1')).toBeVisible({ timeout: 3000 });
  await expect(page2.locator('h1')).toHaveText('Небо собрано');
  await expect(page2.locator('.toy-hint')).toHaveCount(0);
  const dl = page2.waitForEvent('download');
  await page2.locator('#saveSky').click();
  expect((await dl).suggestedFilename()).toMatch(/\.png$/);
  expect([...errors, ...errors2]).toEqual([]);
  await ctx2.close();
});
