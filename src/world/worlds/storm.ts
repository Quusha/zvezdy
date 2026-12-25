// Мир 1. Гроза на закате: набережная Иртыша, подвесной мост, город на том берегу.
// Быстрые облака, ветер, искры на тросах, далёкие молнии. Тайна: касание моста пускает огни.

import gsap from 'gsap';
import { DoubleSide, Group, Mesh, ShaderMaterial, Texture, Vector3, type Object3D } from 'three';
import { Builder, lightMaterial, lights, shade, type LightSpec } from '../geo';
import { FILL_FRAG, PAVE_FRAG, VERT, WATER_FRAG } from '../glsl';
import { createParticles } from '../particles';
import { createBolt } from '../bolt';
import { mixLab, labToRgb, skyMod, type Lab } from '../palette';
import type { FrameCtx, World } from '../types';
import { bridgeLights, sky as skyState } from '../../scene';
import { clamp, flashes, motion, rand } from '../../motion';

const TREE_VERT = /* glsl */ `
attribute float aH;
attribute float aPh;
uniform float uTime, uWind;
varying vec2 vPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float h = aH * aH;
  float gust = 0.6 + 0.4 * sin(uTime * 0.31 + aPh);
  wp.x += (sin(uTime * 1.9 + aPh) * 0.45 + sin(uTime * 3.7 + aPh * 2.0) * 0.18 + 0.9) * h * uWind * gust;
  vPos = vec2(wp.x, -wp.y);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

type U<T> = { value: T };

function fill(): ShaderMaterial & { uniforms: { uA: U<Vector3>; uB: U<Vector3>; uY0: U<number>; uY1: U<number> } } {
  return new ShaderMaterial({
    uniforms: { uA: { value: new Vector3() }, uB: { value: new Vector3() }, uY0: { value: 0 }, uY1: { value: 1 }, uRim: { value: 0 }, uRimCol: { value: new Vector3() } },
    vertexShader: VERT,
    fragmentShader: FILL_FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false, side: DoubleSide,
  }) as any;
}

export function createStorm(common: Record<string, { value: unknown }>): World {
  const group = new Group();
  const far = new Group();
  const bridge = new Group();
  const front = new Group();
  group.add(far, bridge, front);

  const farMat = fill(), cityMat = fill(), bridgeMat = fill(), wallMat = fill(), capMat = fill(), ironMat = fill();
  const lightMat = lightMaterial({ ...common, uRun: { value: -1 } });
  const lampMat = lightMaterial({ ...common, uRun: { value: -1 } });
  lampMat.uniforms.uGlow.value = 9;
  const treeMat = new ShaderMaterial({
    uniforms: { ...common, uA: { value: new Vector3() }, uB: { value: new Vector3() }, uY0: { value: 0 }, uY1: { value: 1 }, uWind: { value: 7 }, uRim: { value: 0 }, uRimCol: { value: new Vector3() } },
    vertexShader: TREE_VERT,
    fragmentShader: FILL_FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false, side: DoubleSide,
  });
  const paveMat = new ShaderMaterial({
    uniforms: {
      uA: { value: new Vector3() }, uB: { value: new Vector3() }, uLampCol: { value: new Vector3(1, 0.78, 0.5) },
      uY0: { value: 0 }, uY1: { value: 1 }, uN: { value: 0 }, uOff: { value: new Vector3() }, uLamps: { value: new Array(12).fill(0) },
    },
    vertexShader: VERT,
    fragmentShader: PAVE_FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false, side: DoubleSide,
  });
  const waterU = { uHorizon: { value: 0 }, uBank: { value: 1 }, uReflOn: { value: 0 }, uRefl: { value: null as Texture | null } };
  const waterMat = new ShaderMaterial({ uniforms: { ...common, ...waterU }, vertexShader: VERT, fragmentShader: WATER_FRAG, transparent: true, depthTest: false, depthWrite: false, side: DoubleSide });

  const partsU = { ...common, uIntro: { value: 1 } };
  const parts = createParticles(partsU, { wind: 140, sparks: 70 });
  parts.points.renderOrder = 6;
  const bolt = createBolt();
  bolt.mesh.renderOrder = -5;
  group.add(bolt.mesh, parts.points);

  const meshes: Mesh[] = [];
  let water: Mesh | null = null;
  let W = 0, H = 0, hz = 0, bank = 0, b0 = 0, b1 = 0, deck = 0, ph = 0;
  let calm = 0;
  let nextStrike = 0;
  let lastFlash = 0;
  const own = { flash: 0 };
  const ch = { x: 0, y: 0, k: 0 };
  let focus: { x: number; y: number; w: number; h: number } | null = null;
  const flashAt = { x: 0, y: 0 };
  let tier = 3;

  function clear(): void {
    for (const m of meshes) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    meshes.length = 0;
  }

  function add(parent: Group, b: Builder | Mesh, mat?: ShaderMaterial, order = 0): Mesh {
    const m = b instanceof Mesh ? b : new Mesh(b.build(), mat);
    m.frustumCulled = false;
    m.renderOrder = order;
    parent.add(m);
    meshes.push(m);
    return m;
  }

  function cablePoint(t: number): [number, number] {
    const p0 = b0 + (b1 - b0) * 0.2, p1 = b0 + (b1 - b0) * 0.8;
    const top = deck - ph;
    const x = b0 + (b1 - b0) * t;
    let y: number;
    if (x < p0) y = deck - ((x - b0) / (p0 - b0)) * (deck - top);
    else if (x > p1) y = deck - ((b1 - x) / (b1 - p1)) * (deck - top);
    else {
      const u = (x - p0) / (p1 - p0);
      y = top + (deck - 8 - top) * (1 - (2 * u - 1) ** 2);
    }
    return [x, y];
  }

  function build(): void {
    clear();
    const portrait = H > W * 1.1;
    hz = Math.round(H * (portrait ? 0.6 : 0.62));
    bank = hz + Math.round(H * (portrait ? 0.1 : 0.115));
    [b0, b1] = portrait ? [-0.08 * W, 0.68 * W] : [0.05 * W, 0.5 * W];
    deck = hz - 6;
    ph = clamp(H * 0.11, 56, 118);
    const sH = clamp(H / 800, 0.8, 1.3);

    // дальний берег: низкие холмы
    const shore: [number, number][] = [];
    for (let x = -80; x <= W + 80; x += 12) {
      const u = x / Math.max(W, 360);
      shore.push([x, hz - H * (0.012 + 0.009 * Math.sin(u * 3.1 + 1.3) + 0.005 * Math.sin(u * 9.7 + 0.4)) - (x > b1 ? 2 : 0)]);
    }
    farMat.uniforms.uY0.value = hz - H * 0.03;
    farMat.uniforms.uY1.value = hz;
    add(far, new Builder().under(shore, hz + 6), farMat, 0);

    // город: дома, высотки, мечеть с минаретом, окна
    const city = new Builder();
    const win: LightSpec[] = [];
    const warm: [number, number, number][] = [[1, 0.84, 0.6], [1, 0.76, 0.55], [1, 0.9, 0.72], [0.98, 0.8, 0.7]];
    let x = b1 + 8;
    const mosqueX = b1 + (W - b1) * 0.55;
    let mosque = W - b1 > 140;
    while (x < W + 30) {
      if (mosque && x > mosqueX) {
        // купол и минарет
        const r = 11 * sH;
        const base = hz - 2;
        city.rect(x, base - r * 0.9, x + r * 2.2, base + 4);
        const dome: [number, number][] = [];
        for (let a = 0; a <= 16; a++) dome.push([x + r * 1.1 + Math.cos(Math.PI * (1 + a / 16)) * r, base - r * 0.9 + Math.sin(Math.PI * (1 + a / 16)) * r * 1.05]);
        city.fan(x + r * 1.1, base - r * 0.9, dome);
        city.seg(x + r * 1.1, base - r * 1.95, x + r * 1.1, base - r * 2.4, 1.2);
        const mx = x + r * 2.2 + 5;
        city.rect(mx, base - r * 3.4, mx + 4, base + 4);
        city.tri(mx - 0.5, base - r * 3.4, mx + 4.5, base - r * 3.4, mx + 2, base - r * 4.1);
        win.push({ x: mx + 2, y: base - r * 2.6, color: [1, 0.86, 0.6], size: 1.6, kind: 0 });
        x = mx + 12;
        mosque = false;
        continue;
      }
      const w = rand(9, 24) * sH;
      const tall = Math.random() < 0.14;
      const h = (tall ? rand(26, 44) : rand(6, 20)) * sH;
      const top = hz - 2 - h;
      city.rect(x, top, x + w, hz + 4);
      for (let yy = top + 3; yy < hz - 3; yy += 4.5) {
        for (let xx = x + 2.5; xx < x + w - 1.5; xx += 4.5) {
          if (Math.random() < 0.3) win.push({ x: xx, y: yy, color: warm[(Math.random() * 4) | 0], size: 1.3, kind: 0 });
        }
      }
      x += w + rand(0.5, 5);
    }
    cityMat.uniforms.uY0.value = hz - 50 * sH;
    cityMat.uniforms.uY1.value = hz;
    add(far, city, cityMat, 1);
    const winPts = lights(win, lightMat);
    winPts.renderOrder = 2;
    far.add(winPts);
    meshes.push(winPts as unknown as Mesh);

    // подвесной мост: пилоны-порталы, настил, главный трос, подвески
    const br = new Builder();
    br.rect(b0, deck, b1, deck + 2.6);
    br.rect(b0, deck + 4.5, b1, deck + 5.5);
    for (let xx = b0; xx < b1; xx += 9) br.seg(xx, deck + 2.6, xx + 4.5, deck + 4.5, 0.6).seg(xx + 4.5, deck + 4.5, xx + 9, deck + 2.6, 0.6);
    for (const f of [0.2, 0.8]) {
      const px = b0 + (b1 - b0) * f;
      br.seg(px - 4, deck + 14, px - 2.4, deck - ph, 2.6).seg(px + 4, deck + 14, px + 2.4, deck - ph, 2.6);
      for (const k of [0.3, 0.62, 0.92]) br.seg(px - 3.6, deck - ph * k, px + 3.6, deck - ph * k, 1.6);
      br.rect(px - 3.2, deck - ph - 3, px + 3.2, deck - ph);
    }
    const cable: [number, number][] = [];
    for (let i = 0; i <= 80; i++) cable.push(cablePoint(i / 80));
    br.line(cable, 1.5);
    for (let i = 1; i < 52; i++) {
      const [cx, cy] = cablePoint(i / 52);
      br.seg(cx, cy, cx, deck, 0.7);
    }
    bridgeMat.uniforms.uY0.value = deck - ph;
    bridgeMat.uniforms.uY1.value = deck + 10;
    add(bridge, br, bridgeMat, 3);
    const bl: LightSpec[] = [];
    const tints: [number, number, number][] = [[1, 0.9, 0.55], [1, 0.8, 0.7], [0.85, 1, 0.92]];
    for (let i = 0; i <= 46; i++) {
      const t = i / 46;
      const [cx, cy] = cablePoint(t);
      bl.push({ x: cx, y: cy, color: tints[i % 3], size: 1.7, kind: 1, k: t, ap: 0.55 + t * 0.4 });
    }
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      bl.push({ x: b0 + (b1 - b0) * t, y: deck + 1, color: [1, 0.85, 0.6], size: 1.5, kind: 1, k: t, ap: 0.6 + t * 0.35 });
    }
    const bridgePts = lights(bl, lightMat);
    bridgePts.renderOrder = 4;
    bridge.add(bridgePts);
    meshes.push(bridgePts as unknown as Mesh);

    // вода Иртыша
    waterU.uHorizon.value = hz;
    waterU.uBank.value = bank;
    water = add(group, new Builder().rect(-60, hz, W + 60, bank + 6), waterMat, 5);

    // набережная: парапет, стена, чугунная решётка, фонари, тополя
    paveMat.uniforms.uY0.value = bank + 7;
    paveMat.uniforms.uY1.value = H;
    add(front, new Builder().rect(-60, bank, W + 60, H + 60), paveMat, 7);
    capMat.uniforms.uY0.value = bank - 3;
    capMat.uniforms.uY1.value = bank + 7;
    add(front, new Builder().rect(-60, bank - 3, W + 60, bank + 7), capMat, 8);
    const iron = new Builder();
    const railTop = bank - 26 * sH, railLow = bank - 7 * sH;
    iron.rect(-60, railTop - 1.2, W + 60, railTop + 1.2).rect(-60, railLow - 0.8, W + 60, railLow + 0.8);
    const span = 46 * sH;
    for (let px = -span; px < W + span; px += span) {
      iron.rect(px - 1.8, railTop - 4, px + 1.8, bank - 3);
      iron.rect(px - 3, railTop - 6, px + 3, railTop - 3.5);
      iron.seg(px, railTop + 1, px + span, railLow, 1).seg(px + span, railTop + 1, px, railLow, 1);
      for (let k = 1; k < 5; k++) iron.rect(px + (span * k) / 5 - 0.5, railLow, px + (span * k) / 5 + 0.5, bank - 3);
    }
    const lampGap = portrait ? 170 : 270;
    const lampH = clamp(H * 0.14, 70, 128);
    const lamps: LightSpec[] = [];
    for (let lx = lampGap * 0.45; lx < W + 40; lx += lampGap) {
      iron.seg(lx, bank - 2, lx, bank - lampH, 3).seg(lx - 3.6, bank - 6, lx + 3.6, bank - 6, 3);
      iron.seg(lx, bank - lampH + 4, lx + 9, bank - lampH - 2, 1.6);
      iron.rect(lx + 6, bank - lampH - 3, lx + 13, bank - lampH);
      lamps.push({ x: lx + 9.5, y: bank - lampH + 3.5, color: [1, 0.86, 0.62], size: 4.5, kind: 2, ap: 0.3 + Math.random() * 0.3 });
      lamps.push({ x: lx + 9.5, y: bank - 3, color: [0.35, 0.28, 0.2], size: 22, kind: 2, ap: 0.4 });
    }
    const lx = lamps.filter((_, i) => i % 2 === 0).map((l) => l.x).slice(0, 12);
    paveMat.uniforms.uN.value = lx.length;
    paveMat.uniforms.uLamps.value = [...lx, ...new Array(12 - lx.length).fill(0)];
    ironMat.uniforms.uY0.value = bank - lampH;
    ironMat.uniforms.uY1.value = bank;
    add(front, iron, ironMat, 9);
    const lampPts = lights(lamps, lampMat);
    lampPts.renderOrder = 10;
    front.add(lampPts);
    meshes.push(lampPts as unknown as Mesh);

    const trees = new Builder();
    const places = portrait ? [W * 0.93] : [W * 0.035, W * 0.965];
    places.forEach((tx, k) => {
      const base = bank + 10;
      const th = H * (portrait ? 0.3 : 0.38);
      trees.set('aPh', k * 2.3);
      trees.set('aH', 0).seg(tx, base, tx, base - th * 0.4, 5);
      // крона тополя: узкое пламя, кверху сужается, вершина гнётся сильнее
      const yb = base - th * 0.16, rx = th * 0.115;
      const left: [number, number, number][] = [], right: [number, number, number][] = [];
      const N = 22;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const y = yb - (th * 0.84) * t;
        const w = rx * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)), 0.7) * (1 - 0.45 * t);
        const h = clamp((base - y) / th);
        left.push([tx - w * (1 + rand(-0.1, 0.1)), y, h]);
        right.push([tx + w * (1 + rand(-0.1, 0.1)), y, h]);
      }
      const ring = [...right, ...left.reverse()];
      const cy = yb - th * 0.4, ch = clamp((base - cy) / th);
      for (let a = 0; a < ring.length; a++) {
        const p = ring[a], q = ring[(a + 1) % ring.length];
        trees.triV('aH', [tx, cy, ch], [p[0], p[1], p[2]], [q[0], q[1], q[2]]);
      }
    });
    treeMat.uniforms.uY0.value = hz - H * 0.3;
    treeMat.uniforms.uY1.value = bank;
    add(front, trees, treeMat, 11);

    (parts.mat.uniforms.uCable.value as any).set(b0, b1, deck, deck - ph);
  }

  function strike(sheet: boolean, toBridge = false): void {
    if (toBridge) {
      const px = b0 + (b1 - b0) * 0.8 + bridge.position.x;
      // молния сходит с созвездия прямо в пилон моста
      const sx = focus && focus.w > 0 ? clamp(focus.x + focus.w / 2, px - W * 0.3, px + W * 0.3) : px + rand(-40, 40);
      const sy = focus && focus.w > 0 ? Math.min(focus.y + focus.h * 0.8, hz * 0.6) : hz * 0.22;
      flashAt.x = sx;
      flashAt.y = sy;
      bolt.strike([sx, sy], [px, deck - ph - 3 - bridge.position.y], 2.6);
      return;
    }
    const n = flashes(2);
    if (!n) return;
    const x = rand(0.45, 0.97) * W;
    flashAt.x = x;
    flashAt.y = hz * rand(0.3, 0.45);
    if (!sheet) bolt.strike([x, hz * 0.4], [x + rand(-70, 70), hz - rand(2, 14)], 1.8);
    const tl = gsap.timeline().set(own, { flash: 0 }).to(own, { flash: 1, duration: 0.05 });
    if (n > 1) tl.to(own, { flash: 0.25, duration: 0.09 }).to(own, { flash: sheet ? 0.6 : 0.9, duration: 0.05 });
    tl.to(own, { flash: 0, duration: 0.55, ease: 'power2.out' });
  }

  const world = {
    group,
    wantsRefl: true,
    get noReflect(): Object3D[] {
      return [water!, front, parts.points];
    },
    enter: () => gsap.timeline(),
    leave: () => gsap.timeline(),
    setCalm(k: number) {
      calm = k;
    },
    setTier(t: number) {
      tier = t;
      parts.setCount(t >= 3 ? 1 : t === 2 ? 0.5 : 0.25);
    },
    setRefl(tex: Texture | null) {
      waterU.uRefl.value = tex;
      waterU.uReflOn.value = tex ? 1 : 0;
    },
    resize(w: number, h: number) {
      W = w;
      H = h;
      build();
    },
    setFocus(r: { x: number; y: number; w: number; h: number } | null) {
      focus = r;
    },
    charge(x: number, y: number, k: number) {
      ch.x = x;
      ch.y = y;
      ch.k = k;
    },
    flash(x: number, y: number, k: number, twice: boolean) {
      flashAt.x = x;
      flashAt.y = y;
      gsap.killTweensOf(own);
      const tl = gsap.timeline().set(own, { flash: 0 }).to(own, { flash: k, duration: 0.05 });
      if (twice) tl.to(own, { flash: 0.25 * k, duration: 0.08 }).to(own, { flash: 0.85 * k, duration: 0.05 });
      tl.to(own, { flash: 0, duration: 0.6, ease: 'power2.out' });
    },
    anchor(name: 'moon' | 'bridge') {
      return name === 'bridge' ? { x: (b0 + b1) / 2 + bridge.position.x, y: deck - ph / 2 - bridge.position.y, r: ph / 2, w: b1 - b0 } : null;
    },
    tap(x: number, y: number) {
      const ox = bridge.position.x, oy = -bridge.position.y;
      if (x > b0 + ox && x < b1 + ox && y > deck - ph - 14 + oy && y < deck + 14 + oy) {
        bridgeLights();
        return 'bridge' as const;
      }
      return 'sky' as const;
    },
    frame(c: FrameCtx) {
      const p = c.pal;
      const T = c.skyT;
      const still = motion.reduced;
      const rise = -(1 - c.rise) * H * 0.25 - c.away * H * 0.72;
      partsU.uIntro.value = skyState.intro * (1 - c.away);
      const k = still ? 0 : 1 - calm;
      far.position.set(c.tiltX * 4 * k, rise - c.tiltY * 1.5 * k, 0);
      bridge.position.set(c.tiltX * 6 * k, rise - c.tiltY * 2 * k, 0);
      front.position.set(c.tiltX * 16 * k, rise * 1.2 - c.tiltY * 5 * k, 0);
      if (water) water.position.y = rise;
      waterU.uHorizon.value = hz - rise;
      waterU.uBank.value = bank - rise;

      // цвета силуэтов из палитры мира
      const dusk: Lab = mixLab(p.mid, p.trans, 0.35);
      shade(farMat.uniforms.uA.value, dusk, 0.66, 0.75);
      shade(farMat.uniforms.uB.value, mixLab(p.top, p.mid, 0.5), 0.6, 0.7);
      shade(cityMat.uniforms.uA.value, mixLab(p.top, p.mid, 0.6), 0.5, 0.6);
      shade(cityMat.uniforms.uB.value, mixLab(p.top, p.mid, 0.4), 0.48, 0.6);
      shade(bridgeMat.uniforms.uA.value, mixLab(p.top, p.mid, 0.5), 0.42, 0.6);
      bridgeMat.uniforms.uB.value.copy(bridgeMat.uniforms.uA.value);
      shade(paveMat.uniforms.uA.value, mixLab(p.top, p.mid, 0.5), 0.52, 0.55);
      shade(paveMat.uniforms.uB.value, p.top, 0.4, 0.5);
      paveMat.uniforms.uOff.value.set(front.position.x, -front.position.y, 0);
      const lampRgb = labToRgb(mixLab(p.accent, [0.85, 0.06, 0.1], 0.5));
      paveMat.uniforms.uLampCol.value.set(lampRgb[0], lampRgb[1], lampRgb[2]);
      shade(capMat.uniforms.uA.value, mixLab(p.hor, p.trans, 0.5), 0.7, 0.55);
      shade(capMat.uniforms.uB.value, mixLab(p.top, p.mid, 0.6), 0.5, 0.6);
      shade(ironMat.uniforms.uA.value, p.top, 0.3, 0.5);
      ironMat.uniforms.uB.value.copy(ironMat.uniforms.uA.value);
      shade(treeMat.uniforms.uA.value, mixLab(p.top, p.mid, 0.3), 0.34, 0.6);
      shade(treeMat.uniforms.uB.value, p.top, 0.26, 0.5);
      treeMat.uniforms.uWind.value = (still ? 0 : 7) * (1 - 0.75 * calm);
      const acc = labToRgb(p.accent);
      (parts.mat.uniforms.uColB.value as Vector3).set(acc[0], acc[1], acc[2]);
      const hz2 = labToRgb(mixLab(p.hor, [0.95, 0, 0], 0.5));
      (parts.mat.uniforms.uColA.value as Vector3).set(hz2[0], hz2[1], hz2[2]);
      (parts.mat.uniforms.uBridgeOff.value as any).set(bridge.position.x, -bridge.position.y);
      bolt.mat.uniforms.uColor.value.set(acc[0], acc[1], acc[2]);
      lightMat.uniforms.uRun.value = skyState.bridgeRun;

      // параметры неба: гроза в первом мире, к рассвету светлеет
      const s = c.sky.u;
      s.uHorizon.value = hz - rise;
      const storm = 1 - smooth(1.15, 2.1, T);
      s.uCloud.value = Math.max(storm, 0.3 + 0.2 * smooth(5, 6, T)) * (1 - 0.35 * calm);
      s.uRain.value = storm;
      // шкала q02 двигает солнце: к рассвету выше, к полуночи под горизонт
      const dk = skyMod.dayK, dd = skyMod.day;
      const sunA = T <= 1 ? 1 : T < 5 ? 1 - smooth(1, 1.8, T) : smooth(5.2, 6, T);
      s.uSunA.value = sunA * (1 - dk * smooth(0.5, 0.8, dd)) + dk * (1 - smooth(0.2, 0.55, dd)) * (1 - sunA);
      const lift = dk * (0.5 - dd) * 0.22;
      s.uSun.value.set(W * 0.8 + c.tiltX * 3, hz - rise - H * (0.016 + Math.max(lift, -0.03)));
      s.uStars.value = (0.7 + 0.3 * smooth(1, 3, T)) * (1 - 0.65 * smooth(5.2, 6, T)) * (1 + dk * (dd - 0.5) * 1.2);
      s.uCloud.value *= 1 - dk * Math.abs(dd - 0.5) * 0.9;

      // далёкие молнии, пока гроза; во время письма их нет
      if (!still && storm > 0.5 && calm < 0.3 && tier > 0) {
        if (!nextStrike) nextStrike = c.t + rand(4, 7);
        if (c.t > nextStrike) {
          strike(Math.random() < 0.55);
          nextStrike = c.t + rand(8, 15);
        }
      }
      // молния созвездия бьёт в мост, по огням бежит волна
      if (skyState.flash > 0.6 && lastFlash < 0.3) {
        strike(false, true);
        bridgeLights();
      }
      lastFlash = skyState.flash;
      const fl = Math.max(own.flash, skyState.flash);
      // облако под пальцем светится изнутри
      const glowK = ch.k * 0.4 * (0.85 + 0.15 * Math.sin(c.t * 23));
      if (ch.k > 0.01 && fl < 0.05) s.uFlashPos.value.set(ch.x, ch.y);
      else s.uFlashPos.value.set(flashAt.x, flashAt.y);
      common.uFlash.value = Math.max(fl, glowK);
      bolt.mat.uniforms.uA.value = fl;
      bolt.mesh.visible = fl > 0.02;
    },
    dispose() {
      clear();
      [farMat, cityMat, bridgeMat, wallMat, paveMat, capMat, ironMat, treeMat, waterMat, lightMat, lampMat].forEach((m) => m.dispose());
      parts.dispose();
      bolt.dispose();
    },
  };
  return world;
}
