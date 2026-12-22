// Скриншоты ключевых экранов: node scripts/shots.mjs [ширина...]
import { chromium } from '@playwright/test';
const KEY = 'test_key_0123456789abcdefghijklmnopqrstuvwxyz';
const widths = process.argv.slice(2).map(Number).filter(Boolean);
const rows = new Map();
const browser = await chromium.launch({ channel: 'chrome' });
for (const w of widths.length ? widths : [390, 1280]) {
  const h = w < 700 ? 844 : 800;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 700 ? 2 : 1, hasTouch: w < 700 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('https://api.test/exec', async (r) => {
    const b = JSON.parse(r.request().postData());
    const reply = (o) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (b.action === 'load') return reply({ ok: true, answers: [] });
    return reply({ ok: true, saved: b.answers.map((a) => a.id), skipped: [] });
  });
  const shot = (n) => page.screenshot({ path: `shots/${w}-${n}.png` });
  await page.goto('http://localhost:4173/#' + KEY);
  await page.waitForTimeout(700); await shot('0-intro');
  // вход: одна звезда, касание запускает рождение неба
  if (await page.locator('.seed').count()) { await page.click('.seed'); await page.waitForTimeout(1200); await shot('0-intro-2'); }
  await page.waitForTimeout(4500); await shot('1-start');
  await page.click('#go'); await page.waitForTimeout(1500); await shot('2-q1');
  await page.click('.opts button >> nth=1'); await page.waitForTimeout(150); await shot('3-q1-chosen');
  await page.click('#next'); await page.waitForTimeout(380); await shot('4-flight');
  await page.waitForTimeout(1200); await shot('5-q2');
  await page.locator('#range').fill('80'); await page.click('#next'); await page.waitForTimeout(1300);
  await page.fill('#answer', 'тёплый дождь, қазақ тілі әріптері'); await page.waitForTimeout(200); await shot('6-q3');
  await page.click('#next'); await page.waitForTimeout(1300);
  await page.click('.cols button >> nth=4'); await page.waitForTimeout(350); await shot('7-color');
  await page.click('#next'); await page.waitForTimeout(1300);
  await page.click('.opts button >> nth=0'); await page.click('#next'); await page.waitForTimeout(1300);
  await page.fill('#answer', 'умею находить четырёхлистный клевер'); await page.click('#next'); await page.waitForTimeout(1300);
  await page.fill('#answer', 'что-то тёплое'); await page.click('#next'); await page.waitForTimeout(1600); await shot('8-complete');
  await page.waitForTimeout(2500); await shot('9-group');
  await page.click('text=Дальше: Откуда ты'); await page.waitForTimeout(1600); await shot('9b-house');
  await page.fill('#answer', 'пахнет хлебом'); await page.click('#next'); await page.waitForTimeout(1300);
  await page.click('.tags button >> nth=0'); await page.click('.tags button >> nth=2'); await shot('10-multi');
  await page.click('#mapBtn'); await page.waitForTimeout(1600); await shot('11-map');
  // финал: проматываем вперёд через карту
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('z42:place')); p.v = 'g'; p.i = 41; p.max = 41; p.done = [0,1,2,3,4]; localStorage.setItem('z42:place', JSON.stringify(p)); });
  await page.reload(); await page.waitForTimeout(1500);
  await page.click('text=Посмотреть всё небо'); await page.waitForTimeout(2000); await shot('12-finale-mid');
  await page.waitForTimeout(4500); await shot('13-finale');
  console.log(w, 'errors:', errors.length ? errors : 'none');
  await ctx.close();
}
await browser.close();
