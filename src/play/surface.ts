// Общая основа активностей: холст на весь экран под панелью и касания по небу.
// Касания по панели, шапке и кнопкам не перехватываются, «Дальше» видна всегда.

import { onFrame } from '../motion';

export interface Hand {
  down(x: number, y: number): void;
  move(x: number, y: number): void;
  up(): void;
  /** кадр; вернуть false, когда рисовать больше нечего и можно убрать холст */
  frame(c: CanvasRenderingContext2D, w: number, h: number, dt: number, on: boolean): boolean;
  resize?(w: number, h: number): void;
}

const inUi = (t: EventTarget | null) => !!(t as Element | null)?.closest?.('#stage, header, button, a, input, textarea, .skip-tip');

export function surface(hand: Hand) {
  let cv: HTMLCanvasElement | null = null;
  let c: CanvasRenderingContext2D;
  let W = 0, H = 0, DPR = 1;
  let on = false;
  let held = -1;
  let upAt = 0;
  let off: (() => void) | null = null;

  const resize = () => {
    if (!cv) return;
    W = innerWidth;
    H = innerHeight;
    DPR = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    hand.resize?.(W, H);
  };
  const down = (e: PointerEvent) => {
    if (!on || held >= 0 || inUi(e.target) || e.button > 0) return;
    held = e.pointerId;
    hand.down(e.clientX, e.clientY);
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId === held) hand.move(e.clientX, e.clientY);
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== held) return;
    held = -1;
    upAt = performance.now();
    hand.up();
  };
  const frame = (_t: number, dt: number) => {
    if (!cv) return;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.clearRect(0, 0, W, H);
    const alive = hand.frame(c, W, H, Math.min(dt, 0.05), on);
    if (!on && !alive) teardown();
  };
  const teardown = () => {
    off?.();
    off = null;
    cv?.remove();
    cv = null;
    removeEventListener('resize', resize);
  };

  return {
    get holding() {
      // щелчок после отпускания тоже принадлежит игре
      return on && (held >= 0 || performance.now() - upAt < 400);
    },
    get active() {
      return on;
    },
    start(): void {
      if (on) return;
      on = true;
      document.documentElement.classList.add('charge-on');
      if (!cv) {
        cv = document.createElement('canvas');
        cv.className = 'play';
        cv.setAttribute('aria-hidden', 'true');
        document.body.append(cv);
        c = cv.getContext('2d')!;
        resize();
        addEventListener('resize', resize);
        off = onFrame(frame);
      }
      addEventListener('pointerdown', down);
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
      addEventListener('pointercancel', up);
    },
    stop(): void {
      if (!on) return;
      on = false;
      if (held >= 0) hand.up();
      held = -1;
      document.documentElement.classList.remove('charge-on');
      removeEventListener('pointerdown', down);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
    },
  };
}

/** Полоса для игры над панелью вопроса (на телефоне) или слева от неё (на широком экране). */
export function lane(w: number, h: number, r: number): { x0: number; x1: number; y: number; side: boolean } {
  const st = document.getElementById('stage')?.getBoundingClientRect();
  const side = !!st && st.left > w * 0.4;
  if (st && side) return { x0: w * 0.06, x1: Math.max(w * 0.06 + r * 12, st.left - 40), y: h * 0.78, side };
  return { x0: w * 0.06, x1: w * 0.94, y: st ? Math.max(h * 0.3, st.top - r * 1.6) : h * 0.45, side };
}
