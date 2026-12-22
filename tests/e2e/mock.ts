import type { Page, Route } from '@playwright/test';

export const KEY = 'test_key_0123456789abcdefghijklmnopqrstuvwxyz';
export const API = 'https://api.test/exec';

export interface Row { id: string; section: string; question: string; type: string; value: string; text: string; createdAt: string; updatedAt: string }

/** Имитация Apps Script с той же логикой: ключ, замена по id, updatedAt, удаление. */
export class MockServer {
  rows = new Map<string, Row>();
  tombs = new Map<string, string>();
  offline = false;
  /** задержка ответа на load, как у настоящего Apps Script */
  loadDelay = 0;
  requests: any[] = [];

  async attach(page: Page) {
    await page.route(API, (route) => this.handle(route));
  }

  private async handle(route: Route) {
    if (this.offline) return route.abort('internetdisconnected');
    const req = route.request();
    const ct = req.headers()['content-type'] ?? '';
    let body: any;
    try { body = JSON.parse(req.postData() ?? ''); } catch { body = null; }
    this.requests.push({ method: req.method(), contentType: ct, body });
    const reply = (o: unknown) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (req.method() !== 'POST' || !body) return reply({ ok: false, error: 'bad_request' });
    if (body.key !== KEY) return reply({ ok: false, error: 'auth' });
    if (body.action === 'load') {
      const snapshot = [...this.rows.values()].map((r) => ({ ...r }));
      if (this.loadDelay) await new Promise((r) => setTimeout(r, this.loadDelay));
      return reply({ ok: true, answers: snapshot });
    }
    if (body.action === 'save') {
      const saved: string[] = [], skipped: string[] = [];
      for (const it of body.answers) {
        const row = this.rows.get(it.id);
        const tomb = this.tombs.get(it.id);
        if ((row && it.updatedAt <= row.updatedAt) || (tomb && it.updatedAt <= tomb)) { skipped.push(it.id); continue; }
        if (it.deleted) { this.rows.delete(it.id); this.tombs.set(it.id, it.updatedAt); }
        else { this.rows.set(it.id, { ...it, createdAt: row?.createdAt ?? it.createdAt }); this.tombs.delete(it.id); }
        saved.push(it.id);
      }
      return reply({ ok: true, saved, skipped });
    }
    return reply({ ok: false, error: 'bad_request' });
  }
}
