// Мир 3. Большой дастархан: низкий стол под открытым небом, самовар, пиалы,
// гирлянды, костёр с искрами. Тайна: касание самовара или костра, и огонь вспыхивает.

import { DoubleSide, Group, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { Builder, lightMaterial, lights, shade, type LightSpec } from '../geo';
import { CLOTH_FRAG, VERT } from '../glsl';
import { createParticles } from '../particles';
import { mixLab, labToRgb, type Lab } from '../palette';
import type { FrameCtx, World } from '../types';
import { sky as skyState } from '../../scene';
import { clamp, motion, rand } from '../../motion';
import { WHITE, WARM, ellipsePts, fillMat, fireMat, groundMat, meshes, setPools, smooth } from './kit';

export function createFeast(common: Record<string, { value: unknown }>): World {
  const group = new Group();
  const far = new Group(), mid = new Group(), front = new Group();
  group.add(far, mid, front);

  const hillMat = fillMat(), hill2Mat = fillMat(), poleMat = fillMat(), brassMat = fillMat(), cupMat = fillMat(), cushMat = fillMat(), cush2Mat = fillMat(), logMat = fillMat(), grassMat = fillMat(), tableMat = fillMat();
  const ground = groundMat(common);
  const fire = fireMat(common);
  const clothMat = new ShaderMaterial({
    uniforms: { uA: { value: new Vector3() }, uB: { value: new Vector3() }, uGold: { value: new Vector3(1, 0.78, 0.4) }, uBox: { value: new Vector4() }, uFire: { value: 1 }, uFirePos: { value: new Vector2() } },
    vertexShader: VERT, fragmentShader: CLOTH_FRAG, transparent: true, depthTest: false, depthWrite: false, side: DoubleSide,
  });
  const bulbMat = lightMaterial({ ...common, uRun: { value: -1 } });
  const glowMat = lightMaterial({ ...common, uRun: { value: -1 } });
  glowMat.uniforms.uGlow.value = 10;
  const partsU = { ...common, uIntro: { value: 1 } };
  const parts = createParticles(partsU, { embers: 90, steam: 50 });
  parts.points.renderOrder = 14;
  group.add(parts.points);

  const m = meshes();
  let W = 0, H = 0, hz = 0;
  let calm = 0;
  let samovar = { x: 0, y: 0, s: 0 }, camp = { x: 0, y: 0, s: 0 };
  const steamA = new Vector2(), steamB = new Vector2();

  function build(): void {
    m.clear();
    const portrait = H > W * 1.1;
    hz = Math.round(H * (portrait ? 0.6 : 0.62));
    const sH = clamp(H / 800, 0.8, 1.3);

    // степь до горизонта, вдали огоньки юрт
    const hills: [number, number][] = [], hills2: [number, number][] = [];
    for (let x = -80; x <= W + 80; x += 12) {
      const u = x / Math.max(W, 360);
      hills.push([x, hz - H * (0.02 + 0.016 * Math.sin(u * 2.1 + 1.1) + 0.006 * Math.sin(u * 8.3))]);
      hills2.push([x, hz + H * (0.01 - 0.01 * Math.sin(u * 3.1 + 0.4))]);
    }
    hillMat.uniforms.uY0.value = hz - H * 0.05;
    hillMat.uniforms.uY1.value = hz;
    m.add(far, new Builder().under(hills, hz + H * 0.07), hillMat, 0);
    hill2Mat.uniforms.uY0.value = hz;
    hill2Mat.uniforms.uY1.value = hz + H * 0.05;
    const farL: LightSpec[] = [];
    for (let i = 0; i < 5; i++) farL.push({ x: rand(0.05, 0.95) * W, y: hz - H * rand(0.004, 0.012), color: [1, 0.78, 0.5], size: 1.5, kind: 2, ap: Math.random() });
    const fp = lights(farL, bulbMat);
    fp.renderOrder = 2;
    far.add(fp);
    m.track(fp as never);

    ground.uniforms.uY0.value = hz;
    ground.uniforms.uY1.value = H;
    ground.uniforms.uGlit.value = 0;
    m.add(mid, new Builder().under(hills2, H + 80), ground, 3);

    // гирлянды между шестами
    const poles = portrait ? [0.02, 0.5, 0.98] : [0.04, 0.37, 0.7, 0.98];
    const top = hz - H * (portrait ? 0.2 : 0.24);
    const pb = new Builder();
    const bulbs: LightSpec[] = [];
    const tints: [number, number, number][] = [[1, 0.84, 0.5], [1, 0.62, 0.48], [1, 0.9, 0.66], [0.98, 0.7, 0.8]];
    poles.forEach((px) => pb.seg(px * W, hz + H * 0.13, px * W, top - 6, 2.4 * sH));
    for (let i = 1; i < poles.length; i++) {
      const x0 = poles[i - 1] * W, x1 = poles[i] * W;
      const sag = H * 0.06;
      const pts: [number, number][] = [];
      for (let k = 0; k <= 30; k++) {
        const u = k / 30;
        pts.push([x0 + (x1 - x0) * u, top + Math.sin(Math.PI * u) * sag]);
      }
      pb.line(pts, 1);
      for (let k = 1; k < 14; k++) {
        const u = k / 14;
        bulbs.push({ x: x0 + (x1 - x0) * u, y: top + Math.sin(Math.PI * u) * sag + 3, color: tints[(k + i) % 4], size: 2.4, kind: 1, k: (poles[i - 1] + (poles[i] - poles[i - 1]) * u), ap: u });
      }
    }
    poleMat.uniforms.uY0.value = top;
    poleMat.uniforms.uY1.value = hz + H * 0.13;
    m.add(mid, pb, poleMat, 4);
    const bp = lights(bulbs, bulbMat);
    bp.renderOrder = 5;
    mid.add(bp);
    m.track(bp as never);

    // дастархан: низкий стол, скатерть с каймой, подушки вокруг
    const tx0 = W * (portrait ? 0.06 : 0.2), tx1 = W * (portrait ? 0.94 : 0.8);
    const ty = hz + H * (portrait ? 0.16 : 0.15), td = H * 0.07;
    const inset = (tx1 - tx0) * 0.06;
    const cush = new Builder(), cush2 = new Builder();
    for (let i = 0; i < 6; i++) {
      const x = tx0 + inset + ((tx1 - tx0 - inset * 2) * (i + 0.5)) / 6;
      (i % 2 ? cush : cush2).fan(x, ty - 3, ellipsePts(x, ty - 3, (tx1 - tx0) * 0.055, H * 0.014, 0, Math.PI * 2, 16));
    }
    cushMat.uniforms.uY0.value = ty - 10;
    cushMat.uniforms.uY1.value = ty + 6;
    cush2Mat.uniforms.uY0.value = ty - 10;
    cush2Mat.uniforms.uY1.value = ty + 6;
    m.add(mid, cush, cushMat, 5);
    m.add(mid, cush2, cush2Mat, 5);
    const legs = new Builder().rect(tx0 + 10, ty + td, tx0 + 18, ty + td + H * 0.02).rect(tx1 - 18, ty + td, tx1 - 10, ty + td + H * 0.02);
    legs.tri(tx0, ty + td, tx1, ty + td, tx1 - 4, ty + td + 6).tri(tx0, ty + td, tx1 - 4, ty + td + 6, tx0 + 4, ty + td + 6);
    tableMat.uniforms.uY0.value = ty;
    tableMat.uniforms.uY1.value = ty + td + 10;
    m.add(mid, legs, tableMat, 6);
    const cloth = new Builder().tri(tx0 + inset, ty, tx1 - inset, ty, tx1, ty + td).tri(tx0 + inset, ty, tx1, ty + td, tx0, ty + td);
    clothMat.uniforms.uBox.value.set(tx0, ty, tx1, ty + td);
    m.add(mid, cloth, clothMat, 7);

    // самовар и пиалы
    const s = clamp(H * 0.12, 54, 110);
    samovar = { x: tx0 + (tx1 - tx0) * 0.38, y: ty + td * 0.45, s };
    const sx = samovar.x, sy = samovar.y;
    const sv = new Builder();
    sv.rect(sx - s * 0.18, sy - s * 0.08, sx + s * 0.18, sy);
    sv.fan(sx, sy - s * 0.4, ellipsePts(sx, sy - s * 0.38, s * 0.27, s * 0.32, 0, Math.PI * 2, 24));
    sv.rect(sx - s * 0.12, sy - s * 0.8, sx + s * 0.12, sy - s * 0.66);
    sv.fan(sx, sy - s * 0.84, ellipsePts(sx, sy - s * 0.84, s * 0.09, s * 0.05, 0, Math.PI * 2, 12));
    sv.seg(sx + s * 0.26, sy - s * 0.28, sx + s * 0.42, sy - s * 0.22, s * 0.05);
    sv.line(ellipsePts(sx - s * 0.3, sy - s * 0.48, s * 0.07, s * 0.09, Math.PI * 0.5, Math.PI * 1.5, 8), s * 0.035);
    sv.line(ellipsePts(sx + s * 0.3, sy - s * 0.48, s * 0.07, s * 0.09, -Math.PI * 0.5, Math.PI * 0.5, 8), s * 0.035);
    brassMat.uniforms.uY0.value = sy - s * 0.85;
    brassMat.uniforms.uY1.value = sy;
    m.add(mid, sv, brassMat, 9);
    steamA.set(sx, sy - s * 0.9);
    const cups = new Builder();
    const cupX = [0.12, 0.24, 0.56, 0.68, 0.82];
    cupX.forEach((u, i) => {
      const x = tx0 + (tx1 - tx0) * u, y = ty + td * (0.35 + 0.25 * (i % 2));
      const r = s * 0.12;
      cups.fan(x, y - r * 0.4, ellipsePts(x, y - r * 0.6, r, r * 0.8, 0, Math.PI, 10).concat([[x - r, y - r * 0.6]]));
      if (i === 3) steamB.set(x, y - r);
    });
    // хлеб и фрукты
    for (const u of [0.46, 0.92]) {
      const x = tx0 + (tx1 - tx0) * u, y = ty + td * 0.45;
      cups.fan(x, y, ellipsePts(x, y, s * 0.16, s * 0.05, 0, Math.PI * 2, 14));
    }
    cupMat.uniforms.uY0.value = ty;
    cupMat.uniforms.uY1.value = ty + td;
    m.add(mid, cups, cupMat, 9);
    const sl: LightSpec[] = [
      { x: sx - s * 0.1, y: sy - s * 0.5, color: [1, 0.9, 0.7], size: 2.4, kind: 2, ap: 0.4 },
      { x: sx + s * 0.12, y: sy - s * 0.3, color: [1, 0.84, 0.6], size: 1.8, kind: 2, ap: 0.4 },
    ];
    const sp = lights(sl, glowMat);
    sp.renderOrder = 10;
    mid.add(sp);
    m.track(sp as never);

    // костёр сбоку, искры летят вверх
    camp = { x: W * (portrait ? 0.16 : 0.1), y: hz + H * (portrait ? 0.3 : 0.29), s: clamp(H * 0.09, 44, 90) };
    const cx = camp.x, cy = camp.y, cs = camp.s;
    const logs = new Builder();
    logs.seg(cx - cs * 0.55, cy + 2, cx + cs * 0.45, cy - cs * 0.14, cs * 0.12).seg(cx + cs * 0.55, cy + 2, cx - cs * 0.45, cy - cs * 0.14, cs * 0.12);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      logs.fan(cx + Math.cos(a) * cs * 0.7, cy + Math.sin(a) * cs * 0.16 + 2, ellipsePts(cx + Math.cos(a) * cs * 0.7, cy + Math.sin(a) * cs * 0.16 + 2, cs * 0.1, cs * 0.07, 0, Math.PI * 2, 8));
    }
    logMat.uniforms.uY0.value = cy - cs * 0.2;
    logMat.uniforms.uY1.value = cy + cs * 0.2;
    m.add(front, logs, logMat, 15);
    fire.uniforms.uBox.value.set(cx - cs * 0.45, cy - cs * 1.25, cx + cs * 0.45, cy + 2);
    m.add(front, new Builder().rect(cx - cs * 0.45, cy - cs * 1.25, cx + cs * 0.45, cy + 2), fire, 16);
    const cl = lights([{ x: cx, y: cy - cs * 0.3, color: [1, 0.6, 0.3], size: cs * 0.5, kind: 2, ap: 0.1 }], glowMat);
    cl.renderOrder = 17;
    front.add(cl);
    m.track(cl as never);
    setPools(ground, [[cx, cy, cs * 4.2], [samovar.x, ty + td, (tx1 - tx0) * 0.35]]);
    clothMat.uniforms.uFirePos.value.set(cx, cy);

    // трава у края кадра
    const grass = new Builder();
    for (let x = -10; x < W + 10; x += rand(3, 7)) {
      const h = rand(10, 34) * sH * (0.6 + 0.4 * Math.sin(x * 0.02));
      grass.tri(x - 2, H + 2, x + 2, H + 2, x + rand(-6, 6), H - h);
    }
    grassMat.uniforms.uY0.value = H - 40;
    grassMat.uniforms.uY1.value = H;
    m.add(front, grass, grassMat, 18);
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
      const near = (o: { x: number; y: number; s: number }, g: Group, up: number) =>
        Math.abs(x - o.x - g.position.x) < o.s * 0.6 && y < o.y - g.position.y + 12 && y > o.y - g.position.y - o.s * up;
      return near(samovar, mid, 1) || near(camp, front, 1.4) ? 'yurt' : 'sky';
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
      partsU.uIntro.value = skyState.intro * (1 - c.away);

      const dusk: Lab = mixLab(p.mid, p.trans, 0.4);
      shade(hillMat.uniforms.uA.value, dusk, 0.6, 0.7);
      shade(hillMat.uniforms.uB.value, mixLab(p.top, p.mid, 0.6), 0.55, 0.7);
      shade(hill2Mat.uniforms.uA.value, mixLab(p.top, p.mid, 0.5), 0.5, 0.7);
      shade(hill2Mat.uniforms.uB.value, p.top, 0.5, 0.6);
      shade(ground.uniforms.uA.value, mixLab(mixLab(p.top, p.mid, 0.6), WARM, 0.12), 0.72, 0.8);
      shade(ground.uniforms.uB.value, mixLab(p.top, p.mid, 0.3), 0.5, 0.7);
      shade(poleMat.uniforms.uA.value, p.top, 0.4, 0.5);
      poleMat.uniforms.uB.value.copy(poleMat.uniforms.uA.value);
      const fireK = skyState.hearth;
      const flick = still ? 1 : 0.9 + 0.1 * Math.sin(c.t * 11) * Math.sin(c.t * 4.3);
      shade(clothMat.uniforms.uA.value, mixLab(p.trans, [0.45, 0.16, 0.06], 0.55), 0.95 * flick, 1);
      shade(clothMat.uniforms.uB.value, mixLab(p.top, [0.38, 0.12, 0.05], 0.6), 0.85, 1);
      clothMat.uniforms.uFire.value = (1 + fireK) * flick;
      shade(tableMat.uniforms.uA.value, mixLab(p.top, WARM, 0.25), 0.55, 0.7);
      shade(tableMat.uniforms.uB.value, p.top, 0.45, 0.6);
      brassMat.uniforms.uA.value.set(1, 0.82, 0.5).multiplyScalar(0.9 * flick);
      brassMat.uniforms.uB.value.set(0.62, 0.36, 0.2);
      const china = labToRgb(mixLab(WHITE, p.mid, 0.25));
      cupMat.uniforms.uA.value.set(china[0], china[1], china[2]);
      cupMat.uniforms.uB.value.set(china[0] * 0.8, china[1] * 0.78, china[2] * 0.85);
      shade(cushMat.uniforms.uA.value, mixLab(p.trans, p.hor, 0.4), 0.85, 0.9);
      shade(cushMat.uniforms.uB.value, p.trans, 0.6, 0.9);
      shade(cush2Mat.uniforms.uA.value, mixLab(p.mid, p.accent, 0.3), 0.8, 0.9);
      shade(cush2Mat.uniforms.uB.value, p.mid, 0.6, 0.9);
      logMat.uniforms.uA.value.set(0.36, 0.2, 0.14);
      logMat.uniforms.uB.value.set(0.16, 0.08, 0.08);
      shade(grassMat.uniforms.uA.value, p.top, 0.4, 0.5);
      shade(grassMat.uniforms.uB.value, p.top, 0.3, 0.5);
      const pool = labToRgb(mixLab(p.accent, WARM, 0.4));
      ground.uniforms.uPoolCol.value.set(pool[0], pool[1] * 0.85, pool[2] * 0.7);
      ground.uniforms.uPoolK.value = (0.55 + 0.4 * fireK) * flick;
      ground.uniforms.uOff.value.set(front.position.x, -front.position.y);
      fire.uniforms.uBoost.value = fireK;
      glowMat.uniforms.uGlow.value = 10 * (1 + fireK * 0.6);
      // огни гирлянд бегут волной, когда чашка созвездия наполняется
      bulbMat.uniforms.uRun.value = skyState.bridgeRun;

      parts.mat.uniforms.uFire.value.set(camp.x + front.position.x, camp.y - camp.s * 0.4 - front.position.y);
      parts.mat.uniforms.uSteam.value.set(steamA.x + mid.position.x, steamA.y - mid.position.y, steamB.x + mid.position.x, steamB.y - mid.position.y);
      parts.mat.uniforms.uColB.value.set(1, 0.72, 0.36);
      const st = labToRgb(mixLab(WHITE, p.trans, 0.2));
      parts.mat.uniforms.uColC.value.set(st[0], st[1], st[2]);

      // небо: тёплые сумерки, солнце только что село
      const s = c.sky.u;
      s.uHorizon.value = hz - drop;
      s.uCloud.value = 0.22 * (1 - 0.35 * calm);
      s.uRain.value = 0;
      s.uSunA.value = 0.55;
      s.uSun.value.set(W * 0.72, hz - drop + H * 0.012);
      s.uStars.value = 0.9 * (1 - 0.6 * smooth(5.2, 6, T));
    },
    dispose() {
      m.clear();
      [hillMat, hill2Mat, poleMat, brassMat, cupMat, cushMat, cush2Mat, logMat, grassMat, tableMat, ground, fire, clothMat, bulbMat, glowMat].forEach((x) => x.dispose());
      parts.dispose();
    },
  };
  return world;
}
