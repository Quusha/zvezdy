import { test, expect, type Page } from '@playwright/test';
import { MockServer } from './mock';
import { QUESTIONS, answer, noHorizontalScroll, open, watchErrors } from './helpers';

/** Время от нажатия до вопроса, который уже можно прочитать целиком. */
async function pressToReadable(page: Page): Promise<number> {
  return page.evaluate(() => new Promise<number>((res) => {
    const prev = document.getElementById('qh')?.textContent;
    const t0 = performance.now();
    (document.getElementById('next') as HTMLButtonElement).click();
    const check = () => {
      const h = document.getElementById('qh');
      const stage = document.getElementById('stage')!;
      const ready = h && h.textContent !== prev && getComputedStyle(stage).opacity === '1' &&
        [...h.querySelectorAll<HTMLElement>('.line')].every((s) => getComputedStyle(s).opacity === '1');
      if (ready) res(performance.now() - t0);
      else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  }));
}

test('сценка вопроса: открывается, сворачивается в звезду, следующий вопрос читается быстрее 1.4 с', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = watchErrors(page);
  const server = new MockServer();
  await server.attach(page);
  await open(page);
  await page.locator('#go').click();
  await expect(page.locator('#qh')).toHaveText(QUESTIONS[0].text);
  const vig = page.locator('canvas.vig');
  await expect(vig).toHaveCSS('visibility', 'visible');
  await expect.poll(async () => Number(await vig.evaluate((e) => getComputedStyle(e).opacity))).toBeGreaterThan(0.95);

  await page.locator('.opts button').nth(2).click();
  await page.waitForTimeout(400);
  const ms = await pressToReadable(page);
  expect(ms, 'от нажатия до читаемого вопроса').toBeLessThan(1400);
  await expect(page.locator('#qh')).toHaveText(QUESTIONS[1].text);
  await expect.poll(() => server.rows.get('q01')?.value).toBe(QUESTIONS[0].options![2]);
  // сценка следующего вопроса раскрылась
  await expect.poll(async () => Number(await vig.evaluate((e) => getComputedStyle(e).opacity)), { timeout: 3000 }).toBeGreaterThan(0.95);
  expect(errors).toEqual([]);
});

test('пропуск: сценка гаснет без отправки, долгое нажатие зажигает звезду как обычно', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = watchErrors(page);
  const server = new MockServer();
  await server.attach(page);
  await open(page);
  await page.locator('#go').click();
  await expect(page.locator('#next')).toHaveText('Пропустить');
  await page.locator('#next').click();
  await expect(page.locator('#qh')).toHaveText(QUESTIONS[1].text);
  // долгое нажатие на «Зажечь звезду»
  await page.locator('#range').fill('20');
  const box = (await page.locator('#next').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(600);
  await page.mouse.up();
  await expect(page.locator('#qh')).toHaveText(QUESTIONS[2].text);
  await expect.poll(() => server.rows.get('q02')?.value).toBe('20');
  expect(server.rows.has('q01')).toBe(false);
  await noHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('активность «Заряди облако и отпусти» не мешает идти дальше', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = watchErrors(page);
  const server = new MockServer();
  await server.attach(page);
  await open(page);
  await page.locator('#go').click();
  for (let i = 0; i < 7; i++) await answer(page, i);
  await expect(page.locator('#stage h2')).toHaveText('Это молния');
  await expect(page.locator('#stage .act')).toHaveText('Заряди облако и отпусти');
  await page.waitForTimeout(3500);
  // провести пальцем по небу и отпустить
  await page.mouse.move(120, 150);
  await page.mouse.down();
  for (let k = 0; k < 30; k++) await page.mouse.move(120 + Math.sin(k / 3) * 80, 150 + Math.cos(k / 4) * 40);
  await page.mouse.up();
  await page.waitForTimeout(300);
  await noHorizontalScroll(page);
  await page.locator('#stage button').first().click();
  await expect(page.locator('#qh')).toHaveText(QUESTIONS[7].text);
  expect(errors).toEqual([]);
});

/** Заполнить ответ на вопрос i, не нажимая главную кнопку. */
async function fill(page: Page, i: number) {
  const q = QUESTIONS[i];
  if (q.kind === 'text' || q.kind === 'phrase') await page.locator('#answer').fill(`Ответ ${i + 1}, тёплый и длинный`);
  if (q.kind === 'choice') await page.locator('.opts button').nth(i % 4).click();
  if (q.kind === 'multi') for (const n of [0, 3, 5]) await page.locator('.tags button').nth(n).click();
  if (q.kind === 'scale') await page.locator('#range').fill('95');
}

test('миры 2 и 3: сценки q08-q21 раскрываются, вопросы читаются быстрее 1.4 с, активности не мешают', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = watchErrors(page);
  const server = new MockServer();
  await server.attach(page);
  await open(page);
  await page.locator('#go').click();
  for (let i = 0; i < 7; i++) await answer(page, i);
  await page.locator('#stage button').first().click();
  const vig = page.locator('canvas.vig');
  for (let i = 7; i < 14; i++) {
    await expect(page.locator('#qh')).toHaveText(QUESTIONS[i].text);
    await expect.poll(async () => Number(await vig.evaluate((e) => getComputedStyle(e).opacity)), { timeout: 3000 }).toBeGreaterThan(0.95);
    await fill(page, i);
    await page.waitForTimeout(300);
    if (QUESTIONS[i].star === 6) {
      await page.locator('#next').click();
      continue;
    }
    const ms = await pressToReadable(page);
    expect(ms, `от нажатия до читаемого вопроса после ${QUESTIONS[i].id}`).toBeLessThan(1400);
  }
  // экран домика: рисуем по инею
  await expect(page.locator('#stage h2')).toHaveText('Это домик');
  await expect(page.locator('#stage .act')).toHaveText('Нарисуй что-нибудь на стекле');
  await page.waitForTimeout(3500);
  await page.mouse.move(60, 160);
  await page.mouse.down();
  for (let k = 0; k < 30; k++) await page.mouse.move(60 + k * 9, 160 + Math.sin(k / 3) * 40);
  await page.mouse.up();
  await expect(page.locator('canvas.play')).toHaveCount(1);
  await noHorizontalScroll(page);
  await page.locator('#stage button').first().click();
  for (let i = 14; i < 21; i++) {
    await expect(page.locator('#qh')).toHaveText(QUESTIONS[i].text);
    await expect.poll(async () => Number(await vig.evaluate((e) => getComputedStyle(e).opacity)), { timeout: 3000 }).toBeGreaterThan(0.95);
    await fill(page, i);
    await page.waitForTimeout(300);
    if (QUESTIONS[i].star === 6) {
      // открытка улетает самолётиком, сцена созвездия всё равно наступает
      await page.locator('#next').click();
      continue;
    }
    const ms = await pressToReadable(page);
    expect(ms, `от нажатия до читаемого вопроса после ${QUESTIONS[i].id}`).toBeLessThan(1400);
  }
  // экран чашки: держим чайник над пиалами
  await expect(page.locator('#stage h2')).toHaveText('Это чашка чая');
  await expect(page.locator('#stage .act')).toHaveText('Разлей чай по пиалам');
  await page.waitForTimeout(3500);
  await page.mouse.move(100, 250);
  await page.mouse.down();
  await page.waitForTimeout(800);
  await page.mouse.up();
  await noHorizontalScroll(page);
  await page.locator('#stage button').first().click();
  await expect(page.locator('#qh')).toHaveText(QUESTIONS[21].text);
  // активность ушла вместе с экраном созвездия
  await expect(page.locator('html')).not.toHaveClass(/charge-on/);
  await expect.poll(() => server.rows.size, { timeout: 5000 }).toBe(21);
  expect(errors).toEqual([]);
});

test('миры 4, 5 и 6: сценки q22-q42 раскрываются, вопросы читаются быстрее 1.4 с, активности не мешают', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = watchErrors(page);
  const server = new MockServer();
  await server.attach(page);
  await open(page);
  await page.locator('#go').click();
  for (let g = 0; g < 3; g++) {
    for (let i = g * 7; i < g * 7 + 7; i++) await answer(page, i);
    await page.locator('#stage button').first().click();
  }
  const vig = page.locator('canvas.vig');
  const plays: [string, string, (p: Page) => Promise<void>][] = [
    ['Это кошка', 'Поведи огонёк, кошка заметит', async (p) => {
      await p.mouse.move(300, 300);
      await p.mouse.down();
      for (let k = 0; k < 20; k++) await p.mouse.move(300 - k * 8, 300 + k * 3);
      await p.waitForTimeout(1500);
      await p.mouse.up();
    }],
    ['Это рыбка', 'Коснись воды', async (p) => {
      await p.mouse.move(200, 300);
      await p.mouse.down();
      for (let k = 0; k < 30; k++) await p.mouse.move(200 + Math.cos(k / 4) * 60, 300 + Math.sin(k / 4) * 30);
      await p.mouse.up();
    }],
    ['Это парусник', 'Смахни, чтобы поймать ветер', async (p) => {
      for (let n = 0; n < 3; n++) {
        await p.mouse.move(40, 320);
        await p.mouse.down();
        for (let k = 0; k <= 10; k++) await p.mouse.move(40 + k * 30, 320);
        await p.mouse.up();
      }
    }],
  ];
  for (let g = 3; g < 6; g++) {
    for (let i = g * 7; i < g * 7 + 7; i++) {
      await expect(page.locator('#qh')).toHaveText(QUESTIONS[i].text);
      await expect.poll(async () => Number(await vig.evaluate((e) => getComputedStyle(e).opacity)), { timeout: 3000 }).toBeGreaterThan(0.95);
      await fill(page, i);
      await page.waitForTimeout(300);
      if (QUESTIONS[i].star === 6) {
        await page.locator('#next').click();
        continue;
      }
      const ms = await pressToReadable(page);
      expect(ms, `от нажатия до читаемого вопроса после ${QUESTIONS[i].id}`).toBeLessThan(1400);
    }
    const [title, act, play] = plays[g - 3];
    await expect(page.locator('#stage h2')).toHaveText(title);
    await expect(page.locator('#stage .act')).toHaveText(act);
    await page.waitForTimeout(3500);
    await play(page);
    await expect(page.locator('canvas.play')).toHaveCount(1);
    await noHorizontalScroll(page);
    // первая кнопка ведёт дальше и нажимается сразу после игры
    await page.locator('#stage button').first().click();
    if (g < 5) await expect(page.locator('#qh')).toHaveText(QUESTIONS[(g + 1) * 7].text);
  }
  await expect(page.locator('html')).not.toHaveClass(/charge-on/);
  await expect.poll(() => server.rows.size, { timeout: 5000 }).toBe(42);
  expect(errors).toEqual([]);
});
