// Мир 5. Подо льдом Иртыша: камера уходит в воду. Лучи сквозь лёд, пузыри,
// водоросли, стая рыб. Касание реки и сбор созвездия зовут стаю к себе.

import { DoubleSide, Group, ShaderMaterial, Vector2, Vector3 } from 'three';
import { Builder, shade } from '../geo';
import { CAUSTIC_FRAG, FILL_FRAG, RAYS_FRAG } from '../glsl';
import { createParticles } from '../particles';
import { mixLab, labToRgb, type Lab } from '../palette';
import type { FrameCtx, World } from '../types';
import { sky as skyState } from '../../scene';
import { clamp, motion, rand } from '../../motion';
import { WHITE, ellipsePts, fillMat, meshes, shaderMat } from './kit';

const ICE: Lab = [0.9, -0.04, -0.03];

const WEED_VERT = /* glsl */ `
uniform float uTime, uBot, uSway;
varying vec2 vPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float h = max(0.0, uBot + wp.y);
  wp.x += sin(uTime * 0.9 + wp.x * 0.02 + h * 0.018) * h * 0.11 * uSway;
  vPos = vec2(wp.x, -wp.y);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export function createDeep(common: Record<string, { value: unknown }>): World {
  const group = new Group();
  const back = new Group(), mid = new Group(), front = new Group();
  group.add(back, mid, front);

  const water = fillMat(), iceMat = fillMat(), crackMat = fillMat(), stoneMat = fillMat();
  const rays = shaderMat(RAYS_FRAG, { uRes: common.uRes, uTime: common.uTime, uTop: { value: 0 }, uK: { value: 1 }, uCol: { value: new Vector3(0.7, 1, 0.95) } }, true);
  const sand = shaderMat(CAUSTIC_FRAG, {
    uA: { value: new Vector3() }, uB: { value: new Vector3() }, uLight: { value: new Vector3(0.5, 0.9, 0.85) },
    uY0: { value: 0 }, uY1: { value: 1 }, uTime: common.uTime, uK: { value: 1 }, uOff: { value: new Vector2() },
  });
  const weedU = { uTime: common.uTime, uBot: { value: 0 }, uSway: { value: 1 } };
  const mkWeed = () => new ShaderMaterial({
    uniforms: { ...weedU, uA: { value: new Vector3() }, uB: { value: new Vector3() }, uY0: { value: 0 }, uY1: { value: 1 }, uRim: { value: 0 }, uRimCol: { value: new Vector3() } },
    vertexShader: WEED_VERT, fragmentShader: FILL_FRAG, transparent: true, depthTest: false, depthWrite: false, side: DoubleSide,
  }) as ReturnType<typeof fillMat>;
  const weedFar = mkWeed(), weedNear = mkWeed();
  const partsU = { ...common, uIntro: { value: 1 } };
  const parts = createParticles(partsU, { bubbles: 50, fish: 46 });
  parts.points.renderOrder = 8;
  group.add(parts.points);
  const near = createParticles(partsU, { bubbles: 14 });
  near.points.renderOrder = 20;
  group.add(near.points);

  const m = meshes();
  let W = 0, H = 0;
  let calm = 0;
  let bot = 0;
  const pull = { x: 0, y: 0, k: 0, to: 0 };
  let lastFig = 0, leadAt = -1;

  function weeds(b: Builder, n: number, base: number, hMin: number, hMax: number, wid: number): void {
    for (let i = 0; i < n; i++) {
      const x = rand(-10, W + 10), h = rand(hMin, hMax);
      const pts: [number, number][] = [];
      for (let k = 0; k <= 10; k++) pts.push([x + Math.sin(k * 0.8 + i) * wid * 0.6, base - (h * k) / 10]);
      b.line(pts, wid * rand(0.6, 1.1));
    }
  }

  function build(): void {
    m.clear();
    bot = H * 0.84;
    water.uniforms.uY0.value = 0;
    water.uniforms.uY1.value = H;
    // верх воды волнистый: при нырке и при всплытии виден край поверхности, а не ровный срез
    const topY = (x: number) => -H * 0.16 + Math.sin(x * 0.02) * 7 + Math.sin(x * 0.053 + 1) * 3;
    const top: [number, number][] = [];
    for (let x = -80; x <= W + 80; x += 12) top.push([x, topY(x)]);
    m.add(back, new Builder().under(top, H + 80), water, 0);
    // лёд сверху: неровный край, трещины
    // шапка целиком лежит на льду: светлая кромка проходит ниже строки сохранения
    const iceY = Math.max(H * 0.125, 108);
    const edge: [number, number][] = [];
    for (let x = -80; x <= W + 80; x += 18) edge.push([x, iceY + Math.sin(x * 0.03) * 6 + rand(-5, 5)]);
    const ice = new Builder();
    for (let i = 1; i < edge.length; i++) {
      const [x0, y0] = edge[i - 1], [x1, y1] = edge[i];
      ice.tri(x0, topY(x0), x1, topY(x1), x1, y1).tri(x0, topY(x0), x1, y1, x0, y0);
    }
    iceMat.uniforms.uY0.value = 0;
    iceMat.uniforms.uY1.value = iceY;
    m.add(back, ice, iceMat, 2);
    const cracks = new Builder();
    for (let i = 0; i < 9; i++) {
      let x = rand(0, W), y = rand(0, iceY * 0.8);
      const pts: [number, number][] = [[x, y]];
      for (let k = 0; k < 5; k++) {
        x += rand(-30, 30);
        y = clamp(y + rand(-6, 8), 2, iceY);
        pts.push([x, y]);
      }
      cracks.line(pts, 0.6);
    }
    cracks.line(top, 1.6);
    // светлая кромка: лунный свет собирается на нижнем крае льда
    cracks.line(edge, 1.5);
    crackMat.uniforms.uY0.value = iceY * 0.92;
    crackMat.uniforms.uY1.value = iceY;
    m.add(back, cracks, crackMat, 3);
    rays.uniforms.uTop.value = iceY;
    m.add(back, new Builder().rect(-80, iceY - 4, W + 80, H), rays, 4);
    // дальние водоросли, дно с каустикой, камни, ближние водоросли
    const wf = new Builder();
    weeds(wf, Math.round(W / 26), bot + 6, H * 0.12, H * 0.3, 4);
    weedFar.uniforms.uY0.value = bot - H * 0.3;
    weedFar.uniforms.uY1.value = bot;
    m.add(mid, wf, weedFar, 5);
    const floor: [number, number][] = [];
    for (let x = -80; x <= W + 80; x += 16) floor.push([x, bot + Math.sin(x * 0.012) * H * 0.02]);
    sand.uniforms.uY0.value = bot - H * 0.02;
    sand.uniforms.uY1.value = H;
    m.add(mid, new Builder().under(floor, H + 80), sand, 6);
    const stones = new Builder();
    for (let i = 0; i < Math.round(W / 70); i++) {
      const x = rand(0, W), y = bot + rand(H * 0.02, H * 0.12), r = rand(8, 26);
      stones.fan(x, y, ellipsePts(x, y, r, r * 0.55, Math.PI, Math.PI * 2, 12).concat([[x + r, y]]));
    }
    stoneMat.uniforms.uY0.value = bot;
    stoneMat.uniforms.uY1.value = H;
    m.add(mid, stones, stoneMat, 7);
    const wn = new Builder();
    for (const fx of [0.04, 0.1, 0.9, 0.96]) {
      const pts: [number, number][] = [];
      const h = H * rand(0.35, 0.5), x = W * fx;
      for (let k = 0; k <= 14; k++) pts.push([x + Math.sin(k * 0.7 + fx * 9) * 10, H + 10 - (h * k) / 14]);
      wn.line(pts, rand(6, 10));
    }
    weedNear.uniforms.uY0.value = H * 0.5;
    weedNear.uniforms.uY1.value = H;
    m.add(front, wn, weedNear, 15);
    weedU.uBot.value = -H;
    parts.mat.uniforms.uArea.value.set(W * 0.05, H * 0.22, W * 0.9, H * 0.5);
    near.mat.uniforms.uArea.value.set(0, iceY, W, bot - iceY);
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
      parts.setCount(t >= 2 ? 1 : 0.6);
      near.setCount(t >= 2 ? 1 : 0.5);
    },
    resize(w, h) {
      W = w;
      H = h;
      build();
      pull.x = W / 2;
      pull.y = H * 0.45;
    },
    tap() {
      return 'sky';
    },
    charge(x, y, k) {
      // палец зовёт стаю
      if (k > 0) {
        pull.x = x;
        pull.y = y;
      }
      pull.to = k > 0 ? 0.85 : 0;
    },
    frame(c: FrameCtx) {
      const p = c.pal;
      const still = motion.reduced;
      const k = still ? 0 : 1 - calm;
      // вода приходит снизу и заполняет экран: камера ныряет
      const drop = -(1 - c.rise) * H * 0.2 - c.away * H * 1.25;
      back.position.set(c.tiltX * 3 * k, drop - c.tiltY * 1.5 * k, 0);
      mid.position.set(c.tiltX * 7 * k, drop - c.tiltY * 3 * k, 0);
      front.position.set(c.tiltX * 14 * k, drop * 1.1 - c.tiltY * 6 * k, 0);
      partsU.uIntro.value = skyState.intro * (1 - c.away);
      parts.points.position.y = drop;
      near.points.position.y = drop * 1.1;

      const deep: Lab = mixLab(p.top, p.mid, 0.5);
      shade(water.uniforms.uA.value, mixLab(p.trans, p.hor, 0.35), 0.85, 0.9);
      shade(water.uniforms.uB.value, deep, 0.6, 0.9);
      // ночной лёд тёмный в толще: на нём лежит шапка, светлый текст должен читаться
      shade(iceMat.uniforms.uA.value, mixLab(ICE, p.trans, 0.35), 0.33, 1.1);
      shade(iceMat.uniforms.uB.value, mixLab(ICE, p.hor, 0.5), 0.5, 1.2);
      shade(crackMat.uniforms.uA.value, mixLab(ICE, p.hor, 0.4), 0.52, 0.9);
      shade(crackMat.uniforms.uB.value, mixLab(ICE, WHITE, 0.6), 0.96, 0.6);
      const rc = labToRgb(mixLab(p.accent, WHITE, 0.3));
      rays.uniforms.uCol.value.set(rc[0], rc[1], rc[2]);
      rays.uniforms.uK.value = 0.8 * (1 - 0.4 * calm);
      shade(sand.uniforms.uA.value, mixLab(p.trans, p.hor, 0.3), 0.62, 0.7);
      shade(sand.uniforms.uB.value, deep, 0.45, 0.7);
      const lc = labToRgb(mixLab(p.accent, WHITE, 0.2));
      sand.uniforms.uLight.value.set(lc[0] * 0.5, lc[1] * 0.5, lc[2] * 0.5);
      sand.uniforms.uOff.value.set(mid.position.x, -mid.position.y);
      shade(stoneMat.uniforms.uA.value, deep, 0.5, 0.6);
      shade(stoneMat.uniforms.uB.value, p.top, 0.4, 0.6);
      shade(weedFar.uniforms.uA.value, mixLab(p.trans, [0.5, -0.08, 0.04], 0.5), 0.6, 0.8);
      shade(weedFar.uniforms.uB.value, deep, 0.5, 0.7);
      shade(weedNear.uniforms.uA.value, mixLab(p.mid, [0.36, -0.08, 0.03], 0.5), 0.6, 0.8);
      shade(weedNear.uniforms.uB.value, p.top, 0.3, 0.6);
      weedU.uSway.value = 1 - 0.5 * calm;

      // стая: созвездие ведёт её вверх, палец зовёт к себе
      if (skyState.figure === 4 && skyState.figureAt !== lastFig) {
        lastFig = skyState.figureAt;
        leadAt = c.t;
      }
      const lead = leadAt >= 0 && c.t - leadAt < 5 ? Math.sin(((c.t - leadAt) / 5) * Math.PI) : 0;
      const target = Math.max(pull.to, lead * 0.8);
      pull.k += (target - pull.k) * (1 - Math.exp(-c.dt * 2.5));
      const tx = lead > pull.to ? W * 0.5 : pull.x, ty = lead > pull.to ? H * 0.3 : pull.y;
      parts.mat.uniforms.uSchool.value.set(tx, ty + drop * 0, pull.k);
      const fc = labToRgb(mixLab(p.accent, WHITE, 0.25 + 0.4 * lead));
      parts.mat.uniforms.uColA.value.set(fc[0], fc[1], fc[2]);
      const bc = labToRgb(mixLab(p.accent, WHITE, 0.5));
      parts.mat.uniforms.uColC.value.set(bc[0], bc[1], bc[2]);
      near.mat.uniforms.uColC.value.set(bc[0], bc[1], bc[2]);

      const sk = c.sky.u;
      sk.uHorizon.value = H * 0.6 - drop;
      sk.uCloud.value = 0;
      sk.uRain.value = 0;
      sk.uSunA.value = 0;
      sk.uStars.value = 0.6;
    },
    dispose() {
      m.clear();
      [water, iceMat, crackMat, stoneMat, rays, sand, weedFar, weedNear].forEach((x) => x.dispose());
      parts.dispose();
      near.dispose();
    },
  };
  return world;
}
