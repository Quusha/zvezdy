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
