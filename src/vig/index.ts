// Сценка вопроса: маленький живой мир над панелью.
// Три состояния: покой, отклик на ввод, сворачивание в звезду.
// Сами сценки лежат по созвездиям в отдельных кусках и грузятся заранее.

import gsap from 'gsap';
import { motion, onFrame, quality } from '../motion';
import type { Draft } from '../store';
import type { Scene, SceneFactory, V } from './kit';

type Pack = Record<string, SceneFactory>;
const LOADERS: (() => Promise<{ default: Pack }>)[] = [() => import('./warmup'), () => import('./home'), () => import('./people'), () => import('./self'), () => import('./moments'), () => import('./further')];
const packs: (Pack | null)[] = [];
const loading: (Promise<Pack | null> | null)[] = [];

/** Есть ли сценка у вопроса (по номеру созвездия, без загрузки). */
export function hasVig(group: number): boolean {
  return !!LOADERS[group];
}

export function preload(group: number): Promise<Pack | null> {
  if (!LOADERS[group]) return Promise.resolve(null);
  if (packs[group]) return Promise.resolve(packs[group]);
  loading[group] ??= LOADERS[group]()
    .then((m) => (packs[group] = m.default))
    .catch(() => null);
  return loading[group]!;
}

let cv: HTMLCanvasElement;
let c: CanvasRenderingContext2D;
let W = 0, H = 0, DPR = 1;
let scene: Scene | null = null;
let draft: Draft = {};
let t0 = 0;
let energy = 0;
let token = 0;
/** пока сценка сворачивается, следующая ждёт */
let busy: Promise<void> = Promise.resolve();
/** Завершить текущий уход досрочно: иначе снятая анимация оставит его висеть навсегда. */
let settle: (() => void) | null = null;
let visible = false;
let acc = '255,228,92';

export function initVig(slot: HTMLElement): void {
  cv = document.createElement('canvas');
  cv.className = 'vig';
  cv.setAttribute('aria-hidden', 'true');
  slot.append(cv);
  c = cv.getContext('2d')!;
  new ResizeObserver(resize).observe(cv);
  onFrame(frame);
}

function resize(): void {
  W = cv.clientWidth;
  H = cv.clientHeight;
  DPR = Math.min(devicePixelRatio || 1, quality.tier >= 2 ? 2 : 1.5);
  cv.width = Math.max(1, Math.round(W * DPR));
  cv.height = Math.max(1, Math.round(H * DPR));
}

export function setAccent(rgb: string): void {
  acc = rgb;
}

/** Открыть сценку вопроса. Если прежняя ещё сворачивается, дождаться её. */
export async function showVig(group: number, id: string, d: Draft): Promise<void> {
  const my = ++token;
  const pack = await preload(group);
  await busy;
  if (my !== token) return;
  const make = pack?.[id];
  if (!make) {
    hideVig();
    return;
  }
  scene = make();
  draft = d;
  t0 = performance.now();
  energy = 0;
  visible = true;
  cv.style.visibility = 'visible';
  gsap.killTweensOf(cv);
  if (motion.reduced) {
    gsap.fromTo(cv, { opacity: 0, scale: 1, rotate: 0, y: 0 }, { opacity: 1, duration: 0.3 });
    return;
  }
  // раскрывается из точки света
  gsap.fromTo(cv, { opacity: 0, scale: 0.12, rotate: -70, y: 0 }, { opacity: 1, scale: 1, rotate: 0, duration: 0.6, ease: 'power3.out' });
}

export function hideVig(): void {
  token++;
  settle?.();
  scene = null;
  visible = false;
  gsap.killTweensOf(cv);
  gsap.set(cv, { opacity: 0 });
  cv.style.visibility = 'hidden';
}

/** Ввод: сценка вздрагивает в ответ. */
export function poke(k = 1): void {
  energy = Math.min(1.4, energy + k);
}

/** Центр сценки на экране: отсюда летит искра. */
export function vigCenter(): { x: number; y: number } | null {
  if (!visible) return null;
  const r = cv.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** Звезда зажжена: сценка закручивается в точку света за 350 мс. */
export function swirl(): Promise<void> {
  if (!visible) return Promise.resolve();
  token++;
  const own = !motion.reduced && scene?.leave ? Math.min(0.6, scene.leave()) : 0;
  const done = new Promise<void>((done_) => {
    const res = () => {
      settle = null;
      done_();
    };
    settle?.();
    settle = res;
    gsap.killTweensOf(cv);
    if (own) {
      // сценка уходит сама (открытка улетает самолётиком), потом гаснет
      gsap.to(cv, {
        opacity: 0, duration: 0.15, delay: own, ease: 'power1.in',
        onComplete: () => {
          scene = null;
          visible = false;
          res();
        },
      });
      return;
    }
    gsap.to(cv, {
      ...(motion.reduced ? { opacity: 0, duration: 0.3 } : { rotate: 200, scale: 0.02, opacity: 0.2, duration: 0.35, ease: 'expo.in' }),
      onComplete: () => {
        scene = null;
        visible = false;
        gsap.set(cv, { opacity: 0 });
        res();
      },
    });
  });
  busy = done;
  return done;
}

/** Пропуск: сценка мягко гаснет и опускается, без укора. */
export function sink(): Promise<void> {
  if (!visible) return Promise.resolve();
  token++;
  const done = new Promise<void>((done_) => {
    const res = () => {
      settle = null;
      done_();
    };
    settle?.();
    settle = res;
    gsap.killTweensOf(cv);
    gsap.to(cv, {
      opacity: 0, y: motion.reduced ? 0 : 26, duration: motion.reduced ? 0.3 : 0.4, ease: 'power2.in',
      onComplete: () => {
        scene = null;
        visible = false;
        gsap.set(cv, { y: 0 });
        res();
      },
    });
  });
  busy = done;
  return done;
}

const v = {} as V;

function frame(_t: number, dt: number): void {
  if (!scene || !W) return;
  energy *= Math.exp(-dt * 2.2);
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.clearRect(0, 0, W, H);
  const pad = 24;
  v.c = c;
  v.w = W;
  v.h = H;
  v.cx = W / 2;
  v.cy = H / 2;
  v.R = Math.max(40, Math.min(W - pad * 2, H - pad * 2) * 0.46);
  v.t = motion.reduced ? 2.4 : (performance.now() - t0) / 1000;
  v.dt = motion.reduced ? 0 : Math.min(dt, 0.05);
  v.d = draft;
  v.e = Math.min(1, energy);
  v.still = motion.reduced;
  v.low = quality.tier <= 1;
  v.acc = acc;
  try {
    scene.draw(v);
  } catch (err) {
    // сломанная сценка не должна мешать ответу
    console.warn(err);
    scene = null;
  }
}
