// Общий цикл кадров, «уменьшенное движение», качество и наклон неба.

const mq = matchMedia('(prefers-reduced-motion: reduce)');
export const motion = { reduced: mq.matches };
mq.addEventListener?.('change', () => (motion.reduced = mq.matches));

/**
 * level: качество запасной canvas-сцены, 1 = полное, при просадке 0.5, затем 0.3.
 * tier: уровень трёхмерного неба. 3 всё и свечение, 2 телефон без свечения,
 * 1 после просадки ниже 45 кадров, 0 запасная canvas-сцена.
 */
export const quality = {
  level: 1,
  changed: [] as (() => void)[],
  tier: matchMedia('(pointer: coarse)').matches || innerWidth < 700 ? 2 : 3,
  tierChanged: [] as (() => void)[],
  /** до этого времени (performance.now) замер не понижает tier: идёт компиляция шейдеров */
  grace: 0,
  fps: 60,
};
document.documentElement.dataset.tier = String(quality.tier);

export function setTier(t: number): void {
  if (t === quality.tier) return;
  quality.tier = t;
  document.documentElement.dataset.tier = String(t);
  quality.tierChanged.forEach((f) => f());
}

let slowTier = 0;

type Frame = (t: number, dt: number) => void;
const frames = new Set<Frame>();
let raf = 0;
let last = 0;
let winStart = 0;
let winFrames = 0;
let slowWindows = 0;

export function onFrame(fn: Frame): () => void {
  frames.add(fn);
  return () => frames.delete(fn);
}

function tick(now: number) {
  raf = requestAnimationFrame(tick);
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
  last = now;
  const t = now / 1000;
  frames.forEach((fn) => fn(t, dt));
  // замер частоты окнами по 1,5 секунды
  if (!winStart) winStart = now;
  winFrames++;
  if (now - winStart > 1500) {
    const fps = (winFrames * 1000) / (now - winStart);
    winStart = now;
    winFrames = 0;
    quality.fps = fps;
    if (fps < 45) slowWindows++;
    else slowWindows = 0;
    if (quality.tier > 1 && now > quality.grace) {
      const limit = quality.tier === 3 ? 52 : 43;
      slowTier = fps < limit ? slowTier + 1 : 0;
      if (slowTier >= 2) {
        slowTier = 0;
        setTier(quality.tier - 1);
      }
    }
    if (slowWindows >= 2 && quality.level > 0.3) {
      quality.level = quality.level > 0.6 ? 0.5 : 0.3;
      slowWindows = 0;
      quality.changed.forEach((f) => f());
    }
  }
}

export function startLoop(): void {
  if (raf) return;
  last = 0;
  winStart = 0;
  winFrames = 0;
  raf = requestAnimationFrame(tick);
}

export function stopLoop(): void {
  cancelAnimationFrame(raf);
  raf = 0;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopLoop();
  else startLoop();
});

/** Наклон неба вслед за пальцем или курсором: значения -1..1, сглаженные. */
export const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
/** Последнее положение и скорость пальца или курсора в пикселях экрана. */
export const pointer = { x: -999, y: -999, vx: 0, vy: 0, t: 0 };
function point(x: number, y: number) {
  tilt.tx = (x / innerWidth) * 2 - 1;
  tilt.ty = (y / innerHeight) * 2 - 1;
  const now = performance.now();
  const dt = Math.max(16, now - pointer.t) / 1000;
  if (pointer.x > -999) {
    pointer.vx = pointer.vx * 0.5 + ((x - pointer.x) / dt) * 0.5;
    pointer.vy = pointer.vy * 0.5 + ((y - pointer.y) / dt) * 0.5;
  }
  pointer.x = x;
  pointer.y = y;
  pointer.t = now;
}
addEventListener('pointermove', (e) => point(e.clientX, e.clientY), { passive: true });
addEventListener('touchmove', (e) => e.touches[0] && point(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
onFrame((_, dt) => {
  if (motion.reduced) {
    tilt.x = tilt.y = 0;
    return;
  }
  pointer.vx *= Math.exp(-dt * 4);
  pointer.vy *= Math.exp(-dt * 4);
  const k = 1 - Math.exp(-dt * 2.2);
  tilt.x += (tilt.tx - tilt.x) * k;
  tilt.y += (tilt.ty - tilt.y) * k;
});

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
