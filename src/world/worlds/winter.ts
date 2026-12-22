// Мир 2. Зимний дом: юрта и домик в снегу, тёплые окна, дым из трубы, крупный снег.
// Тайна: касание домика или юрты, и окна разгораются.

import { Group, Vector2 } from 'three';
import { Builder, lightMaterial, lights, shade, type LightSpec } from '../geo';
import { createParticles } from '../particles';
import { mixLab, labToRgb, type Lab } from '../palette';
import type { FrameCtx, World } from '../types';
import { sky as skyState } from '../../scene';
import { clamp, motion, rand } from '../../motion';
import { WHITE, WARM, ellipsePts, fillMat, fir, groundMat, meshes, setPools, smooth } from './kit';

export function createWinter(common: Record<string, { value: unknown }>): World {
  const group = new Group();
  const far = new Group(), mid = new Group(), front = new Group();
  group.add(far, mid, front);

  const hillMat = fillMat(), forestMat = fillMat(), ridgeMat = fillMat();
  const woodMat = fillMat(), logMat = fillMat(), roofMat = fillMat(), snowMat = fillMat(), warmMat = fillMat(), feltMat = fillMat(), darkMat = fillMat();
  const ground = groundMat(common), drift = groundMat(common);
  const lightMat = lightMaterial({ ...common, uRun: { value: -1 } });
  const lampMat = lightMaterial({ ...common, uRun: { value: -1 } });
  lampMat.uniforms.uGlow.value = 9;
  const partsU = { ...common, uIntro: { value: 1 } };
  const parts = createParticles(partsU, { snow: 260, smoke: 70 });
  parts.points.renderOrder = 12;
  group.add(parts.points);

  const m = meshes();
  let W = 0, H = 0, hz = 0;
  let calm = 0;
  let house = { x: 0, y: 0, s: 0 }, yurt = { x: 0, y: 0, s: 0 };
  const smoke = { a: new Vector2(), b: new Vector2() };

  function build(): void {
    m.clear();
    const portrait = H > W * 1.1;
    hz = Math.round(H * (portrait ? 0.6 : 0.62));
    const sH = clamp(H / 800, 0.8, 1.3);

    // дальние снежные холмы и лес на них
    const hills: [number, number][] = [];
    for (let x = -80; x <= W + 80; x += 10) {
      const u = x / Math.max(W, 360);
      hills.push([x, hz - H * (0.035 + 0.022 * Math.sin(u * 2.4 + 0.6) + 0.01 * Math.sin(u * 7.3 + 2))]);
    }
    hillMat.uniforms.uY0.value = hz - H * 0.07;
    hillMat.uniforms.uY1.value = hz + 4;
    m.add(far, new Builder().under(hills, hz + H * 0.07), hillMat, 0);
    const forest = new Builder();
    for (let i = 0; i < 70; i++) {
      const x = rand(-20, W + 20);
      const k = Math.min(hills.length - 1, Math.max(0, Math.round((x + 80) / 10)));
      const h = rand(7, 16) * sH;
      if (Math.random() < 0.5) fir(forest, null, x, hills[k][1] + 3, h);
    }
    forestMat.uniforms.uY0.value = hz - H * 0.09;
    forestMat.uniforms.uY1.value = hz;
    m.add(far, forest, forestMat, 1);

    // ближний гребень, на нём юрта
    const ridge: [number, number][] = [];
    for (let x = -80; x <= W + 80; x += 12) {
      const u = x / Math.max(W, 360);
      ridge.push([x, hz + H * (0.012 - 0.014 * Math.sin(u * 3.3 + 2.2))]);
    }
    ridgeMat.uniforms.uY0.value = hz - H * 0.01;
    ridgeMat.uniforms.uY1.value = hz + H * 0.08;
    m.add(far, new Builder().under(ridge, hz + H * 0.1), ridgeMat, 2);

    // снег до самого низа: тёплые пятна от окон
    ground.uniforms.uY0.value = hz + H * 0.02;
    ground.uniforms.uY1.value = H;
    ground.uniforms.uGlit.value = 1;
    m.add(mid, new Builder().rect(-80, hz + H * 0.035, W + 80, H + 80), ground, 3);

    // юрта
    const ys = clamp(H * 0.1, 50, 96) * (portrait ? 0.9 : 1);
    yurt = { x: W * (portrait ? 0.22 : 0.33), y: hz + H * 0.065, s: ys };
    const yb = new Builder(), ysn = new Builder(), yd = new Builder();
    const wallTop = yurt.y - ys * 0.32;
    yb.rect(yurt.x - ys * 0.62, wallTop, yurt.x + ys * 0.62, yurt.y);
    yb.fan(yurt.x, wallTop, ellipsePts(yurt.x, wallTop, ys * 0.64, ys * 0.42, Math.PI, Math.PI * 2, 18).concat([[yurt.x + ys * 0.64, wallTop]]));
    ysn.fan(yurt.x, wallTop - ys * 0.22, ellipsePts(yurt.x, wallTop - ys * 0.04, ys * 0.5, ys * 0.38, Math.PI * 1.08, Math.PI * 1.92, 14));
    for (let k = -4; k <= 4; k++) {
      const x = yurt.x + k * ys * 0.13;
      yd.seg(x - ys * 0.06, wallTop + 2, x + ys * 0.06, yurt.y - 2, 0.9).seg(x + ys * 0.06, wallTop + 2, x - ys * 0.06, yurt.y - 2, 0.9);
    }
    yd.rect(yurt.x - ys * 0.66, wallTop - 1, yurt.x + ys * 0.66, wallTop + 2);
    feltMat.uniforms.uY0.value = wallTop - ys * 0.42;
    feltMat.uniforms.uY1.value = yurt.y;
    m.add(mid, yb, feltMat, 4);
    m.add(mid, yd, logMat, 5);
    m.add(mid, ysn, snowMat, 5);
    const door = new Builder().rect(yurt.x - ys * 0.11, yurt.y - ys * 0.27, yurt.x + ys * 0.11, yurt.y);
    m.add(mid, door, warmMat, 6);
    smoke.b.set(yurt.x, wallTop - ys * 0.42);

    // домик: сруб, крыша под снегом, труба, два окна
    const s = clamp(H * 0.17, 80, 150) * (portrait ? 0.85 : 1);
    house = { x: W * (portrait ? 0.66 : 0.62), y: hz + H * (portrait ? 0.105 : 0.115), s };
    const hx = house.x, hb = house.y;
    const wall = new Builder().rect(hx - s * 0.55, hb - s * 0.5, hx + s * 0.55, hb);
    m.add(mid, wall, woodMat, 6);
    const logs = new Builder();
    for (let y = hb - s * 0.46; y < hb; y += s * 0.075) logs.rect(hx - s * 0.57, y, hx + s * 0.57, y + Math.max(1, s * 0.012));
    m.add(mid, logs, logMat, 7);
    const snowRoof = new Builder().tri(hx - s * 0.74, hb - s * 0.47, hx + s * 0.74, hb - s * 0.47, hx, hb - s * 1.03);
    for (let k = 0; k < 9; k++) {
      const x = hx - s * 0.7 + k * s * 0.175;
      snowRoof.fan(x, hb - s * 0.47, ellipsePts(x, hb - s * 0.47, s * 0.06, s * 0.05, 0, Math.PI, 6));
    }
    const chim = new Builder().rect(hx + s * 0.24, hb - s * 0.98, hx + s * 0.36, hb - s * 0.66);
    const chimSnow = new Builder().rect(hx + s * 0.22, hb - s * 1.01, hx + s * 0.38, hb - s * 0.96);
    m.add(mid, chim, roofMat, 7);
    m.add(mid, snowRoof, snowMat, 8);
    m.add(mid, new Builder().tri(hx - s * 0.64, hb - s * 0.5, hx + s * 0.64, hb - s * 0.5, hx, hb - s * 0.9), roofMat, 9);
    m.add(mid, chimSnow, snowMat, 9);
    smoke.a.set(hx + s * 0.3, hb - s * 1.02);
    const wins = new Builder(), frames = new Builder();
    const winL: LightSpec[] = [];
    for (const wx of [-0.27, 0.27]) {
      const x0 = hx + wx * s - s * 0.13, y0 = hb - s * 0.38;
      wins.rect(x0, y0, x0 + s * 0.26, y0 + s * 0.22);
      frames.rect(x0 - 2, y0 - 2, x0 + s * 0.26 + 2, y0).rect(x0 - 2, y0 + s * 0.22, x0 + s * 0.26 + 2, y0 + s * 0.22 + 3);
      frames.rect(x0 + s * 0.13 - 1, y0, x0 + s * 0.13 + 1, y0 + s * 0.22).rect(x0, y0 + s * 0.1, x0 + s * 0.26, y0 + s * 0.1 + 1.6);
      frames.rect(x0 - 3, y0 + s * 0.22 + 2, x0 + s * 0.26 + 3, y0 + s * 0.22 + 5);
      winL.push({ x: x0 + s * 0.13, y: y0 + s * 0.11, color: [1, 0.78, 0.48], size: s * 0.09, kind: 0, ap: 0.2 });
    }
    m.add(mid, wins, warmMat, 8);
    m.add(mid, frames, logMat, 9);
    m.add(mid, new Builder().rect(hx - s * 0.68, hb - 2, hx + s * 0.68, hb + s * 0.05), snowMat, 10);
    winL.push({ x: yurt.x, y: yurt.y - ys * 0.14, color: [1, 0.72, 0.42], size: ys * 0.12, kind: 2, ap: 0.3 });
    winL.push({ x: hx - s * 0.62, y: hb - s * 0.42, color: [1, 0.85, 0.6], size: 3.4, kind: 2, ap: 0.5 });
    const wp = lights(winL, lightMat);
    wp.renderOrder = 11;
    mid.add(wp);
    m.track(wp as never);
    setPools(ground, [[hx - s * 0.27, hb + s * 0.14, s * 0.9], [hx + s * 0.27, hb + s * 0.14, s * 0.9], [yurt.x, yurt.y + ys * 0.1, ys * 0.9], [hx - s * 0.62, hb + 4, s * 0.5]]);

    // забор от домика вправо
    const fence = new Builder(), fenceSnow = new Builder();
    const fy = hb + s * 0.06;
    const gap = 22 * sH;
    for (let x = hx + s * 0.8; x < W + 30; x += gap) {
      const yy = fy + (x - hx) * 0.02;
      fence.rect(x - 1.6, yy - 26 * sH, x + 1.6, yy);
      fenceSnow.rect(x - 2.4, yy - 28 * sH, x + 2.4, yy - 25 * sH);
      fence.rect(x, yy - 20 * sH, x + gap, yy - 18.5 * sH).rect(x, yy - 9 * sH, x + gap, yy - 7.5 * sH);
    }
    m.add(mid, fence, logMat, 9);
    m.add(mid, fenceSnow, snowMat, 10);

    // ели по краям, с шапками снега
    const firs = new Builder(), firSnow = new Builder();
    const places = portrait ? [[0.06, 0.34], [0.95, 0.3], [0.44, 0.13]] : [[0.05, 0.42], [0.12, 0.3], [0.9, 0.34], [0.97, 0.44], [0.48, 0.14]];
    for (const [fx, fh] of places) {
      const base = fh > 0.2 ? H * 0.94 : hz + H * 0.07;
      fir(firs, firSnow, W * fx, base, H * fh);
    }
    darkMat.uniforms.uY0.value = hz;
    darkMat.uniforms.uY1.value = H;
    m.add(front, firs, darkMat, 13);
    m.add(front, firSnow, snowMat, 14);

    // сугроб у самого края, блестит
    const dr: [number, number][] = [];
    for (let x = -80; x <= W + 80; x += 14) dr.push([x, H * 0.9 - H * 0.03 * Math.sin(x / Math.max(W, 360) * 5 + 1) - H * 0.015 * Math.sin(x * 0.03)]);
    drift.uniforms.uY0.value = H * 0.86;
    drift.uniforms.uY1.value = H;
    drift.uniforms.uGlit.value = 1.6;
    drift.uniforms.uPoolK.value = 0;
    m.add(front, new Builder().under(dr, H + 80), drift, 12);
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
      parts.setCount(t >= 3 ? 1 : t === 2 ? 0.55 : 0.3);
    },
    resize(w, h) {
      W = w;
      H = h;
      build();
    },
    tap(x, y) {
      const hit = (o: { x: number; y: number; s: number }, oy: number) => Math.abs(x - o.x - mid.position.x) < o.s * 0.75 && y < o.y - mid.position.y + 10 && y > o.y - mid.position.y - o.s * oy;
      return hit(house, 1.05) || hit(yurt, 0.8) ? 'yurt' : 'sky';
    },
    frame(c: FrameCtx) {
      const p = c.pal;
      const T = c.skyT;
      const still = motion.reduced;
      const k = still ? 0 : 1 - calm;
      const drop = -(1 - c.rise) * H * 0.25 - c.away * H * 0.72;
      far.position.set(c.tiltX * 4 * k, drop * 0.9 - c.tiltY * 1.5 * k, 0);
      mid.position.set(c.tiltX * 9 * k, drop - c.tiltY * 3 * k, 0);
      front.position.set(c.tiltX * 18 * k, drop * 1.15 - c.tiltY * 6 * k, 0);
      partsU.uIntro.value = skyState.intro * (1 - 0.5 * c.away);

      const snowL = mixLab(mixLab(p.mid, p.trans, 0.4), WHITE, 0.5);
      shade(hillMat.uniforms.uA.value, mixLab(snowL, p.hor, 0.15), 0.95, 0.8);
      shade(hillMat.uniforms.uB.value, mixLab(p.mid, p.trans, 0.5), 0.8, 0.7);
      shade(forestMat.uniforms.uA.value, mixLab(p.top, p.mid, 0.5), 0.6, 0.6);
      shade(forestMat.uniforms.uB.value, mixLab(p.top, p.mid, 0.6), 0.7, 0.6);
      shade(ridgeMat.uniforms.uA.value, snowL, 0.92, 0.75);
      shade(ridgeMat.uniforms.uB.value, mixLab(snowL, p.mid, 0.4), 0.82, 0.7);
      shade(ground.uniforms.uA.value, mixLab(snowL, p.mid, 0.25), 0.86, 0.75);
      shade(ground.uniforms.uB.value, mixLab(p.mid, p.top, 0.35), 0.72, 0.7);
      shade(drift.uniforms.uA.value, mixLab(snowL, p.mid, 0.35), 0.8, 0.7);
      shade(drift.uniforms.uB.value, mixLab(p.mid, p.top, 0.5), 0.62, 0.6);
      const wood: Lab = mixLab(p.top, [0.34, 0.035, 0.04], 0.6);
      shade(woodMat.uniforms.uA.value, wood, 1, 1);
      shade(woodMat.uniforms.uB.value, wood, 0.8, 1);
      shade(logMat.uniforms.uA.value, wood, 0.62, 1);
      logMat.uniforms.uB.value.copy(logMat.uniforms.uA.value);
      shade(roofMat.uniforms.uA.value, mixLab(p.top, wood, 0.5), 0.7, 0.8);
      roofMat.uniforms.uB.value.copy(roofMat.uniforms.uA.value);
      shade(snowMat.uniforms.uA.value, mixLab(snowL, WHITE, 0.3), 1, 0.7);
      shade(snowMat.uniforms.uB.value, snowL, 0.9, 0.7);
      shade(feltMat.uniforms.uA.value, mixLab(snowL, WARM, 0.25), 0.95, 0.7);
      shade(feltMat.uniforms.uB.value, mixLab(snowL, wood, 0.45), 0.72, 0.7);
      shade(darkMat.uniforms.uA.value, mixLab(p.top, p.mid, 0.3), 0.42, 0.55);
      shade(darkMat.uniforms.uB.value, p.top, 0.34, 0.5);

      // тепло в окнах: касание и сборка созвездия разжигают его
      const hearth = skyState.hearth;
      const flick = still ? 1 : 0.92 + 0.08 * Math.sin(c.t * 7.3) * Math.sin(c.t * 2.9);
      warmMat.uniforms.uA.value.set(1, 0.84 + 0.1 * hearth, 0.56 + 0.2 * hearth).multiplyScalar(flick);
      warmMat.uniforms.uB.value.set(1, 0.64, 0.38).multiplyScalar(flick);
      warmMat.uniforms.uY0.value = house.y - house.s * 0.4;
      warmMat.uniforms.uY1.value = house.y;
      lightMat.uniforms.uGlow.value = 6 * (1 + hearth * 0.7);
      const pool = labToRgb(mixLab(p.accent, WARM, 0.5));
      ground.uniforms.uPoolCol.value.set(pool[0], pool[1], pool[2]);
      ground.uniforms.uPoolK.value = 0.45 + 0.35 * hearth;
      ground.uniforms.uOff.value.set(mid.position.x, -mid.position.y);

      const sn = labToRgb(mixLab(WHITE, p.mid, 0.12));
      parts.mat.uniforms.uColA.value.set(sn[0], sn[1], sn[2]);
      const sm = labToRgb(mixLab(p.mid, WHITE, 0.45));
      parts.mat.uniforms.uColC.value.set(sm[0], sm[1], sm[2]);
      parts.mat.uniforms.uSmoke.value.set(smoke.a.x + mid.position.x, smoke.a.y - mid.position.y, smoke.b.x + mid.position.x, smoke.b.y - mid.position.y);

      // небо: лёгкие облака, звёзды, без солнца
      const s = c.sky.u;
      s.uHorizon.value = hz - drop;
      s.uCloud.value = 0.28 * (1 - 0.35 * calm);
      s.uRain.value = 0;
      s.uSunA.value = 0;
      s.uStars.value = 1.05 * (1 - 0.6 * smooth(5.2, 6, T));
    },
    dispose() {
      m.clear();
      [hillMat, forestMat, ridgeMat, woodMat, logMat, roofMat, snowMat, warmMat, feltMat, darkMat, ground, drift, lightMat, lampMat].forEach((x) => x.dispose());
      parts.dispose();
    },
  };
  return world;
}
