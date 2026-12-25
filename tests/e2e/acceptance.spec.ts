import { test, expect, type Browser, type Page } from '@playwright/test';
import { KEY, MockServer } from './mock';
import { GROUPS, QUESTIONS, afterGroup, answer, open, watchErrors } from './helpers';

/** Страница с заранее заданным хранилищем. */
async function begin(browser: Browser, store: Record<string, unknown>, o: { reduced?: boolean; width?: number } = {}) {
  const ctx = await browser.newContext({ viewport: { width: o.width ?? 390, height: 844 }, hasTouch: (o.width ?? 390) < 700, reducedMotion: o.reduced ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const errors = watchErrors(page);
  const server = new MockServer();
  await server.attach(page);
  await page.addInitScript((store) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [k, v] of Object.entries(store)) localStorage.setItem('z42:' + k, JSON.stringify(v));
  }, store);
  return { ctx, page, server, errors };
}
const at = (i: number, v = 'q') => ({ seen: 1, place: { v, i, max: i, done: GROUPS.map((_, g) => g).filter((g) => g * 7 + 6 < i) } });

test('анкета, начатая до обновления, продолжается с того же места', async ({ browser }) => {
  // снимок хранилища, сделанный сборкой до редизайна: ответ q05 ещё не отправлен, в q06 черновик
  const t = (s: number) => `2026-01-10T20:30:4${s}.000Z`;
  const done = (s: number, x: object) => ({ ...x, createdAt: t(s), updatedAt: t(s), synced: t(s) });
  const { ctx, page, server, errors } = await begin(browser, {
    answers: {
      q01: done(0, { v: QUESTIONS[0].options![1] }), q02: done(1, { v: 80 }), q03: done(2, { t: 'дождь' }), q04: done(3, { v: 'Бирюзовый' }),
      q05: { v: QUESTIONS[4].options![0], createdAt: t(6), updatedAt: t(6) },
    },
    place: { v: 'q', i: 5, max: 5, done: [] },
    queue: { q05: { id: 'q05', section: 'Разминка', question: QUESTIONS[4].text, type: 'choice', value: QUESTIONS[4].options![0], text: '', createdAt: t(6), updatedAt: t(6) } },
    drafts: { q06: { t: 'черновик из старой версии' } },
    sound: false,
  });
  server.rows.set('q01', { id: 'q01', section: 'Разминка', question: QUESTIONS[0].text, type: 'choice', value: QUESTIONS[0].options![1], text: '', createdAt: t(0), updatedAt: t(0) });
  server.rows.set('q02', { id: 'q02', section: 'Разминка', question: QUESTIONS[1].text, type: 'scale', value: '80', text: '', createdAt: t(1), updatedAt: t(1) });
  server.rows.set('q03', { id: 'q03', section: 'Разминка', question: QUESTIONS[2].text, type: 'phrase', value: '', text: 'дождь', createdAt: t(2), updatedAt: t(2) });
  server.rows.set('q04', { id: 'q04', section: 'Разминка', question: QUESTIONS[3].text, type: 'color', value: 'Бирюзовый', text: '', createdAt: t(3), updatedAt: t(3) });
  await open(page);
  await expect(page.locator('.seed')).toHaveCount(0);
  await expect(page.locator('#qh')).toHaveText(QUESTIONS[5].text);
  await expect(page.locator('#answer')).toHaveValue('черновик из старой версии');
  await expect.poll(() => server.rows.get('q05')?.value).toBe(QUESTIONS[4].options![0]);
  await expect(page.locator('#heavens .st.lit')).toHaveCount(5);
  await page.locator('#next').click();
  await expect(page.locator('#qh')).toHaveText(QUESTIONS[6].text);
  await expect.poll(() => server.rows.get('q06')?.text).toBe('черновик из старой версии');
  expect(server.rows.size).toBe(6);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('каждая активность пропускается: сцена касанием, игра кнопкой «Дальше»', async ({ browser }) => {
  const run = async (g: number) => {
    const { ctx, page, server, errors } = await begin(browser, at(g * 7 + 6));
    await open(page);
    await answer(page, g * 7 + 6);
    await expect(page.locator('#stage h2')).toHaveText(/^Это /);
    // сцена созвездия идёт несколько секунд: одно касание неба заканчивает её сразу
    await page.waitForTimeout(500);
    const t0 = Date.now();
    await page.touchscreen.tap(20, 200);
    await expect(page.locator('.act')).toBeVisible({ timeout: 1000 });
    const forward = page.locator('#stage button').first();
    await expect.poll(() => forward.evaluate((e) => { let o = 1; for (let n: Element | null = e; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o; })).toBeGreaterThan(0.95);
    expect(Date.now() - t0, `мир ${g + 1}: сцена пропущена`).toBeLessThan(1500);
    // к игре не прикасаемся вовсе
    await forward.click();
    if (g < 5) await expect(page.locator('#qh')).toHaveText(QUESTIONS[g * 7 + 7].text);
    else await expect(page.locator('#saveSky')).toBeVisible();
    await expect(page.locator('html')).not.toHaveClass(/charge-on/);
    await expect.poll(() => server.rows.size).toBe(1);
    expect(errors).toEqual([]);
    await ctx.close();
  };
  await Promise.all([0, 1].map(async (h) => { for (let g = h; g < 6; g += 2) await run(g); }));
});

test('запросы идут только к самому сайту и к серверу ответов, ключ нигде не виден', async ({ browser }) => {
  const { ctx, page, errors } = await begin(browser, { ...at(5), sound: true });
  const urls: string[] = [], logs: string[] = [];
  page.on('request', (r) => urls.push(r.url()));
  page.on('websocket', (s) => urls.push(s.url()));
  page.on('console', (m) => logs.push(m.text()));
  await open(page);
  await answer(page, 5);
  await answer(page, 6);
  await afterGroup(page, 0);
  // по всем мирам через карту и до финала
  for (const g of [2, 3, 4, 5]) {
    await page.locator('#mapBtn').click();
    await page.locator('.picklist button').nth(g).click();
    await expect(page.locator('#qh')).toHaveText(QUESTIONS[g * 7].text);
    await page.waitForTimeout(600);
  }
  await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('z42:place')!);
    localStorage.setItem('z42:place', JSON.stringify({ ...p, v: 'end' }));
  });
  await page.reload();
  await page.locator('#saveSky').click();
  await expect(page.locator('.save-msg')).toHaveText('Картинка сохранена.');
  const alien = urls.filter((u) => !/^(http:\/\/localhost:4173\/|https:\/\/api\.test\/exec$|blob:http:\/\/localhost:4173\/|data:)/.test(u));
  expect(alien).toEqual([]);
  expect(urls.length).toBeGreaterThan(10);
  expect(urls.map((u) => u.split('#')[0]).join()).not.toContain(KEY);
  expect(logs.join()).not.toContain(KEY);
  expect(await page.evaluate(() => document.documentElement.outerHTML)).not.toContain(KEY);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('покинутые миры освобождают видеопамять, на скрытой вкладке кадры остановлены', async ({ browser }) => {
  const { ctx, page, errors } = await begin(browser, at(0));
  await page.addInitScript(() => {
    const live = ((window as any).__live = { Buffer: 0, Texture: 0, Program: 0, Framebuffer: 0, VertexArray: 0 }) as Record<string, number>;
    const P = WebGL2RenderingContext.prototype as any;
    for (const k of Object.keys(live)) {
      const c = P['create' + k], d = P['delete' + k];
      P['create' + k] = function (...a: unknown[]) { live[k]++; return c.apply(this, a); };
      P['delete' + k] = function (x: unknown) { if (x) live[k]--; return d.call(this, x); };
    }
    const draw = CanvasRenderingContext2D.prototype.clearRect;
    (window as any).__draws = 0;
    CanvasRenderingContext2D.prototype.clearRect = function (...a) { (window as any).__draws++; return draw.apply(this, a); };
  });
  await open(page);
  await expect(page.locator('#world')).toHaveClass(/\bon\b/);
  const live = () => page.evaluate(() => ({ ...(window as any).__live }) as Record<string, number>);
  const visit = async (g: number) => {
    await page.locator('#mapBtn').click();
    await page.locator('.picklist button').nth(g).click();
    await expect(page.locator('#qh')).toHaveText(QUESTIONS[g * 7].text);
    await page.waitForTimeout(3300);
  };
  const round = async () => {
    for (const g of [1, 2, 3, 4, 5, 0]) await visit(g);
    return live();
  };
  const first = await round();
  const second = await round();
  for (const k of Object.keys(first)) expect(second[k], `${k}: после первого круга ${first[k]}, после второго ${second[k]}`).toBeLessThanOrEqual(first[k]);
  expect(first.Buffer).toBeGreaterThan(0);

  // скрытая вкладка: ни одного кадра
  const draws = () => page.evaluate(() => (window as any).__draws as number);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(200);
  const before = await draws();
  await page.waitForTimeout(700);
  expect(await draws()).toBe(before);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(draws).toBeGreaterThan(before + 5);
  expect(errors).toEqual([]);
  await ctx.close();
});

/** Дойти Tab до нужного элемента; фокус обязан быть видимым на каждом шаге. */
async function tabTo(page: Page, sel: string) {
  for (let n = 0; n < 40; n++) {
    await page.keyboard.press('Tab');
    const s = await page.evaluate((sel) => {
      const e = document.activeElement as HTMLElement;
      if (e === document.body) return { hit: false, seen: true, name: 'body' };
      const c = getComputedStyle(e);
      return { hit: e.matches(sel), seen: (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) || c.boxShadow !== 'none', name: e.outerHTML.slice(0, 90) };
    }, sel);
    expect(s.seen, `фокус виден: ${s.name}`).toBe(true);
    if (s.hit) return;
  }
  throw new Error('с клавиатуры не дойти до ' + sel);
}

test('раздел проходится одной клавиатурой, фокус всегда виден', async ({ browser }) => {
  const { ctx, page, server, errors } = await begin(browser, { seen: 1 }, { width: 1280 });
  await open(page);
  await expect(page.locator('#go')).toBeVisible();
  await tabTo(page, '#go');
  await page.keyboard.press('Enter');
  for (let i = 0; i < 7; i++) {
    const q = QUESTIONS[i];
    await expect(page.locator('#qh')).toHaveText(q.text);
    if (q.kind === 'choice' || q.kind === 'color') {
      await tabTo(page, '.opts button, .cols button');
      await page.keyboard.press('Space');
    } else if (q.kind === 'scale') {
      await tabTo(page, '#range');
      await page.keyboard.press('ArrowRight');
    } else {
      await tabTo(page, '#answer');
      await page.keyboard.type('Ответ');
    }
    await tabTo(page, '#next');
    await expect(page.locator('#next')).toHaveText('Зажечь звезду');
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#stage h2')).toHaveText('Это молния');
  await page.keyboard.press('Escape');
  await tabTo(page, '#stage button');
  await page.keyboard.press('Enter');
  await expect(page.locator('#qh')).toHaveText(QUESTIONS[7].text);
  await expect.poll(() => server.rows.size).toBe(7);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('казахские буквы набраны тем же шрифтом, миниатюра созвездия видна при уменьшенном движении', async ({ browser }) => {
  const { ctx, page, errors } = await begin(browser, at(30), { reduced: true });
  await open(page);
  await page.locator('#note').fill('әғқңөұүһі ӘҒҚҢӨҰҮҺІ');
  // каким шрифтом нарисована каждая буква, отвечает сам Chrome
  const kz = [...'әғқңөұүһіӘҒҚҢӨҰҮҺІ'];
  await page.evaluate((kz) => {
    const font = getComputedStyle(document.getElementById('note')!).fontFamily;
    for (const ch of kz) document.body.append(Object.assign(document.createElement('span'), { className: 'kz', textContent: ch, style: `font-family:${font}` }));
  }, kz);
  await page.evaluate(() => document.fonts.ready);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
  const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '.kz' });
  expect(nodeIds).toHaveLength(kz.length);
  for (const [k, nodeId] of nodeIds.entries()) {
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
    expect(fonts.map((f) => `${f.familyName} ${f.isCustomFont}`), kz[k]).toEqual(['Golos Text true']);
  }
  // раньше фигура сжималась в точку: размер шапки мерился посреди перехода
  const box = await page.locator('#heavens .con[data-group="4"] .hit').boundingBox();
  expect(box!.width).toBeGreaterThan(40);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('клавиатура телефона: сценка сжимается, поле и кнопка видны, потом всё возвращается', async ({ browser }) => {
  // Safari кладёт клавиатуру поверх страницы, Chrome на Android уменьшает само окно
  const run = async (safari: boolean) => {
    const { ctx, page, errors } = await begin(browser, at(5));
    await page.addInitScript(() => {
      let h: number | null = null;
      const real = Object.getOwnPropertyDescriptor(VisualViewport.prototype, 'height')!;
      Object.defineProperty(VisualViewport.prototype, 'height', { get() { return h ?? real.get!.call(this); } });
      (window as any).__kb = (v: number | null) => { h = v; visualViewport!.dispatchEvent(new Event('resize')); };
    });
    await open(page);
    await expect(page.locator('#answer')).toBeVisible();
    await page.waitForTimeout(1500);
    const keyboard = (h: number | null) => (safari ? page.evaluate((h) => (window as any).__kb(h), h) : page.setViewportSize({ width: 390, height: h ?? 844 }));
    const slot = async () => Math.round((await page.locator('.slot').boundingBox())!.height);
    const sky = () => page.locator('#world').evaluate((e) => e.clientHeight);
    const before = await slot(), skyBefore = await sky();
    await page.locator('#answer').focus();
    await keyboard(508);
    await expect.poll(slot).toBe(72);
    for (const id of ['#answer', '#next']) {
      const b = (await page.locator(id).boundingBox())!;
      expect(b.y, id).toBeGreaterThanOrEqual(0);
      expect(b.y + b.height, id).toBeLessThanOrEqual(508);
    }
    expect(await sky(), 'небо не перестраивается').toBe(skyBefore);
    // поле потеряло фокус, а клавиатура ещё не уехала: кнопка остаётся под пальцем
    const y = (await page.locator('#next').boundingBox())!.y;
    await page.locator('#answer').blur();
    await page.waitForTimeout(150);
    expect((await page.locator('#next').boundingBox())!.y).toBe(y);
    await keyboard(null);
    await expect.poll(slot).toBe(before);
    expect(errors).toEqual([]);
    await ctx.close();
  };
  await Promise.all([run(true), run(false)]);
});

test('влёт в мир с карты заканчивается вторым касанием', async ({ browser }) => {
  const { ctx, page, errors } = await begin(browser, { ...at(17), place: { v: 'map', i: 17, max: 17, done: [0, 1] } });
  await open(page);
  await expect(page.locator('#heavens')).toHaveClass(/\borbit\b/);
  await page.waitForTimeout(1500);
  const front = await page.evaluate(() => {
    const c = [...document.querySelectorAll('#heavens .con')].pop()!;
    const r = c.querySelector('.hit')!.getBoundingClientRect();
    return { g: Number(c.getAttribute('data-group')), x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.touchscreen.tap(front.x, front.y);
  await page.waitForTimeout(150);
  await expect(page.locator('#stage h2')).toHaveText('Твоё небо');
  await page.touchscreen.tap(20, 300);
  // сам влёт длится 1.1 с, касание открывает вопрос сразу
  await expect(page.locator('#qh')).toHaveText(QUESTIONS[front.g * 7].text, { timeout: 500 });
  await page.waitForTimeout(1300);
  await expect(page.locator('#qh')).toHaveText(QUESTIONS[front.g * 7].text);
  expect(errors).toEqual([]);
  await ctx.close();
});
