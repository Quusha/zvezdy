import { test, expect } from '@playwright/test';
import { MockServer } from './mock';
import { QUESTIONS, afterGroup, answer, noHorizontalScroll, open, watchErrors } from './helpers';

test('без WebGL2 анкета полностью проходится на запасной canvas-сцене', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    // @ts-expect-error подмена для теста
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      if (type === 'webgl2' || type === 'webgl') return null;
      // @ts-expect-error подмена для теста
      return orig.call(this, type, ...rest);
    };
  });
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = watchErrors(page);
  const server = new MockServer();
  await server.attach(page);
  await open(page);
  await expect(page.locator('html')).toHaveAttribute('data-tier', '0');
  await expect(page.locator('#world')).not.toHaveClass(/\bon\b/);
  await page.locator('#go').click();
  for (let i = 0; i < 42; i++) {
    await answer(page, i);
    if (QUESTIONS[i].star === 6) await afterGroup(page, QUESTIONS[i].group);
  }
  await expect(page.locator('h1')).toHaveText('Небо собрано');
  await noHorizontalScroll(page);
  await expect.poll(() => server.rows.size, { timeout: 15000 }).toBe(42);
  expect(errors).toEqual([]);
});

test('потеря WebGL-контекста: небо уходит на уровень 0, черновик на месте', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = watchErrors(page);
  const server = new MockServer();
  await server.attach(page);
  await open(page);
  await page.locator('#go').click();
  await expect(page.locator('#qh')).toHaveText(QUESTIONS[0].text);
  await expect(page.locator('#world')).toHaveClass(/\bon\b/, { timeout: 15000 });
  await page.locator('.opts button').nth(1).click();
  await page.locator('#note').fill('черновик до потери');
  await page.evaluate(() => {
    const gl = (document.getElementById('world') as HTMLCanvasElement).getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  });
  await expect(page.locator('html')).toHaveAttribute('data-tier', '0');
  await expect(page.locator('#world')).not.toHaveClass(/\bon\b/);
  await expect(page.locator('#note')).toHaveValue('черновик до потери');
  await expect(page.locator('.opts button[aria-pressed="true"]')).toHaveCount(1);
  await page.locator('#next').click();
  await expect.poll(() => server.rows.get('q01')?.text).toBe('черновик до потери');
  expect(errors).toEqual([]);
});
