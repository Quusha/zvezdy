import { test, expect, type Browser, type Page } from '@playwright/test';
import { MockServer } from './mock';
import { noHorizontalScroll, open, watchErrors } from './helpers';

const WORLDS = [['joker', 'bridge'], ['owl', 'flake'], ['lamp', 'firebird'], ['moon', 'plane'], ['pike', 'bubble'], ['swan', 'comet']];

interface Spy { acs: { state: string }[]; buzz: unknown[]; asked: number }
interface Opts { q?: number; found?: string[]; sound?: boolean; reduced?: boolean; noGl?: boolean; ios?: 'granted' | 'denied'; width?: number; view?: 'q' | 'map' | 'start' }

/** Страница на нужном вопросе; звук, вибрация и датчик наклона под наблюдением. */
async function start(browser: Browser, o: Opts = {}) {
  const width = o.width ?? 390;
  const ctx = await browser.newContext({ userAgent: o.ios && 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', viewport: { width, height: width < 700 ? 844 : 800 }, hasTouch: width < 700, isMobile: width < 700, reducedMotion: o.reduced ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const errors = watchErrors(page);
  const server = new MockServer();
  await server.attach(page);
  await page.addInitScript((o: Opts) => {
    const w = window as unknown as { __spy: Spy; AudioContext: typeof AudioContext; DeviceOrientationEvent: unknown };
    const spy: Spy = (w.__spy = { acs: [], buzz: [], asked: 0 });
    const Real = w.AudioContext;
    w.AudioContext = class extends Real {
      constructor() {
        super();
        spy.acs.push(this);
      }
    };
    Navigator.prototype.vibrate = (p) => (spy.buzz.push(p), true);
    if (o.ios) (w.DeviceOrientationEvent as { requestPermission: () => Promise<string> }).requestPermission = async () => (spy.asked++, o.ios!);
    if (o.noGl) {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
        return kind.startsWith('webgl') ? null : (get as (...a: unknown[]) => unknown).call(this, kind, ...rest);
      } as typeof get;
    }
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('z42:seen', '1');
    if (o.view !== 'start') localStorage.setItem('z42:place', JSON.stringify({ v: o.view ?? 'q', i: o.q ?? 0, max: o.q ?? 0, done: [] }));
    if (o.found) localStorage.setItem('z42:secrets', JSON.stringify(o.found));
    if (o.sound) localStorage.setItem('z42:sound', 'true');
  }, o);
  await open(page);
  return { ctx, page, server, errors };
}
const spy = <T>(page: Page, f: (s: Spy) => T) => page.evaluate(`(${f})(window.__spy)`) as Promise<T>;
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('z42:secrets') ?? '[]') as string[]);
const secret = (page: Page, id: string) => page.locator(`[data-secret=${id}]`);

for (const [width, noGl] of [[360], [390], [1280], [390, true], [1280, true]] as [number, boolean?][]) {
  test(`секреты всех миров открываются касанием, ширина ${width}${noGl ? ', без WebGL' : ''}`, async ({ browser }) => {
    const seen: string[] = [];
    await Promise.all([0, 1].map(async (half) => {
      for (let g = half; g < 6; g += 2) {
        const { ctx, page, server, errors } = await start(browser, { q: g * 7 + 2, width, noGl });
        for (const id of WORLDS[g]) {
          const b = secret(page, id);
          await expect(b).toBeVisible();
          const r = (await b.boundingBox())!;
          expect(Math.min(r.width, r.height), `${id}: размер кнопки`).toBeGreaterThanOrEqual(44);
          // мост нажимают на самом пейзаже, остальное на своём месте
          if (width < 700) await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
          else await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
          await expect(page.locator('.toast'), id).toHaveText('Ты нашла секрет');
          await expect.poll(() => stored(page)).toContain(id);
          seen.push(id);
        }
        await noHorizontalScroll(page);
        expect(errors).toEqual([]);
        expect(JSON.stringify(server.requests)).not.toMatch(/secret|joker|bridge|firebird/);
        await ctx.close();
      }
    }));
    expect(seen.sort()).toEqual(WORLDS.flat().sort());
  });
}

test('найденное переживает перезагрузку и горит на карте', async ({ browser }) => {
  const { page, errors } = await start(browser, { q: 9, found: ['owl', 'неизвестный'] });
  await secret(page, 'flake').click();
  await expect.poll(() => stored(page)).toEqual(['owl', 'flake']);
  await page.reload();
  // второй раз тот же секрет находкой не объявляется
  await secret(page, 'owl').click();
  await page.waitForTimeout(300);
  await expect(page.locator('.toast')).toHaveText('');
  await page.locator('#mapBtn').click();
  await expect(page.locator('#heavens .sec.on')).toHaveCount(2);
  // на карте секретов в небе нет: они не мешают вращать её и не ловят Tab
  await expect(page.locator('.secret')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('подсказка мигает только на третьем вопросе и только пока ничего не найдено', async ({ browser }) => {
  /** размах яркости звезды за полный период мигания */
  const swing = async (o: Opts) => {
    const { ctx, page } = await start(browser, o);
    await expect(secret(page, 'joker')).toBeVisible();
    await page.waitForTimeout(1500);
    const sums = await page.evaluate(async () => {
      const cv = document.querySelector<HTMLCanvasElement>('[data-secret=joker] canvas')!;
      const c = cv.getContext('2d')!, out: number[] = [], t0 = performance.now();
      while (performance.now() - t0 < 4300) {
        await new Promise((r) => setTimeout(r, 90));
        const d = c.getImageData(0, 0, cv.width, cv.height).data;
        let s = 0;
        for (let i = 3; i < d.length; i += 4) s += d[i];
        out.push(s);
      }
      return out;
    });
    await ctx.close();
    return Math.max(...sums) / Math.min(...sums);
  };
  const [third, second, after] = await Promise.all([swing({ q: 2 }), swing({ q: 1 }), swing({ q: 2, found: ['bridge'] })]);
  expect(third).toBeGreaterThan(2);
  expect(second).toBeLessThan(third * 0.8);
  expect(after).toBeLessThan(third * 0.8);
});

test('секрет открывается с клавиатуры, при уменьшенном движении и без WebGL', async ({ browser }) => {
  for (const o of [{ q: 23 }, { q: 23, reduced: true }, { q: 2, noGl: true }] as Opts[]) {
    const { ctx, page, errors } = await start(browser, o);
    const id = o.noGl ? 'bridge' : 'moon';
    if (o.noGl) await expect(page.locator('html')).toHaveAttribute('data-tier', '0');
    await expect(secret(page, id)).toBeVisible();
    await secret(page, id).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.toast')).toHaveText('Ты нашла секрет');
    await expect.poll(() => stored(page)).toEqual([id]);
    if (o.reduced) expect(await spy(page, (s) => s.buzz.length)).toBe(0);
    expect(errors).toEqual([]);
    await ctx.close();
  }
});

test('без звука звуковой движок не создаётся', async ({ browser }) => {
  const { page } = await start(browser, { q: 9 });
  await secret(page, 'owl').click();
  await page.locator('#answer').fill('Ответ');
  await page.locator('#next').click();
  await expect(page.locator('#where')).toHaveText('Откуда ты: 4 из 7');
  await page.waitForTimeout(1200);
  expect(await spy(page, (s) => s.acs.length)).toBe(0);
});

test('звук включается только её действием и молчит на скрытой вкладке', async ({ browser }) => {
  // в прошлый раз звук был включён: до первого касания тишина
  const { page, errors } = await start(browser, { q: 16, sound: true });
  await page.waitForTimeout(800);
  expect(await spy(page, (s) => s.acs.length)).toBe(0);
  await page.touchscreen.tap(200, 200);
  await expect.poll(() => spy(page, (s) => s.acs.map((a) => a.state).join())).toBe('running');

  const hide = (h: boolean) => page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    document.dispatchEvent(new Event('visibilitychange'));
  }, h);
  await hide(true);
  await expect.poll(() => spy(page, (s) => s.acs[0].state)).toBe('suspended');
  await hide(false);
  await expect.poll(() => spy(page, (s) => s.acs[0].state)).toBe('running');

  const bell = page.locator('#soundBtn');
  await expect(bell).toHaveAttribute('aria-pressed', 'true');
  await bell.click();
  await expect(bell).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => spy(page, (s) => s.acs[0].state)).toBe('suspended');
  // выключенный звук не просыпается, когда вкладку открыли снова
  await hide(true);
  await hide(false);
  await page.waitForTimeout(300);
  expect(await spy(page, (s) => s.acs.map((a) => a.state).join())).toBe('suspended');
  expect(errors).toEqual([]);
});

test('виброотклик короткий: выбор, звезда, секрет', async ({ browser }) => {
  const { page } = await start(browser, { q: 3 });
  await page.locator('.cols button').nth(4).click();
  await expect.poll(() => spy(page, (s) => s.buzz.length)).toBe(1);
  await secret(page, 'joker').click();
  await expect.poll(() => spy(page, (s) => s.buzz.length)).toBe(2);
  await page.locator('#next').click();
  await expect.poll(() => spy(page, (s) => s.buzz.length)).toBe(3);
  for (const ms of await spy(page, (s) => s.buzz as number[])) {
    expect(ms).toBeGreaterThanOrEqual(10);
    expect(ms).toBeLessThanOrEqual(15);
  }
});

const lean = (page: Page, beta: number, gamma: number) =>
  page.evaluate(([beta, gamma]) => dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta, gamma })), [beta, gamma]);
/** Где сейчас мост: он едет вместе со своим слоем. */
const bridgeX = async (page: Page) => (await secret(page, 'bridge').boundingBox())!.x;

test('наклон телефона двигает слои', async ({ browser }) => {
  const { page } = await start(browser, { q: 1 });
  await expect(secret(page, 'bridge')).toBeVisible();
  // телефон лежит в руке под углом: это покой, небо не сдвигается
  await lean(page, 50, 5);
  await page.waitForTimeout(900);
  const rest = await bridgeX(page);
  await lean(page, 50, 25);
  await expect.poll(async () => (await bridgeX(page)) - rest).toBeGreaterThan(3);
  await lean(page, 50, -15);
  await expect.poll(async () => (await bridgeX(page)) - rest).toBeLessThan(-3);
  await expect(page.getByRole('switch', { name: 'Двигать небо наклоном' })).toHaveCount(0);
});

test('на iPhone наклон спрашивают только по кнопке', async ({ browser }) => {
  for (const ios of ['granted', 'denied'] as const) {
    const { ctx, page, errors } = await start(browser, { view: 'start', ios });
    const sw = page.getByRole('switch', { name: 'Двигать небо наклоном' });
    await expect(sw).toHaveAttribute('aria-checked', 'false');
    await page.touchscreen.tap(20, 200);
    expect(await spy(page, (s) => s.asked)).toBe(0);
    await sw.click();
    expect(await spy(page, (s) => s.asked)).toBe(1);
    await expect(sw).toHaveAttribute('aria-checked', String(ios === 'granted'));
    if (ios === 'denied') await expect(page.locator('.tilt-msg')).toContainText('не разрешил');
    // переключатель наклона не связан со звуком
    await expect(page.getByRole('switch', { name: 'Со звуком' })).toHaveAttribute('aria-checked', 'false');
    expect(errors).toEqual([]);
    await ctx.close();
  }
});
