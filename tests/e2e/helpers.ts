import { expect, type Page } from '@playwright/test';
import { GROUPS, QUESTIONS } from '../../src/questions';
import { KEY } from './mock';

export { QUESTIONS, GROUPS };

export async function open(page: Page, key = KEY) {
  await page.goto('/#' + key);
}

export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    // сетевые ошибки ожидаемы в тестах без сети
    if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED|net::/.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

export async function noHorizontalScroll(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over, 'горизонтальная прокрутка').toBeLessThanOrEqual(0);
}

/** Ответить на вопрос i так, как ответил бы человек, и нажать главную кнопку. */
export async function answer(page: Page, i: number, text?: string) {
  const q = QUESTIONS[i];
  await expect(page.locator('#qh')).toHaveText(q.text);
  switch (q.kind) {
    case 'text':
    case 'phrase':
      await page.locator('#answer').fill(text ?? `Ответ ${i + 1}`);
      break;
    case 'choice':
      await page.locator('.opts button').nth(i % 4).click();
      if (text) await page.locator('#note').fill(text);
      break;
    case 'color':
      await page.locator('.cols button').nth(4).click();
      if (text) await page.locator('#note').fill(text);
      break;
    case 'multi':
      for (const n of [0, 3, 5]) await page.locator('.tags button').nth(n).click();
      break;
    case 'scale':
      await page.locator('#range').fill('70');
      break;
  }
  const next = page.locator('#next');
  await expect(next).toHaveText(/Зажечь звезду|Обновить ответ/);
  await next.click();
}

/** После седьмой звезды: сцена созвездия, затем дальше. */
export async function afterGroup(page: Page, g: number) {
  const fig = GROUPS[g].figure;
  await expect(page.locator('#stage h2')).toHaveText('Это ' + fig.charAt(0).toLowerCase() + fig.slice(1));
  await page.locator('#stage button').first().click();
}
