// Небо на весь экран: один прямоугольник с шейдером. Параметры задаёт текущий мир.

import { DoubleSide, Mesh, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { Builder } from './geo';
import { SKY_FRAG, VERT } from './glsl';

export interface Sky {
  mesh: Mesh;
  u: {
    uHorizon: { value: number };
    uStars: { value: number };
    uCloud: { value: number };
    uSunA: { value: number };
    uRain: { value: number };
    uSun: { value: Vector2 };
    uFocus: { value: Vector4 };
    uFlashPos: { value: Vector2 };
    uTint: { value: Vector3 };
    uTintA: { value: number };
  };
  resize(w: number, h: number): void;
  dispose(): void;
}

export function createSky(common: Record<string, { value: unknown }>): Sky {
  const u = {
    uHorizon: { value: 500 },
    uStars: { value: 1 },
    uCloud: { value: 1 },
    uSunA: { value: 1 },
    uRain: { value: 1 },
    uSun: { value: new Vector2() },
    uFocus: { value: new Vector4() },
    uFlashPos: { value: new Vector2() },
    uTint: { value: new Vector3(1, 1, 1) },
    uTintA: { value: 0 },
  };
  const mat = new ShaderMaterial({ uniforms: { ...common, ...u }, vertexShader: VERT, fragmentShader: SKY_FRAG, depthTest: false, depthWrite: false, side: DoubleSide });
  const mesh = new Mesh(new Builder().rect(0, 0, 1, 1).build(), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return {
    mesh,
    u,
    resize(w, h) {
      mesh.geometry.dispose();
      mesh.geometry = new Builder().rect(-40, -40, w + 40, h + 40).build();
    },
    dispose() {
      mesh.geometry.dispose();
      mat.dispose();
    },
  };
}
