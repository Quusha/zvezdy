// Вход в трёхмерное небо из основного кода. Здесь нет three: он грузится отдельно,
// а пока грузится или если не смог, работает canvas-сцена из scene.ts (уровень 0).

import gsap from 'gsap';
import { flashes, motion, onFrame, quality, setTier } from '../motion';
import { pauseScene, sceneAnchor, sceneHit, setSceneFocus, sky } from '../scene';
import { css, mixLab, paletteAt } from './palette';
import type { Engine } from './engine';
import type { Anchor } from './types';

let eng: Engine | null = null;
let canvasEl: HTMLCanvasElement | null = null;
let focusRect: { x: number; y: number; w: number; h: number } | null = null;

function hasWebGL2(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/** Уровень 0: вернуть canvas-сцену, ничего не перезагружая и не трогая черновик. */
function fallback(): void {
  eng?.dispose();
  eng = null;
  canvasEl?.classList.remove('on');
  pauseScene(false);
  setTier(0);
}

export async function startWorld(canvas: HTMLCanvasElement): Promise<void> {
  canvasEl = canvas;
  if (quality.tier === 0 || !hasWebGL2()) {
    setTier(0);
    return;
  }
  try {
    const { createEngine } = await import('./engine');
    eng = await createEngine(canvas, fallback);
  } catch {
    fallback();
    return;
  }
  eng.setFocus(focusRect);
  eng.setCalm(calm.k);
  // первый кадр уже нарисован: плавно поверх canvas-сцены, потом её остановить
  requestAnimationFrame(() => {
    canvas.classList.add('on');
    setTimeout(() => eng && pauseScene(true), 700);
  });
}

export function worldTap(x: number, y: number): 'yurt' | 'bridge' | 'sky' {
  if (eng) return eng.tap(x, y) ?? 'sky';
  return sceneHit(x, y);
}

/** Где сейчас луна или мост; null, если их не видно. */
export function worldAnchor(name: 'moon' | 'bridge'): Anchor | null {
  return eng ? eng.anchor(name) : sceneAnchor(name);
}

/** Облако под пальцем наливается светом. Без трёхмерного неба ничего не делает. */
export function worldCharge(x: number, y: number, k: number): void {
  eng?.charge(x, y, k);
}

/** Вспышка молнии вокруг точки; на уровне 0 мягкая вспышка canvas-сцены. */
export function worldFlash(x: number, y: number, k: number): void {
  const n = flashes(2);
  if (!n) return;
  if (eng) {
    eng.flash(x, y, k, n > 1);
    return;
  }
  // выше 0.6 canvas-сцена считает это молнией созвездия, здесь не нужно
  const f = Math.min(0.5, k * 0.5);
  gsap.killTweensOf(sky, 'flash');
  const tl = gsap.timeline().to(sky, { flash: f, duration: 0.05 });
  if (n > 1) tl.to(sky, { flash: f * 0.3, duration: 0.08 }).to(sky, { flash: f * 0.9, duration: 0.05 });
  tl.to(sky, { flash: 0, duration: 0.5 });
}

export const engineOn = () => !!eng;

export function setFocusRect(r: { x: number; y: number; w: number; h: number } | null): void {
  focusRect = r;
  eng?.setFocus(r);
  setSceneFocus(r);
}

// ---------- режим письма: фон успокаивается, пока поле в фокусе ----------

export const calm = { k: 0 };
let calmTimer = 0;
const isField = (e: EventTarget | null) => {
  const el = e as HTMLElement | null;
  return !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'text'));
};
function calmTo(k: number, duration: number): void {
  gsap.to(calm, { k, duration, ease: 'sine.inOut', overwrite: true, onUpdate: () => eng?.setCalm(calm.k) });
}
document.addEventListener('focusin', (e) => {
  if (!isField(e.target)) return;
  clearTimeout(calmTimer);
  calmTo(1, 0.6);
});
document.addEventListener('focusout', (e) => {
  if (!isField(e.target)) return;
  clearTimeout(calmTimer);
  calmTimer = window.setTimeout(() => {
    if (!isField(document.activeElement)) calmTo(0, 1.2);
  }, 1500);
});

// ---------- цвет текущего мира для интерфейса ----------

let lastT = -1;
onFrame(() => {
  if (Math.abs(sky.t - lastT) < 0.01) return;
  lastT = sky.t;
  const p = paletteAt(sky.t);
  const root = document.documentElement.style;
  root.setProperty('--accent', css(p.accent));
  root.setProperty('--accent-soft', css(mixLab(p.accent, p.trans, 0.5), 0.55));
  root.setProperty('--world-hor', css(p.hor));
});

// ---------- счётчик кадров по ?fps=1 ----------

if (new URLSearchParams(location.search).has('fps')) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:50;font:12px/1.3 monospace;color:#fff;background:rgba(0,0,0,.55);padding:4px 7px;border-radius:6px;pointer-events:none';
  document.body.append(box);
  let n = 0, acc = 0;
  onFrame((_, dt) => {
    n++;
    acc += dt;
    if (acc < 0.5) return;
    box.textContent = `${Math.round(n / acc)} к/с · уровень ${quality.tier}${motion.reduced ? ' · без движения' : ''} · тишина ${calm.k.toFixed(2)}`;
    n = 0;
    acc = 0;
  });
}
