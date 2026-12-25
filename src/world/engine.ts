// Трёхмерное небо: рендерер three, ортокамера в CSS-пикселях, отражение в воде,
// свечение на старшем уровне качества. Загружается отдельным куском после первого экрана.

import {
  ColorManagement, HalfFloatType, LinearSRGBColorSpace, OrthographicCamera, Scene, Vector2, Vector3, Vector4,
  WebGLRenderTarget, WebGLRenderer,
} from 'three';
import { motion, onFrame, quality, tilt } from '../motion';
import { sky as skyState } from '../scene';
import { labToRgb, paletteAt, skyMod, worldAt, type Lab } from './palette';
import { createSky } from './sky';
import { createStorm } from './worlds/storm';
import { createWinter } from './worlds/winter';
import { createFeast } from './worlds/feast';
import { createRoofs } from './worlds/roofs';
import { createDeep } from './worlds/deep';
import { createVoyage } from './worlds/voyage';
import type { Anchor, World } from './types';

type Maker = (common: Record<string, { value: unknown }>) => World;
const MAKERS: Maker[] = [createStorm, createWinter, createFeast, createRoofs, createDeep, createVoyage];
/** Миры, которых ещё нет, показывают набережную. */
const makerFor = (i: number) => (MAKERS[i] ? i : 0);
/** Перелёт между мирами, секунды. */
const FLIGHT = 2.5;
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

ColorManagement.enabled = false;

export interface Engine {
  tap(x: number, y: number): 'bridge' | 'yurt' | 'sky' | null;
  anchor(name: 'moon' | 'bridge'): Anchor | null;
  setFocus(r: { x: number; y: number; w: number; h: number } | null): void;
  setCalm(k: number): void;
  charge(x: number, y: number, k: number): void;
  flash(x: number, y: number, k: number, twice: boolean): void;
  dispose(): void;
}

type Bloom = { composer: { render(): void; setSize(w: number, h: number): void; setPixelRatio(r: number): void; dispose(): void }; pass: { strength: number } };

export async function createEngine(canvas: HTMLCanvasElement, onLost: () => void): Promise<Engine> {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!renderer.capabilities.isWebGL2) throw new Error('webgl2');
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setClearColor(0x0b1e4b, 1);

  const scene = new Scene();
  const cam = new OrthographicCamera(0, 1, 0, -1, -10, 10);
  cam.position.z = 5;

  const v3 = () => new Vector3();
  const common = {
    uTime: { value: 0 },
    uCalm: { value: 0 },
    uIntro: { value: 1 },
    uFlash: { value: 0 },
    uDpr: { value: 1 },
    uRes: { value: new Vector2(1, 1) },
    uTop: { value: v3() },
    uMid: { value: v3() },
    uTrans: { value: v3() },
    uHor: { value: v3() },
    uAccent: { value: v3() },
  };

  const sky = createSky(common);
  scene.add(sky.mesh);
  let W = 0, H = 0, dpr = 1;
  let focusR: { x: number; y: number; w: number; h: number } | null = null;

  // живые миры: текущий и, во время перелёта, прежний
  interface Live { w: World; idx: number; away: number }
  function spawn(idx: number): Live {
    const w = MAKERS[idx](common);
    scene.add(w.group);
    w.setTier(quality.tier);
    if (W) w.resize(W, H);
    w.setCalm(calm);
    w.setFocus?.(focusR);
    return { w, idx, away: 1 };
  }
  function drop(l: Live): void {
    l.w.group.removeFromParent();
    l.w.dispose();
  }
  let calm = 0;
  let cur = spawn(makerFor(skyState.home ? 0 : worldAt(skyState.goal)));
  cur.away = 0;
  let prev: Live | null = null;
  let flight = 1;
  let blend = 0;
  const lives = () => (prev ? [prev, cur] : [cur]);
  let rt: WebGLRenderTarget | null = null;
  let bloom: Bloom | null = null;
  let bloomLoading = false;
  let wt = 12.3;
  let alive = true;

  async function setupBloom(): Promise<void> {
    if (bloom || bloomLoading) return;
    bloomLoading = true;
    try {
      const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
        import('three/examples/jsm/postprocessing/EffectComposer.js'),
        import('three/examples/jsm/postprocessing/RenderPass.js'),
        import('three/examples/jsm/postprocessing/UnrealBloomPass.js'),
        import('three/examples/jsm/postprocessing/OutputPass.js'),
      ]);
      if (!alive || quality.tier < 3) return;
      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, cam));
      const pass = new UnrealBloomPass(new Vector2(W, H), 0.45, 0.4, 0.88);
      composer.addPass(pass);
      composer.addPass(new OutputPass());
      composer.setPixelRatio(dpr);
      composer.setSize(W, H);
      bloom = { composer, pass };
    } catch {
      // без свечения тоже красиво
    } finally {
      bloomLoading = false;
    }
  }

  function applyTier(): void {
    const t = quality.tier;
    const cap = t >= 3 ? 2 : t === 2 ? 1.5 : 1;
    dpr = Math.min(devicePixelRatio || 1, cap);
    lives().forEach((l) => l.w.setTier(t));
    if (t >= 3) setupBloom();
    else if (bloom) {
      bloom.composer.dispose();
      bloom = null;
    }
    resize(true);
  }

  function resize(force = false): void {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (!force && w === W && h === H) return;
    const rebuild = w !== W || h !== H;
    W = w;
    H = h;
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    cam.left = 0;
    cam.right = W;
    cam.top = 0;
    cam.bottom = -H;
    cam.updateProjectionMatrix();
    common.uDpr.value = dpr;
    common.uRes.value.set(W, H);
    if (rebuild) {
      sky.resize(W, H);
      lives().forEach((l) => l.w.resize(W, H));
    }
    // отражение в воде: копия неба и берега в уменьшенном виде
    if (quality.tier >= 2 && lives().some((l) => l.w.wantsRefl)) {
      const s = quality.tier >= 3 ? 0.5 : 0.35;
      if (!rt) rt = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
      rt.setSize(Math.max(1, Math.round(W * dpr * s)), Math.max(1, Math.round(H * dpr * s)));
      lives().forEach((l) => l.w.setRefl?.(rt!.texture));
    } else {
      rt?.dispose();
      rt = null;
      lives().forEach((l) => l.w.setRefl?.(null));
    }
    if (bloom) {
      bloom.composer.setPixelRatio(dpr);
      bloom.composer.setSize(W, H);
    }
  }

  const setLab = (u: { value: Vector3 }, c: Lab) => u.value.set(c[0], c[1], c[2]);

  // во время перелёта параметры неба перетекают, а не прыгают
  const SKY_KEYS = ['uHorizon', 'uCloud', 'uRain', 'uSunA', 'uStars'] as const;
  const sm: Record<string, number> = {};
  const smSun = new Vector2();
  let smInit = false;
  function smoothSky(dt: number): void {
    const a = smInit && blend > 0 ? 1 - Math.exp(-dt * 2.2) : 1;
    for (const k of SKY_KEYS) {
      const u = sky.u[k];
      sm[k] = smInit ? sm[k] + (u.value - sm[k]) * a : u.value;
      u.value = sm[k];
    }
    smSun.lerp(sky.u.uSun.value, smInit ? a : 1);
    sky.u.uSun.value.copy(smSun);
    smInit = true;
  }

  function frame(_t: number, dt: number): void {
    if (!alive) return;
    if (!motion.reduced) wt += dt * (1 - 0.75 * calm);
    resize();
    const pal = paletteAt(skyState.t);
    setLab(common.uTop, pal.top);
    setLab(common.uMid, pal.mid);
    setLab(common.uTrans, pal.trans);
    setLab(common.uHor, pal.hor);
    setLab(common.uAccent, pal.accent);
    const tc = labToRgb(skyMod.tint);
    sky.u.uTint.value.set(tc[0], tc[1], tc[2]);
    sky.u.uTintA.value = skyMod.tintK;
    common.uTime.value = wt;
    common.uCalm.value = calm;
    common.uIntro.value = skyState.intro;
    // сменился мир: прежний уходит вниз, новый поднимается, небо перетекает
    const want = makerFor(skyState.home ? 0 : worldAt(skyState.goal));
    if (want !== cur.idx) {
      if (prev) drop(prev);
      prev = cur;
      cur = spawn(want);
      flight = 0;
      resize(true);
    }
    if (prev) {
      flight = motion.reduced ? 1 : Math.min(1, flight + dt / FLIGHT);
      // взгляд поднимается в небо и опускается на новое место одним движением
      prev.away = smoothstep(0, 0.5, flight);
      cur.away = 1 - smoothstep(0.22, 1, flight);
      blend = 1.2;
      if (flight >= 1) {
        drop(prev);
        prev = null;
        cur.away = 0;
        resize(true);
      }
    } else blend = Math.max(0, blend - dt);
    for (const l of lives()) {
      l.w.frame({ t: wt, dt, pal, skyT: skyState.t, calm, tiltX: tilt.x, tiltY: tilt.y, rise: skyState.hills, away: l.away, sky });
    }
    smoothSky(dt);

    if (rt) {
      const hide = lives().flatMap((l) => l.w.noReflect);
      hide.forEach((o) => (o.visible = false));
      renderer.setRenderTarget(rt);
      renderer.render(scene, cam);
      renderer.setRenderTarget(null);
      hide.forEach((o) => (o.visible = true));
    }
    if (bloom && quality.tier >= 3) {
      bloom.pass.strength = 0.45 * (1 - 0.5 * calm);
      bloom.composer.render();
    } else renderer.render(scene, cam);
  }

  const lost = (e: Event) => {
    e.preventDefault();
    onLost();
  };
  canvas.addEventListener('webglcontextlost', lost);
  quality.tierChanged.push(applyTier);
  applyTier();
  // компиляция шейдеров: первые кадры медленные, замер их не учитывает
  quality.grace = performance.now() + 3500;
  renderer.compile(scene, cam);
  const off = onFrame(frame);

  return {
    tap: (x, y) => cur.w.tap(x, y),
    anchor: (n) => cur.w.anchor?.(n) ?? null,
    setFocus(r) {
      sky.u.uFocus.value = r ? new Vector4(r.x, r.y, r.w, r.h) : new Vector4();
      focusR = r;
      lives().forEach((l) => l.w.setFocus?.(r));
    },
    charge: (x, y, k) => cur.w.charge?.(x, y, k),
    flash: (x, y, k, twice) => cur.w.flash?.(x, y, k, twice),
    setCalm(k) {
      calm = k;
      lives().forEach((l) => l.w.setCalm(k));
    },
    dispose() {
      alive = false;
      off();
      canvas.removeEventListener('webglcontextlost', lost);
      const i = quality.tierChanged.indexOf(applyTier);
      if (i >= 0) quality.tierChanged.splice(i, 1);
      lives().forEach(drop);
      sky.dispose();
      rt?.dispose();
      bloom?.composer.dispose();
      renderer.dispose();
    },
  };
}
