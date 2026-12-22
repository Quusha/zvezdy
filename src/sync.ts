// Связь с Google Apps Script: очередь подтверждённых ответов, повторы, загрузка.
// Тело уходит как text/plain с JSON внутри: так браузер не делает предварительный
// CORS-запрос, который Apps Script не умеет обрабатывать. Режим no-cors не используется.

import { BY_ID, QUESTIONS, type FlatQuestion } from './questions';
import { answers, saveAnswers, storage, type Answer, type Value } from './store';

const API: string = (import.meta.env.VITE_API_URL ?? '').trim();
const QKEY = 'z42:queue';
const KEYKEY = 'z42:key';
const RETRY = [2, 5, 15, 60];
const TIMEOUT = 20000;

export interface Wire {
  id: string;
  section: string;
  question: string;
  type: string;
  value: string;
  text: string;
  createdAt: string;
  updatedAt: string;
  deleted?: boolean;
}

export type Status = 'none' | 'saving' | 'saved' | 'offline' | 'error';

type Listener = (s: Status) => void;
const listeners: Listener[] = [];
let status: Status = 'none';
const queue: Record<string, Wire> = storage.get(QKEY, {});
let inFlight = false;
let again = false;
let attempt = 0;
let timer = 0;
let authFailed: (() => void) | null = null;
let key: string | null = null;

class NetError extends Error {}

export function configured(): boolean {
  return /^https:\/\//.test(API);
}

export function readKey(): string | null {
  const fromHash = decodeURIComponent(location.hash.replace(/^#/, '')).trim();
  const ok = (k: string | null) => !!k && /^[A-Za-z0-9_-]{32,128}$/.test(k);
  if (ok(fromHash)) {
    storage.set(KEYKEY, fromHash);
    key = fromHash;
  } else {
    const saved = storage.get<string | null>(KEYKEY, null);
    key = ok(saved) ? saved : null;
  }
  return key;
}

export function forgetKey(): void {
  storage.del(KEYKEY);
  key = null;
}

export function onStatus(fn: Listener): void {
  listeners.push(fn);
  fn(status);
}

export function onAuthFail(fn: () => void): void {
  authFailed = fn;
}

function setStatus(s: Status): void {
  if (s === status) return;
  status = s;
  listeners.forEach((fn) => fn(s));
}

export function pending(): number {
  return Object.keys(queue).length;
}

async function call(body: object, keepalive = false): Promise<any> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT);
  let res: Response;
  try {
    res = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      redirect: 'follow',
      cache: 'no-store',
      credentials: 'omit',
      keepalive,
      signal: ctrl.signal,
    });
  } catch {
    throw new NetError('network');
  } finally {
    clearTimeout(t);
  }
  if (!res.ok) throw new Error('http ' + res.status);
  try {
    return await res.json();
  } catch {
    throw new Error('bad json');
  }
}

// ---------- кодирование для таблицы ----------

function encode(q: FlatQuestion, a: Answer | null, updatedAt: string): Wire {
  let value = '';
  const v = a?.v;
  if (Array.isArray(v)) value = v.join(', ');
  else if (v != null) value = String(v);
  return {
    id: q.id,
    section: q.section,
    question: q.text,
    type: q.kind,
    value,
    text: a?.t ?? '',
    createdAt: a?.createdAt ?? updatedAt,
    updatedAt,
    ...(a ? {} : { deleted: true }),
  };
}

function decode(w: Wire): Answer | null {
  const q = BY_ID.get(w.id);
  if (!q) return null;
  let v: Value = undefined;
  const raw = (w.value ?? '').toString();
  if (q.kind === 'multi') v = raw ? raw.split(', ').filter(Boolean) : [];
  else if (q.kind === 'scale') v = raw === '' ? undefined : Number(raw);
  else if (q.kind === 'choice' || q.kind === 'color') v = raw || undefined;
  const a: Answer = { createdAt: w.createdAt, updatedAt: w.updatedAt, synced: w.updatedAt };
  if (v !== undefined && !(Array.isArray(v) && !v.length) && !Number.isNaN(v)) a.v = v;
  const t = (w.text ?? '').toString();
  if (t) a.t = t;
  return a;
}

// ---------- очередь ----------

/** Поставить подтверждённую версию в очередь. answer = null означает удаление. */
export function enqueue(q: FlatQuestion, answer: Answer | null, updatedAt: string): void {
  queue[q.id] = encode(q, answer, updatedAt);
  storage.set(QKEY, queue);
  attempt = 0;
  clearTimeout(timer);
  setStatus('saving');
  queueMicrotask(flush);
}

export async function flush(): Promise<void> {
  if (!configured() || !key) return;
  if (inFlight) {
    again = true;
    return;
  }
  const items = Object.values(queue).slice(0, 42);
  if (!items.length) return;
  clearTimeout(timer);
  inFlight = true;
  setStatus('saving');
  try {
    const res = await call({ action: 'save', key, answers: items });
    if (res && res.ok === true) {
      for (const it of items) {
        if (queue[it.id]?.updatedAt === it.updatedAt) delete queue[it.id];
        const a = answers[it.id];
        if (a && a.updatedAt === it.updatedAt) a.synced = it.updatedAt;
      }
      storage.set(QKEY, queue);
      saveAnswers();
      attempt = 0;
      setStatus(pending() ? 'saving' : 'saved');
      if (pending()) again = true;
    } else if (res && res.error === 'auth') {
      authFailed?.();
      return;
    } else {
      fail('error');
    }
  } catch (e) {
    fail(e instanceof NetError || !navigator.onLine ? 'offline' : 'error');
  } finally {
    inFlight = false;
    if (again) {
      again = false;
      if (status === 'saving') queueMicrotask(flush);
    }
  }
}

function fail(s: Status): void {
  setStatus(s);
  const delay = RETRY[Math.min(attempt, RETRY.length - 1)];
  attempt++;
  clearTimeout(timer);
  timer = window.setTimeout(flush, delay * 1000);
}

/** Последняя попытка при закрытии вкладки: запрос с keepalive доживает после выгрузки. */
function farewell(): void {
  if (!configured() || !key || !pending() || inFlight) return;
  const body = { action: 'save', key, answers: Object.values(queue).slice(0, 42) };
  const size = JSON.stringify(body).length * 2;
  if (size > 60000) return;
  call(body, true).catch(() => {});
}

// ---------- загрузка с сервера ----------

export type LoadResult = 'ok' | 'auth' | 'offline' | 'off';

export async function load(): Promise<LoadResult> {
  if (!configured()) return 'off';
  if (!key) return 'auth';
  // Всё, что подтверждено позже этой отметки, снимок с сервера знать не может.
  const asked = new Date().toISOString();
  try {
    const res = await call({ action: 'load', key });
    if (res && res.ok === true && Array.isArray(res.answers)) {
      merge(res.answers as Wire[], asked);
      if (!pending() && Object.values(answers).some((a) => a.synced)) setStatus('saved');
      return 'ok';
    }
    if (res && res.error === 'auth') return 'auth';
    return 'offline';
  } catch {
    return 'offline';
  }
}

/** Слияние: по каждому id побеждает более новая версия. Неотправленное не теряется. */
export function merge(list: Wire[], asked = ''): void {
  const seen = new Set<string>();
  for (const w of list) {
    if (!BY_ID.has(w.id)) continue;
    seen.add(w.id);
    const local = answers[w.id];
    const queued = queue[w.id];
    if (queued) {
      if (w.updatedAt >= queued.updatedAt) delete queue[w.id];
      else continue;
    } else if (local && local.updatedAt > w.updatedAt) {
      continue;
    }
    if (local && local.updatedAt === w.updatedAt) {
      local.synced = w.updatedAt;
      continue;
    }
    const a = decode(w);
    if (a) answers[w.id] = a;
  }
  for (const q of QUESTIONS) {
    const a = answers[q.id];
    if (!a || seen.has(q.id) || queue[q.id]) continue;
    if (asked && a.updatedAt >= asked) continue; // сохранено, пока снимок был в пути
    if (a.synced) delete answers[q.id]; // стёрто на другом устройстве
    else queue[q.id] = encode(q, a, a.updatedAt); // по какой-то причине не отправлено
  }
  storage.set(QKEY, queue);
  saveAnswers();
}

export function startSync(): void {
  addEventListener('online', () => {
    attempt = 0;
    flush();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') flush();
    else farewell();
  });
  addEventListener('pagehide', farewell);
  if (pending()) {
    setStatus(navigator.onLine ? 'saving' : 'offline');
    flush();
  }
}
