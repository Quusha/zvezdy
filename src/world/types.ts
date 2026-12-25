import type { Group, Object3D } from 'three';
import type { Pal } from './palette';
import type { Sky } from './sky';

/** Что мир получает от движка каждый кадр. */
export interface FrameCtx {
  t: number;
  dt: number;
  pal: Pal;
  /** шкала sky.t из scene.ts: 0 заставка, 1..5 миры, 6 рассвет */
  skyT: number;
  calm: number;
  tiltX: number;
  tiltY: number;
  /** 0..1, холмы поднимаются при первом входе */
  rise: number;
  /** 0..1, мир уходит вниз при перелёте к следующему (1 = его не видно) */
  away: number;
  sky: Sky;
}

/** Точка мира на экране: центр, радиус и ширина. */
export interface Anchor { x: number; y: number; r: number; w: number }

export interface World {
  group: Group;
  /** что скрыть при отрисовке отражения в воде */
  noReflect: Object3D[];
  enter(from: number | null): gsap.core.Timeline;
  leave(): gsap.core.Timeline;
  frame(c: FrameCtx): void;
  /** 0 = полная жизнь, 1 = она пишет, фон успокоился */
  setCalm(k: number): void;
  /** что под пальцем; null, если мир касание не обработал */
  tap(x: number, y: number): 'bridge' | 'yurt' | 'sky' | null;
  /** нужна ли миру копия неба для отражения в воде */
  wantsRefl?: boolean;
  setRefl?(tex: import('three').Texture | null): void;
  /** активность: облако под пальцем наливается светом (k 0..1) */
  charge?(x: number, y: number, k: number): void;
  /** активность: удар молнии освещает облака вокруг точки */
  flash?(x: number, y: number, k: number, twice: boolean): void;
  /** где на экране луна или мост: к ним привязаны секреты */
  anchor?(name: 'moon' | 'bridge'): Anchor | null;
  /** где на экране созвездие: оттуда бьёт его молния */
  setFocus?(r: { x: number; y: number; w: number; h: number } | null): void;
  resize(w: number, h: number): void;
  setTier(t: number): void;
  dispose(): void;
}
