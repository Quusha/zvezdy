// Сборка плоской геометрии в CSS-пикселях (y вниз). В three ось y смотрит вверх, поэтому y меняет знак.

import { BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, AdditiveBlending, type Vector3 } from 'three';
import { LIGHT_FRAG, LIGHT_VERT } from './glsl';
import type { Lab } from './palette';
import { labToRgb } from './palette';

export class Builder {
  pos: number[] = [];
  extra: Record<string, number[]> = {};
  private cur: Record<string, number> = {};

  /** Значение дополнительного атрибута для следующих вершин. */
  set(name: string, v: number): this {
    this.cur[name] = v;
    if (!this.extra[name]) this.extra[name] = new Array(this.pos.length / 3).fill(0);
    return this;
  }

  private v(x: number, y: number): void {
    this.pos.push(x, -y, 0);
    for (const k in this.extra) this.extra[k].push(this.cur[k] ?? 0);
  }

  tri(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): this {
    this.v(ax, ay);
    this.v(bx, by);
    this.v(cx, cy);
    return this;
  }

  /** Треугольник со своим значением атрибута в каждой вершине. */
  triV(name: string, a: [number, number, number], b: [number, number, number], c: [number, number, number]): this {
    for (const [x, y, v] of [a, b, c]) {
      this.set(name, v);
      this.v(x, y);
    }
    return this;
  }

  rect(x0: number, y0: number, x1: number, y1: number): this {
    return this.tri(x0, y0, x1, y0, x1, y1).tri(x0, y0, x1, y1, x0, y1);
  }

  /** Отрезок заданной толщины. */
  seg(ax: number, ay: number, bx: number, by: number, w: number): this {
    const dx = bx - ax, dy = by - ay;
    const l = Math.hypot(dx, dy) || 1;
    const nx = (-dy / l) * w * 0.5, ny = (dx / l) * w * 0.5;
    return this.tri(ax + nx, ay + ny, bx + nx, by + ny, bx - nx, by - ny).tri(ax + nx, ay + ny, bx - nx, by - ny, ax - nx, ay - ny);
  }

  line(pts: [number, number][], w: number): this {
    for (let i = 1; i < pts.length; i++) this.seg(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], w);
    return this;
  }

  /** Область под контуром до линии bottom: холмы, берега. */
  under(pts: [number, number][], bottom: number): this {
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      this.tri(ax, ay, bx, by, bx, bottom).tri(ax, ay, bx, bottom, ax, bottom);
    }
    return this;
  }

  /** Веер вокруг центра: кроны, купола. */
  fan(cx: number, cy: number, pts: [number, number][]): this {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      this.tri(cx, cy, a[0], a[1], b[0], b[1]);
    }
    return this;
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    for (const k in this.extra) g.setAttribute(k, new Float32BufferAttribute(this.extra[k], 1));
    return g;
  }
}

export interface LightSpec {
  x: number;
  y: number;
  color: [number, number, number];
  size: number;
  /** 0 окно, 1 мост, 2 фонарь */
  kind: number;
  /** положение вдоль моста 0..1 для бегущей волны */
  k?: number;
  /** порядок появления при первом входе 0..1 */
  ap?: number;
}

export function lights(list: LightSpec[], mat: ShaderMaterial): Points {
  const n = list.length;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const size = new Float32Array(n), phase = new Float32Array(n), kind = new Float32Array(n), k = new Float32Array(n), ap = new Float32Array(n);
  list.forEach((l, i) => {
    pos.set([l.x, -l.y, 0], i * 3);
    col.set(l.color, i * 3);
    size[i] = l.size;
    phase[i] = Math.random() * 40;
    kind[i] = l.kind;
    k[i] = l.k ?? 0;
    ap[i] = l.ap ?? Math.random();
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('aColor', new Float32BufferAttribute(col, 3));
  g.setAttribute('aSize', new Float32BufferAttribute(size, 1));
  g.setAttribute('aPhase', new Float32BufferAttribute(phase, 1));
  g.setAttribute('aKind', new Float32BufferAttribute(kind, 1));
  g.setAttribute('aK', new Float32BufferAttribute(k, 1));
  g.setAttribute('aAp', new Float32BufferAttribute(ap, 1));
  const p = new Points(g, mat);
  p.frustumCulled = false;
  return p;
}

export function lightMaterial(uniforms: Record<string, { value: unknown }>): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...uniforms, uGlow: { value: 6 } },
    vertexShader: LIGHT_VERT,
    fragmentShader: LIGHT_FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: AdditiveBlending,
  });
}

/** Цвет палитры с поправкой светлоты и насыщенности, сразу в sRGB для шейдера. */
export function shade(target: Vector3, c: Lab, lMul = 1, cMul = 1): Vector3 {
  const [r, g, b] = labToRgb([c[0] * lMul, c[1] * cMul, c[2] * cMul]);
  return target.set(r, g, b);
}

export const rgb = (c: Lab): [number, number, number] => labToRgb(c);
