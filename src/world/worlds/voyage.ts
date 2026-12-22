// Мир 6. Небесная река: парусник плывёт по Млечному Пути, звёздная пена у бортов,
// восток понемногу светлеет. Собранное созвездие наполняет парус, и корабль отрывается.

import { Group, Mesh, Vector3, Vector4 } from 'three';
import { Builder, lightMaterial, lights, shade } from '../geo';
import { RIVER_FRAG } from '../glsl';
import { createParticles } from '../particles';
import { mixLab, labToRgb, type Lab } from '../palette';
import type { FrameCtx, World } from '../types';
import { sky as skyState } from '../../scene';
import { clamp, motion } from '../../motion';
import { WHITE, WARM, fillMat, meshes, shaderMat, smooth } from './kit';

const SAIL: Lab = [0.95, 0.01, 0.04];

export function createVoyage(common: Record<string, { value: unknown }>): World {
  const group = new Group();
  const back = new Group(), ship = new Group(), front = new Group();
  group.add(back, ship, front);

  const river = shaderMat(RIVER_FRAG, {
    uRes: common.uRes, uTime: common.uTime, uRiver: { value: new Vector4() }, uK: { value: 1 },
    uA: { value: new Vector3() }, uB: { value: new Vector3() }, uC: { value: new Vector3() },
  }, true);
  const hillMat = fillMat(), hullMat = fillMat(), sailMat = fillMat(), mastMat = fillMat();
  const lampMat = lightMaterial({ ...common, uRun: { value: -1 } });
  lampMat.uniforms.uGlow.value = 8;
  const partsU = { ...common, uIntro: { value: 1 } };
  const parts = createParticles(partsU, { foam: 180 });
  parts.points.renderOrder = 6;
  group.add(parts.points);

  const m = meshes();
  let W = 0, H = 0, hz = 0;
  let calm = 0;
  let s = 60;
  let sx = 0;
  let sail: Mesh, jib: Mesh;
  const R = new Vector4();
  let lastFig = 0, liftAt = -1;
  let yield_ = 0, yieldTo = 0;
  const riverY = (x: number) => R.x - x * R.y + Math.sin(x * R.z + R.w) * 30;

  function build(): void {
    m.clear();
    const portrait = H > W * 1.1;
    hz = Math.round(H * 0.86);
    R.set(H * (portrait ? 0.74 : 0.66), (H * (portrait ? 0.3 : 0.42)) / Math.max(W, 1), 0.006, 1.2);
    river.uniforms.uRiver.value.copy(R);
    parts.mat.uniforms.uRiver.value.copy(R);
    // полоса выше экрана: в перелёте мир сдвигается, и край не должен входить в кадр
    m.add(back, new Builder().rect(-80, -80 - H * 0.6, W + 80, H + 80), river, 1);
    // дальние холмы на краю, восток справа светлеет
    const hills: [number, number][] = [];
    for (let x = -80; x <= W + 80; x += 14) hills.push([x, hz - H * (0.02 + 0.02 * Math.sin(x * 0.006 + 1) + 0.01 * Math.sin(x * 0.02))]);
    hillMat.uniforms.uY0.value = hz - H * 0.05;
    hillMat.uniforms.uY1.value = H;
    m.add(front, new Builder().under(hills, H + 80), hillMat, 20);

    // парусник: корпус, мачта, грот и кливер; низ корпуса у нуля
    s = clamp(Math.min(W, H) * (portrait ? 0.15 : 0.2), 48, 150);
    sx = W * (portrait ? 0.3 : 0.4);
    const hull = new Builder();
    hull.tri(-s * 0.62, -s * 0.16, s * 0.7, -s * 0.18, s * 0.42, 0).tri(-s * 0.62, -s * 0.16, s * 0.42, 0, -s * 0.44, 0);
    hull.rect(-s * 0.6, -s * 0.22, s * 0.66, -s * 0.16);
    hullMat.uniforms.uY0.value = -s * 0.22;
    hullMat.uniforms.uY1.value = 0;
    m.add(ship, hull, hullMat, 12);
    const mast = new Builder().rect(-s * 0.02, -s * 1.25, s * 0.02, -s * 0.2).seg(0, -s * 1.22, s * 0.68, -s * 0.2, 1).seg(0, -s * 1.25, s * 0.06, -s * 1.38, 2);
    m.add(ship, mast, mastMat, 11);
    const main = new Builder();
    // грот: дуга, «пузо» паруса задаётся масштабом по x
    const pts: [number, number][] = [];
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      pts.push([Math.sin(u * Math.PI) * s * 0.16 + u * 0, -s * 1.15 + u * s * 0.88]);
    }
    main.fan(0, -s * 0.27, [[0, -s * 1.15], ...pts.map(([x, y]) => [x - s * 0.04 + (y + s * 1.15) / (s * 0.88) * s * 0.55, y] as [number, number])]);
    sail = m.add(ship, main, sailMat, 10);
    const jb = new Builder().tri(s * 0.04, -s * 1.12, s * 0.04, -s * 0.3, s * 0.6, -s * 0.26);
    jb.tri(-s * 0.04, -s * 1.1, -s * 0.04, -s * 0.32, -s * 0.48, -s * 0.3);
    jib = m.add(ship, jb, sailMat, 10);
    const lamp = lights([{ x: -s * 0.56, y: -s * 0.3, color: [1, 0.82, 0.5], size: 3, kind: 2, ap: 0 }, { x: s * 0.06, y: -s * 1.38, color: [1, 0.95, 0.8], size: 1.8, kind: 2, ap: 0 }], lampMat);
    lamp.renderOrder = 13;
    ship.add(lamp);
    m.track(lamp as never);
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
    charge(_x, _y, k) {
      yieldTo = k < 0 ? 1 : 0;
    },
    tap(x, y) {
      return Math.abs(x - ship.position.x) < s * 0.7 && y < -ship.position.y + 6 && y > -ship.position.y - s * 1.4 ? 'yurt' : 'sky';
    },
    frame(c: FrameCtx) {
      const p = c.pal;
      const still = motion.reduced;
      const k = still ? 0 : 1 - calm;
      const drop = -(1 - c.rise) * H * 0.25 - c.away * H * 0.72;
      back.position.set(c.tiltX * 3 * k, drop * 0.6 - c.tiltY * 1.5 * k, 0);
      front.position.set(c.tiltX * 14 * k, drop * 1.15 - c.tiltY * 6 * k, 0);
      partsU.uIntro.value = skyState.intro * (1 - c.away);
      parts.points.position.y = drop * 0.6;

      // река и пена
      const dawn = smooth(5, 6, c.skyT);
      const ra = labToRgb(mixLab(p.mid, WHITE, 0.45));
      const rb = labToRgb(mixLab(p.trans, p.hor, 0.5));
      const rcol = labToRgb(mixLab(p.accent, WHITE, 0.3));
      river.uniforms.uA.value.set(ra[0], ra[1], ra[2]);
      river.uniforms.uB.value.set(rb[0], rb[1], rb[2]);
      river.uniforms.uC.value.set(rcol[0], rcol[1], rcol[2]);
      river.uniforms.uK.value = (0.75 - 0.25 * dawn) * (1 - 0.3 * calm);
      parts.mat.uniforms.uColA.value.set(1, 0.97, 0.92);
      parts.mat.uniforms.uColB.value.set(rcol[0], rcol[1], rcol[2]);
      shade(hillMat.uniforms.uA.value, mixLab(p.top, p.mid, 0.4), 0.42, 0.6);
      shade(hillMat.uniforms.uB.value, p.top, 0.3, 0.6);

      // корабль покачивается на реке; по сигналу парус наполняется и корабль поднимается
      if (skyState.figure === 5 && skyState.figureAt !== lastFig) {
        lastFig = skyState.figureAt;
        liftAt = c.t;
      }
      const lt = liftAt >= 0 && !still ? c.t - liftAt : 99;
      const lift = lt < 7 ? Math.sin(clamp(lt / 7) * Math.PI) : 0;
      const fill = Math.max(0.55 + 0.1 * Math.sin(c.t * 0.7), smooth(0, 1, Math.min(lt, 7 - lt)) * 1.1);
      const x = sx + (still ? 0 : Math.sin(c.t * 0.13) * W * 0.03);
      const y = riverY(x) + s * 0.08;
      ship.position.set(x + c.tiltX * 9 * k, -(y - lift * H * 0.12) + drop - c.tiltY * 3 * k, 0);
      ship.rotation.z = still ? 0 : Math.sin(c.t * 0.9) * 0.035 + Math.atan(R.y) * 0.6;
      yield_ += (yieldTo - yield_) * (1 - Math.exp(-c.dt * 3));
      ship.visible = yield_ < 0.98;
      ship.scale.setScalar(1 - 0.6 * yield_);
      ship.position.y -= yield_ * H * 0.2;
      sail.scale.set(0.6 + 0.55 * fill, 1, 1);
      jib.scale.set(0.7 + 0.4 * fill, 1, 1);
      const hullL: Lab = mixLab(p.top, [0.4, 0.05, 0.06], 0.6);
      shade(hullMat.uniforms.uA.value, hullL, 0.8, 1);
      shade(hullMat.uniforms.uB.value, hullL, 0.55, 1);
      shade(mastMat.uniforms.uA.value, hullL, 0.6, 1);
      mastMat.uniforms.uB.value.copy(mastMat.uniforms.uA.value);
      const sailL = mixLab(mixLab(SAIL, p.hor, 0.18), WARM, 0.1 * lift);
      shade(sailMat.uniforms.uA.value, sailL, 0.95, 0.8);
      shade(sailMat.uniforms.uB.value, mixLab(sailL, p.mid, 0.35), 0.8, 0.8);
      sailMat.uniforms.uY0.value = -s * 1.2;
      sailMat.uniforms.uY1.value = -s * 0.2;

      // небо: звёзды ярче, восток справа светлеет
      const sk = c.sky.u;
      sk.uHorizon.value = hz - drop;
      sk.uCloud.value = 0.06;
      sk.uRain.value = 0;
      sk.uSunA.value = 0.25 + 0.5 * dawn;
      sk.uSun.value.set(W * 0.92, hz - drop + H * 0.06);
      sk.uStars.value = 1.25 * (1 - 0.7 * dawn);
    },
    dispose() {
      m.clear();
      [river, hillMat, hullMat, sailMat, mastMat, lampMat].forEach((x) => x.dispose());
      parts.dispose();
    },
  };
  return world;
}
