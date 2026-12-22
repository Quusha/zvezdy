// Ветвистая молния: каждый раз новый узор. Ломаная делится пополам со смещением,
// от изломов отходят ветки. Рисуется светом: тонкое ядро и широкое свечение.

import { DoubleSide, AdditiveBlending, Mesh, ShaderMaterial, Vector3 } from 'three';
import { Builder } from './geo';

const VERT = /* glsl */ `
attribute float aEdge;
attribute float aW;
varying float vEdge;
varying float vW;
void main() {
  vEdge = aEdge;
  vW = aW;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
}
`;
const FRAG = /* glsl */ `
precision highp float;
uniform float uA;
uniform vec3 uColor;
varying float vEdge;
varying float vW;
void main() {
  float e = 1.0 - abs(vEdge);
  float a = (vW > 0.5 ? pow(e, 1.5) : e * e * 0.35) * uA;
  vec3 c = mix(uColor, vec3(1.0), vW > 0.5 ? 0.75 : 0.0);
  gl_FragColor = vec4(c, a);
}
`;

type P = [number, number];

function zig(a: P, b: P, depth: number, rough: number, out: P[][], branchChance: number, level: number): void {
  let pts: P[] = [a, b];
  for (let d = 0; d < depth; d++) {
    const next: P[] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const len = Math.hypot(x1 - x0, y1 - y0);
      const off = (Math.random() - 0.5) * len * rough;
      const nx = -(y1 - y0) / (len || 1), ny = (x1 - x0) / (len || 1);
      next.push([(x0 + x1) / 2 + nx * off, (y0 + y1) / 2 + ny * off], pts[i]);
    }
    pts = next;
  }
  out.push(pts);
  if (level > 1) return;
  for (let i = 2; i < pts.length - 3; i++) {
    if (Math.random() > branchChance) continue;
    const [x, y] = pts[i];
    const rest = Math.hypot(b[0] - x, b[1] - y);
    const ang = Math.atan2(b[1] - y, b[0] - x) + (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.6);
    const l = rest * (0.25 + Math.random() * 0.3);
    zig([x, y], [x + Math.cos(ang) * l, y + Math.sin(ang) * l], depth - 2, rough, out, branchChance * 0.5, level + 1);
  }
}

export interface Bolt {
  mesh: Mesh;
  mat: ShaderMaterial;
  strike(from: P, to: P, width?: number): void;
  dispose(): void;
}

export function createBolt(): Bolt {
  const mat = new ShaderMaterial({
    uniforms: { uA: { value: 0 }, uColor: { value: new Vector3(1, 0.92, 0.5) } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false, side: DoubleSide,
    blending: AdditiveBlending,
  });
  const mesh = new Mesh(new Builder().build(), mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return {
    mesh,
    mat,
    strike(from, to, width = 2.2) {
      const branches: P[][] = [];
      zig(from, to, 7, 0.42, branches, 0.35, 0);
      const b = new Builder();
      branches.forEach((pts, k) => {
        const w = k === 0 ? width : width * 0.55;
        // свечение и ядро: aW 0 = свечение, 1 = ядро; aEdge от -1 до 1 поперёк
        for (const [glow, ww] of [[0, w * 7], [1, w]] as const) {
          b.set('aW', glow);
          for (let i = 1; i < pts.length; i++) {
            const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
            const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1;
            const nx = (-dy / l) * ww * 0.5, ny = (dx / l) * ww * 0.5;
            b.triV('aEdge', [ax + nx, ay + ny, 1], [bx + nx, by + ny, 1], [bx, by, 0]);
            b.triV('aEdge', [ax + nx, ay + ny, 1], [bx, by, 0], [ax, ay, 0]);
            b.triV('aEdge', [ax, ay, 0], [bx, by, 0], [bx - nx, by - ny, 1]);
            b.triV('aEdge', [ax, ay, 0], [bx - nx, by - ny, 1], [ax - nx, ay - ny, 1]);
          }
        }
      });
      mesh.geometry.dispose();
      mesh.geometry = b.build();
      mesh.visible = true;
    },
    dispose() {
      mesh.geometry.dispose();
      mat.dispose();
    },
  };
}
