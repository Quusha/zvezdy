// Мир 4. Крыши и луна: ночной город сверху, большая луна, светлячки.
// Когда созвездие собрано, кошка сходит с неба, идёт по коньку и садится рядом.

import { Group, Mesh, Vector2, Vector3 } from 'three';
import { Builder, lightMaterial, lights, shade, type LightSpec } from '../geo';
import { MOON_FRAG } from '../glsl';
import { createParticles } from '../particles';
import { mixLab, labToRgb, type Lab } from '../palette';
import type { FrameCtx, World } from '../types';
import { sky as skyState } from '../../scene';
import { clamp, motion, rand } from '../../motion';
import { WARM, ellipsePts, fillMat, meshes, shaderMat, smooth } from './kit';

const MOON: Lab = [0.96, 0.0, 0.035];

export function createRoofs(common: Record<string, { value: unknown }>): World {
  const group = new Group();
  const far = new Group(), mid = new Group(), front = new Group(), cat = new Group();
  group.add(far, mid, front);
  front.add(cat);

  const moon = shaderMat(MOON_FRAG, { uC: { value: new Vector2() }, uR: { value: 60 }, uGlowK: { value: 1 }, uCol: { value: new Vector3() }, uHalo: { value: new Vector3() } });
  const glassMat = fillMat(), cityMat = fillMat(), midA = fillMat(), midB = fillMat(), frontA = fillMat(), frontB = fillMat(), wallMat = fillMat(), catMat = fillMat(), rimMat = fillMat();
  const winMat = lightMaterial({ ...common, uRun: { value: -1 } });
  const eyeMat = lightMaterial({ ...common, uRun: { value: -1 } });
  eyeMat.uniforms.uGlow.value = 5;
  const partsU = { ...common, uIntro: { value: 1 } };
  const parts = createParticles(partsU, { flies: 40 });
  parts.points.renderOrder = 20;
  group.add(parts.points);

  const m = meshes();
  let W = 0, H = 0, hz = 0;
  let calm = 0;
  let ridge = { x0: 0, x1: 0, y: 0, sit: 0 };
  let s = 30;
  let sitting: Mesh, walking: Mesh, tail: Mesh;
  let walkAt = -1, lastFig = 0;

  /** Дом с двускатной крышей: светлый скат к луне, тёмный от неё. */
  function house(wall: Builder, light: Builder, dark: Builder, edge: Builder, x: number, base: number, w: number, h: number, rh: number, wins: LightSpec[], lit: number): number {
    const top = base - h;
    wall.rect(x - w / 2, top, x + w / 2, base + h * 0.6);
    const apex = top - rh;
    light.tri(x - w / 2 - w * 0.08, top + 2, x, apex, x, top + 2);
    dark.tri(x, apex, x + w / 2 + w * 0.08, top + 2, x, top + 2);
    // лунный свет ложится на кромку крыши
    edge.seg(x - w / 2 - w * 0.08, top + 2, x, apex, 1.6).seg(x, apex, x + w / 2 + w * 0.08, top + 2, 0.8);
    if (Math.random() < 0.6) {
      const off = rand(0.12, 0.3);
      const cx = x + w * off, yr = apex + off * 2 * rh;
      dark.rect(cx - w * 0.05, yr - rh * 0.4, cx + w * 0.05, yr + 2);
    }
    const cols = Math.max(1, Math.floor(w / 26)), rows = Math.max(1, Math.floor(h / 30));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (Math.random() > lit) continue;
        const wx = x - w / 2 + (w * (c + 0.5)) / cols, wy = top + (h * (r + 0.5)) / rows;
        wins.push({ x: wx, y: wy, color: Math.random() < 0.8 ? [1, 0.8, 0.5] : [0.75, 0.85, 1], size: Math.min(w / cols, h / rows) * 0.2, kind: 0, ap: Math.random() });
      }
    }
    return apex;
  }

  function buildCat(): void {
    // сидящая кошка: тело, голова, уши; ноги у нуля
    const sb = new Builder();
    sb.fan(0, -s * 0.42, ellipsePts(0, -s * 0.42, s * 0.3, s * 0.42, 0, Math.PI * 2, 22));
    sb.fan(0, -s * 0.95, ellipsePts(0, -s * 0.95, s * 0.22, s * 0.2, 0, Math.PI * 2, 18));
    sb.tri(-s * 0.2, -s * 1.02, -s * 0.06, -s * 1.12, -s * 0.18, -s * 1.3);
    sb.tri(s * 0.2, -s * 1.02, s * 0.06, -s * 1.12, s * 0.18, -s * 1.3);
    sitting = m.add(cat, sb, catMat, 30);
    // идущая кошка: длинное тело на четырёх лапах
    const wb = new Builder();
    wb.fan(0, -s * 0.55, ellipsePts(0, -s * 0.55, s * 0.5, s * 0.2, 0, Math.PI * 2, 22));
    wb.fan(s * 0.5, -s * 0.78, ellipsePts(s * 0.5, -s * 0.78, s * 0.2, s * 0.18, 0, Math.PI * 2, 16));
    wb.tri(s * 0.36, -s * 0.86, s * 0.46, -s * 0.94, s * 0.38, -s * 1.12);
    wb.tri(s * 0.6, -s * 0.9, s * 0.68, -s * 0.84, s * 0.66, -s * 1.08);
    for (const lx of [-0.34, -0.2, 0.22, 0.36]) wb.rect(s * lx - s * 0.04, -s * 0.5, s * lx + s * 0.04, 0);
    walking = m.add(cat, wb, catMat, 30);
    // хвост отдельно: качается
    const tb = new Builder();
    const pts: [number, number][] = [];
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      pts.push([u * s * 0.55, -Math.sin(u * 2.2) * s * 0.45]);
    }
    tb.line(pts, s * 0.08);
    tail = m.add(cat, tb, catMat, 29);
    const eyes = lights([
      { x: -s * 0.08, y: -s * 0.97, color: [0.6, 1, 0.82], size: 1.6, kind: 2, ap: 0 },
      { x: s * 0.08, y: -s * 0.97, color: [0.6, 1, 0.82], size: 1.6, kind: 2, ap: 0 },
    ], eyeMat);
    eyes.renderOrder = 31;
    sitting.add(eyes);
    m.track(eyes as never);
  }

  function build(): void {
    m.clear();
    const portrait = H > W * 1.1;
    hz = Math.round(H * (portrait ? 0.58 : 0.6));
    s = clamp(H * 0.05, 22, 44);
    // на телефоне сценка занимает верх экрана: луна уходит в угол, чтобы не спорить с ней
    const mr = clamp(Math.min(W, H) * (portrait ? 0.11 : 0.13), 36, 130);
    moon.uniforms.uR.value = mr;
    moon.uniforms.uC.value.set(W * (portrait ? 0.82 : 0.76), H * (portrait ? 0.125 : 0.2));
    m.add(far, new Builder().rect(moon.uniforms.uC.value.x - mr * 4, moon.uniforms.uC.value.y - mr * 4, moon.uniforms.uC.value.x + mr * 4, moon.uniforms.uC.value.y + mr * 4), moon, 0);

    // дальний город: плотные коробки с редкими окнами
    const city = new Builder();
    const wins: LightSpec[] = [];
    for (let x = -20; x < W + 20;) {
      const w = rand(14, 40), h = H * rand(0.02, 0.09);
      city.rect(x, hz - h, x + w, hz + H * 0.08);
      if (Math.random() < 0.3) city.rect(x + w * 0.4, hz - h - H * 0.02, x + w * 0.45, hz - h);
      for (let k = 0; k < 3; k++) if (Math.random() < 0.5) wins.push({ x: x + rand(3, w - 3), y: hz - rand(2, h - 2), color: [1, 0.85, 0.55], size: 1.3, kind: 0, ap: Math.random() });
      x += w + rand(-4, 2);
    }
    cityMat.uniforms.uY0.value = hz - H * 0.1;
    cityMat.uniforms.uY1.value = hz + H * 0.08;
    m.add(far, city, cityMat, 1);

    // средний ряд крыш
    const wallM = new Builder(), la = new Builder(), da = new Builder(), edge = new Builder();
    for (let x = -30; x < W + 60;) {
      const w = rand(60, 120) * (H / 800 + 0.3);
      house(wallM, la, da, edge, x + w / 2, hz + H * 0.2, w, H * rand(0.08, 0.14), w * rand(0.25, 0.4), wins, 0.35);
      x += w + rand(2, 14);
    }
    midA.uniforms.uY0.value = hz;
    midA.uniforms.uY1.value = hz + H * 0.2;
    midB.uniforms.uY0.value = hz;
    midB.uniforms.uY1.value = hz + H * 0.2;
    wallMat.uniforms.uY0.value = hz;
    wallMat.uniforms.uY1.value = H;
    // за домами нет просветов неба
    wallM.rect(-30, hz + H * 0.06, W + 30, H);
    m.add(mid, wallM, wallMat, 3);
    m.add(mid, la, midA, 4);
    m.add(mid, da, midB, 4);
    m.add(mid, edge, rimMat, 5);

    // ближняя крыша: длинный конёк, на нём кошка; антенна и труба
    const fw = new Builder(), fl = new Builder(), fd = new Builder(), rim = new Builder();
    const ry = hz + H * (portrait ? 0.2 : 0.24);
    ridge = { x0: -20, x1: W + 20, y: ry, sit: W * (portrait ? 0.3 : 0.34) };
    fl.rect(-20, ry, W + 20, ry + H * 0.06);
    fd.tri(-20, ry + H * 0.06, W + 20, ry + H * 0.06, W + 20, H + 40).tri(-20, ry + H * 0.06, W + 20, H + 40, -20, H + 40);
    rim.rect(-20, ry - 1.5, W + 20, ry + 1.2);
    // черепица рядами
    for (let y = ry + H * 0.075; y < H; y += H * 0.04) rim.rect(-20, y, W + 20, y + 1);
    const ax = W * (portrait ? 0.8 : 0.66);
    fw.rect(ax - 1.2, ry - H * 0.16, ax + 1.2, ry);
    fw.rect(ax - H * 0.04, ry - H * 0.13, ax + H * 0.04, ry - H * 0.125);
    fw.rect(ax - H * 0.03, ry - H * 0.1, ax + H * 0.03, ry - H * 0.095);
    const chx = W * (portrait ? 0.08 : 0.14);
    fw.rect(chx, ry - H * 0.07, chx + H * 0.05, ry + 2);
    fw.rect(chx - 3, ry - H * 0.078, chx + H * 0.05 + 3, ry - H * 0.068);
    frontA.uniforms.uY0.value = ry;
    frontA.uniforms.uY1.value = ry + H * 0.06;
    frontB.uniforms.uY0.value = ry;
    frontB.uniforms.uY1.value = H;
    m.add(front, fd, frontB, 10);
    m.add(front, fl, frontA, 11);
    m.add(front, rim, rimMat, 12);
    m.add(front, fw, wallMat, 12);
    // слуховое окно на ближней крыше светится
    const dorm = new Builder(), glass = new Builder();
    const dx = W * (portrait ? 0.62 : 0.5), dy = ry + H * 0.13, dw = H * 0.045;
    dorm.tri(dx - dw * 1.25, dy - dw * 0.7, dx + dw * 1.25, dy - dw * 0.7, dx, dy - dw * 1.7);
    dorm.rect(dx - dw, dy - dw * 0.7, dx + dw, dy + dw * 0.8);
    glass.rect(dx - dw * 0.7, dy - dw * 0.45, dx + dw * 0.7, dy + dw * 0.65);
    m.add(front, dorm, wallMat, 13);
    m.add(front, glass, glassMat, 14);
    m.add(front, new Builder().rect(dx - 1.2, dy - dw * 0.45, dx + 1.2, dy + dw * 0.65).rect(dx - dw * 0.7, dy + dw * 0.08, dx + dw * 0.7, dy + dw * 0.08 + 2.2), wallMat, 16);
    const dl = lights([{ x: dx, y: dy + dw * 0.1, color: [1, 0.78, 0.48], size: dw * 0.5, kind: 0, ap: 0.5 }], winMat);
    dl.renderOrder = 15;
    front.add(dl);
    m.track(dl as never);
    const wp = lights(wins, winMat);
    wp.renderOrder = 5;
    mid.add(wp);
    m.track(wp as never);
    buildCat();
    parts.mat.uniforms.uArea.value.set(0, hz - H * 0.05, W, H * 0.3);
  }

  const world: World = {
    group,
    noReflect: [],
    enter: () => null as never,
    leave: () => null as never,
    setCalm(k) {
      calm = k;
    },
    setTier(t) {
      parts.setCount(t >= 2 ? 1 : 0.5);
    },
    resize(w, h) {
      W = w;
      H = h;
      build();
    },
    anchor(name) {
      const c = moon.uniforms.uC.value as Vector2, r = moon.uniforms.uR.value as number;
      return name === 'moon' ? { x: c.x + far.position.x, y: c.y - far.position.y, r, w: r * 2 } : null;
    },
    tap(x, y) {
      const cx = cat.position.x + front.position.x, cy = cat.position.y - front.position.y;
      return Math.abs(x - cx) < s && y > cy - s * 1.4 && y < cy + 6 ? 'yurt' : 'sky';
    },
    frame(c: FrameCtx) {
      const p = c.pal;
      const still = motion.reduced;
      const k = still ? 0 : 1 - calm;
      const drop = -(1 - c.rise) * H * 0.25 - c.away * H * 0.72;
      far.position.set(c.tiltX * 3 * k, drop * 0.85 - c.tiltY * 1.5 * k, 0);
      mid.position.set(c.tiltX * 8 * k, drop - c.tiltY * 3 * k, 0);
      front.position.set(c.tiltX * 16 * k, drop * 1.15 - c.tiltY * 6 * k, 0);
      partsU.uIntro.value = skyState.intro * (1 - c.away);

      const moonL = mixLab(MOON, p.accent, 0.12);
      const mc = labToRgb(moonL);
      moon.uniforms.uCol.value.set(mc[0], mc[1], mc[2]);
      const hc = labToRgb(mixLab(p.trans, moonL, 0.5));
      moon.uniforms.uHalo.value.set(hc[0], hc[1], hc[2]);
      const lit: Lab = mixLab(p.mid, moonL, 0.22);
      shade(cityMat.uniforms.uA.value, mixLab(p.top, p.mid, 0.5), 0.55, 0.6);
      shade(cityMat.uniforms.uB.value, p.top, 0.45, 0.6);
      shade(midA.uniforms.uA.value, mixLab(lit, moonL, 0.25), 0.78, 0.7);
      shade(midA.uniforms.uB.value, lit, 0.6, 0.7);
      shade(midB.uniforms.uA.value, mixLab(p.mid, p.trans, 0.3), 0.5, 0.8);
      shade(midB.uniforms.uB.value, p.mid, 0.42, 0.7);
      shade(wallMat.uniforms.uA.value, mixLab(p.top, p.mid, 0.6), 0.78, 0.8);
      shade(wallMat.uniforms.uB.value, mixLab(p.top, p.mid, 0.35), 0.6, 0.7);
      glassMat.uniforms.uA.value.set(1, 0.84, 0.56);
      glassMat.uniforms.uB.value.set(1, 0.66, 0.4);
      glassMat.uniforms.uY0.value = ridge.y + H * 0.1;
      glassMat.uniforms.uY1.value = ridge.y + H * 0.16;
      shade(frontA.uniforms.uA.value, mixLab(lit, moonL, 0.2), 0.75, 0.7);
      shade(frontA.uniforms.uB.value, lit, 0.55, 0.7);
      shade(frontB.uniforms.uA.value, mixLab(p.top, p.mid, 0.6), 0.66, 0.8);
      shade(frontB.uniforms.uB.value, mixLab(p.top, p.mid, 0.3), 0.45, 0.7);
      shade(rimMat.uniforms.uA.value, moonL, 0.7, 0.6);
      rimMat.uniforms.uB.value.copy(rimMat.uniforms.uA.value).multiplyScalar(0.45);
      rimMat.uniforms.uY0.value = hz;
      rimMat.uniforms.uY1.value = H;
      shade(catMat.uniforms.uA.value, p.top, 0.22, 0.5);
      catMat.uniforms.uB.value.copy(catMat.uniforms.uA.value);
      const fl = labToRgb(mixLab(p.accent, WARM, 0.2));
      parts.mat.uniforms.uColB.value.set(fl[0], fl[1], fl[2]);
      winMat.uniforms.uGlow.value = 6 * (1 + skyState.hearth * 0.6);

      // кошка: по сигналу созвездия сходит с неба и идёт к своему месту
      if (skyState.figure === 3 && skyState.figureAt !== lastFig) {
        lastFig = skyState.figureAt;
        walkAt = c.t;
      }
      const u = walkAt < 0 || still ? 1 : clamp((c.t - walkAt) / 5);
      const startX = W * 0.92;
      let x = ridge.sit, y = ridge.y, walk = false, sc = 1, face = -1;
      if (u < 0.22) {
        // спрыгивает с неба на конёк
        const j = u / 0.22;
        x = startX;
        y = ridge.y - (1 - j) * (1 - j) * H * 0.45;
        sc = smooth(0, 0.4, j);
      } else if (u < 0.9) {
        const j = (u - 0.22) / 0.68;
        x = startX + (ridge.sit - startX) * smooth(0, 1, j);
        y = ridge.y - Math.abs(Math.sin(j * 28)) * 2;
        walk = true;
      }
      sitting.visible = !walk;
      walking.visible = walk;
      cat.position.set(x, -y, 0);
      cat.scale.set(face * sc, sc, 1);
      const wag = still ? 0 : Math.sin(c.t * (walk ? 6 : 1.3)) * (walk ? 0.25 : 0.4);
      tail.position.set(walk ? -s * 0.48 : -s * 0.22, walk ? s * 0.55 : s * 0.1, 0);
      tail.rotation.z = (walk ? 0.4 : -0.3) + wag;
      tail.scale.set(walk ? -1 : -1, 1, 1);

      const sk = c.sky.u;
      sk.uHorizon.value = hz - drop;
      sk.uCloud.value = 0.12 * (1 - 0.35 * calm);
      sk.uRain.value = 0;
      sk.uSunA.value = 0;
      sk.uStars.value = 1.1 * (1 - 0.6 * smooth(5.2, 6, c.skyT));
    },
    dispose() {
      m.clear();
      [moon, glassMat, cityMat, midA, midB, frontA, frontB, wallMat, catMat, rimMat, winMat, eyeMat].forEach((x) => x.dispose());
      parts.dispose();
    },
  };
  return world;
}
