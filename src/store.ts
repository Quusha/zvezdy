// Локальное состояние: подтверждённые ответы, черновики, место в игре.
// Все обращения к localStorage обёрнуты: в приватном режиме Safari оно может бросать.

import { QUESTIONS, type FlatQuestion } from './questions';

export type Value = string | number | string[] | null | undefined;

export interface Draft {
  v?: Value;
  t?: string;
}

export interface Answer extends Draft {
  createdAt: string;
  updatedAt: string;
  /** updatedAt версии, которую подтвердил сервер */
  synced?: string;
}

export type View = 'start' | 'q' | 'g' | 'map' | 'end';

export interface Place {
  v: View;
  /** текущий вопрос 0..41 */
  i: number;
  /** самый дальний вопрос, до которого дошла участница */
  max: number;
  /** созвездия, сцена сборки которых уже показана */
  done: number[];
}

export const storage = {
  get<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : (JSON.parse(raw) as T);
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* хранилище недоступно или переполнено: игра продолжается в памяти */
    }
  },
  del(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ничего */
    }
  },
};

const K = { place: 'z42:place', answers: 'z42:answers', drafts: 'z42:drafts' };

export const answers: Record<string, Answer> = storage.get(K.answers, {});
export const drafts: Record<string, Draft> = storage.get(K.drafts, {});
export const place: Place = sanitizePlace(storage.get<Place | null>(K.place, null));

function sanitizePlace(p: Place | null): Place {
  const views: View[] = ['start', 'q', 'g', 'map', 'end'];
  if (!p || !views.includes(p.v) || !(p.i >= 0 && p.i < QUESTIONS.length)) return { v: 'start', i: 0, max: -1, done: [] };
  const max = Number.isInteger(p.max) ? Math.min(41, Math.max(-1, p.max)) : p.i;
  const done = Array.isArray(p.done) ? p.done.filter((g) => Number.isInteger(g) && g >= 0 && g < 6) : [];
  return { v: p.v, i: Math.floor(p.i), max, done };
}

export const hadPlace = storage.get<Place | null>(K.place, null) != null;

export function savePlace(): void {
  storage.set(K.place, place);
}
export function saveAnswers(): void {
  storage.set(K.answers, answers);
}
export function saveDrafts(): void {
  storage.set(K.drafts, drafts);
}

export function filled(d: Draft | undefined): boolean {
  if (!d) return false;
  if (typeof d.t === 'string' && d.t.trim()) return true;
  if (Array.isArray(d.v)) return d.v.length > 0;
  return d.v != null && d.v !== '';
}

export function isLit(q: FlatQuestion | number): boolean {
  const id = typeof q === 'number' ? QUESTIONS[q].id : q.id;
  return filled(answers[id]);
}

export function litCount(): number {
  return QUESTIONS.filter((q) => isLit(q)).length;
}

export function litInGroup(g: number): number {
  return QUESTIONS.filter((q) => q.group === g && isLit(q)).length;
}

/** То, что показывать в поле: черновик, если он есть, иначе подтверждённый ответ. */
export function current(id: string): Draft {
  const d = drafts[id];
  if (d) return d;
  const a = answers[id];
  return a ? { v: Array.isArray(a.v) ? [...a.v] : a.v, t: a.t } : {};
}

export function sameContent(a: Draft | undefined, b: Draft | undefined): boolean {
  const norm = (d: Draft | undefined) =>
    JSON.stringify({ v: Array.isArray(d?.v) ? d!.v : d?.v ?? null, t: (d?.t ?? '').trim() });
  return norm(a) === norm(b);
}

/** Чистая копия ответа без пустых полей. */
export function clean(d: Draft): Draft {
  const out: Draft = {};
  if (Array.isArray(d.v) ? d.v.length : d.v != null && d.v !== '') out.v = Array.isArray(d.v) ? [...d.v] : d.v;
  const t = (d.t ?? '').trim();
  if (t) out.t = t;
  return out;
}

/** Время в ISO UTC, строго возрастающее в пределах вкладки. */
let lastStamp = 0;
export function stamp(): string {
  const now = Math.max(Date.now(), lastStamp + 1);
  lastStamp = now;
  return new Date(now).toISOString();
}
