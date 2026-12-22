// Общие детали миров: материалы-заливки, земля, сборка и уборка сеток.

import { AdditiveBlending, DoubleSide, Group, Mesh, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { Builder } from '../geo';
import { FILL_FRAG, FIRE_FRAG, GROUND_FRAG, VERT } from '../glsl';
import { clamp } from '../../motion';
import type { Lab } from '../palette';

export type U<T> = { value: T };
export type FillMat = ShaderMaterial & { uniforms: { uA: U<Vector3>; uB: U<Vector3>; uY0: U<number>; uY1: U<number> } };

export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Почти белый в OKLab: к нему тянутся снег и свет. */
export const WHITE: Lab = [0.97, 0, 0];
export const WARM: Lab = [0.8, 0.05, 0.09];

const flat = { transparent: true, depthTest: false, depthWrite: false, side: DoubleSide } as const;

export function fillMat(): FillMat {
  return new ShaderMaterial({
    uniforms: { uA: { value: new Vector3() }, uB: { value: new Vector3() }, uY0: { value: 0 }, uY1: { value: 1 }, uRim: { value: 0 }, uRimCol: { value: new Vector3() } },
    vertexShader: VERT,
    fragmentShader: FILL_FRAG,
    ...flat,
  }) as FillMat;
}

export type GroundMat = FillMat & { uniforms: { uPoolCol: U<Vector3>; uN: U<number>; uGlit: U<number>; uPoolK: U<number>; uOff: U<Vector2>; uPx: U<number[]>; uPy: U<number[]>; uPr: U<number[]> } };

export function groundMat(common: Record<string, U<unknown>>): GroundMat {
  return new ShaderMaterial({
    uniforms: {
      uTime: common.uTime,
      uA: { value: new Vector3() }, uB: { value: new Vector3() }, uPoolCol: { value: new Vector3(1, 0.75, 0.45) },
      uY0: { value: 0 }, uY1: { value: 1 }, uN: { value: 0 }, uGlit: { value: 0 }, uPoolK: { value: 1 },
      uOff: { value: new Vector2() }, uPx: { value: new Array(8).fill(0) }, uPy: { value: new Array(8).fill(0) }, uPr: { value: new Array(8).fill(1) },
    },
    vertexShader: VERT,
    fragmentShader: GROUND_FRAG,
    ...flat,
  }) as GroundMat;
}

export function setPools(m: GroundMat, pools: [number, number, number][]): void {
  const p = pools.slice(0, 8);
  m.uniforms.uN.value = p.length;
  m.uniforms.uPx.value = [...p.map((q) => q[0]), ...new Array(8 - p.length).fill(0)];
  m.uniforms.uPy.value = [...p.map((q) => q[1]), ...new Array(8 - p.length).fill(0)];
  m.uniforms.uPr.value = [...p.map((q) => q[2]), ...new Array(8 - p.length).fill(1)];
}

export type FireMat = ShaderMaterial & { uniforms: { uBox: U<Vector4>; uBoost: U<number> } };

export function fireMat(common: Record<string, U<unknown>>): FireMat {
  return new ShaderMaterial({
    uniforms: { uTime: common.uTime, uBox: { value: new Vector4() }, uBoost: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: FIRE_FRAG,
    ...flat,
    blending: AdditiveBlending,
  }) as FireMat;
}

/** Материал по своему фрагментному шейдеру; additive: складывается светом. */
export function shaderMat<T extends Record<string, U<unknown>>>(frag: string, uniforms: T, additive = false): ShaderMaterial & { uniforms: T } {
  return new ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: frag,
    ...flat,
    ...(additive ? { blending: AdditiveBlending } : {}),
  }) as ShaderMaterial & { uniforms: T };
}

/** Сетки мира: собрать заново при смене размера, убрать без утечек. */
export function meshes() {
  const list: Mesh[] = [];
  return {
    add(parent: Group, b: Builder | Mesh, mat?: ShaderMaterial, order = 0): Mesh {
      const m = b instanceof Mesh ? b : new Mesh(b.build(), mat);
      m.frustumCulled = false;
      m.renderOrder = order;
      parent.add(m);
      list.push(m);
      return m;
    },
    track(o: Mesh): void {
      list.push(o);
    },
    clear(): void {
      for (const m of list) {
        m.removeFromParent();
        m.geometry.dispose();
      }
      list.length = 0;
    },
  };
}

/** Ель: ярусы треугольников; снег лежит на каждом ярусе. */
export function fir(dark: Builder, snow: Builder | null, x: number, base: number, h: number): void {
  const tiers = 4;
  dark.rect(x - h * 0.03, base - h * 0.12, x + h * 0.03, base);
  for (let i = 0; i < tiers; i++) {
    const y0 = base - h * (0.1 + i * 0.2);
    const w = h * (0.3 - i * 0.06);
    const top = y0 - h * 0.36;
    dark.tri(x - w, y0, x + w, y0, x, top);
    if (snow) {
      // снег лежит тонкой полосой по левому скату яруса
      const u0 = 0.25, u1 = 0.85;
      const ax = x - w + (w) * u0, ay = y0 + (top - y0) * u0;
      const bx = x - w + (w) * u1, by = y0 + (top - y0) * u1;
      snow.tri(ax, ay, bx, by, ax + w * 0.12, ay + h * 0.012);
    }
  }
}

export function ellipsePts(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 20): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
}
