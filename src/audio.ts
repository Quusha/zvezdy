// Колокольчики, домбра и тихий фон миров. Всё синтезируется в браузере: ни одного звукового файла.

import { storage } from './store';
import type { Layer } from './ambient';

let ac: AudioContext | null = null;
let master: GainNode | null = null;
/** общий выход: выключение звука гасит и колокольчики, и фон */
let bus: GainNode | null = null;
let bed: GainNode | null = null;
export const sound = { on: storage.get<boolean>('z42:sound', false) === true };

// пентатоника: звёзды созвездия звучат как одна мелодия
const NOTES = [659.25, 739.99, 880, 987.77, 1108.73, 1318.51, 1479.98];

function ctx(): AudioContext | null {
  if (!ac) {
    const C = window.AudioContext || (window as any).webkitAudioContext;
    if (!C) return null;
    ac = new C();
    bus = ac.createGain();
    bus.connect(ac.destination);
    master = ac.createGain();
    master.gain.value = 0.16;
    master.connect(bus);
    bed = ac.createGain();
    bed.gain.value = BED;
    bed.connect(bus);
  }
  // на скрытой вкладке звук не просыпается, даже если что-то захотело прозвенеть
  if (ac.state !== 'running' && !document.hidden) ac.resume().catch(() => {});
  return ac;
}

let sleepTimer = 0;
export function setSound(on: boolean): void {
  sound.on = on;
  storage.set('z42:sound', on);
  clearTimeout(sleepTimer);
  if (on) ctx();
  if (!ac || !bus) return;
  const t = ac.currentTime;
  bus.gain.cancelScheduledValues(t);
  bus.gain.setTargetAtTime(on ? 1 : 0, t, on ? 0.05 : 0.06);
  if (!on) {
    sleepTimer = window.setTimeout(() => {
      dropLayer(0);
      ac?.suspend().catch(() => {});
    }, 400);
  }
}

// ---------- фоновый слой мира ----------

/** Громкость фона: заметно тише колокольчиков. */
const BED = 0.3;
let lib: typeof import('./ambient') | null = null;
let loading = false;
let cur: Layer | null = null;
let curN = -1;
let lastCalm = 0;

function dropLayer(dur: number): void {
  cur?.stop(dur);
  cur = null;
  curN = -1;
}

/**
 * Какой мир звучит. Зовётся каждый кадр: слой меняется вместе с перелётом,
 * а во время письма фон становится тише. n = -1: тишина.
 */
export function ambience(n: number, calm: number): void {
  if (!sound.on || !ac || !bed || ac.state !== 'running') return;
  if (!lib) {
    if (!loading) {
      loading = true;
      import('./ambient').then((m) => (lib = m)).catch(() => {}).finally(() => (loading = false));
    }
    return;
  }
  if (n !== curN) {
    dropLayer(2.5);
    if (n >= 0) cur = lib.layer(ac, n, bed);
    curN = n;
  }
  if (Math.abs(calm - lastCalm) > 0.02) {
    lastCalm = calm;
    bed.gain.setTargetAtTime(BED * (1 - 0.5 * calm), ac.currentTime, 0.2);
  }
  cur?.tick(ac.currentTime + 0.6);
}

document.addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) ac.suspend().catch(() => {});
  else if (sound.on) ac.resume().catch(() => {});
});

// звук был включён в прошлый раз: браузер разрешит его только после первого касания
if (sound.on) {
  const wake = () => {
    removeEventListener('pointerup', wake);
    removeEventListener('keydown', wake);
    if (sound.on) ctx();
  };
  addEventListener('pointerup', wake);
  addEventListener('keydown', wake);
}

function bell(freq: number, when = 0, gain = 1): void {
  const a = ctx();
  if (!a || !master) return;
  const t = a.currentTime + when;
  const partials: [number, number, number][] = [[1, 1, 2.2], [2.76, 0.32, 1.1], [5.4, 0.12, 0.6]];
  for (const [mul, amp, decay] of partials) {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = 'sine';
    o.frequency.value = freq * mul;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp * gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + decay + 0.05);
  }
}

export function chime(star: number): void {
  if (!sound.on) return;
  bell(NOTES[star % NOTES.length], 0, 0.9);
  bell(NOTES[(star + 2) % NOTES.length] * 2, 0.07, 0.25);
}

export function chord(): void {
  if (!sound.on) return;
  [0, 2, 4, 6].forEach((n, i) => bell(NOTES[n], i * 0.12, 0.6));
}

/** Щипок струны: короткий пилообразный звук через мягкий фильтр, как у домбры. */
function pluck(freq: number, when = 0, gain = 1, len = 1.1): void {
  const a = ctx();
  if (!a || !master) return;
  const t = a.currentTime + when;
  const o = a.createOscillator();
  const o2 = a.createOscillator();
  const f = a.createBiquadFilter();
  const g = a.createGain();
  o.type = 'sawtooth';
  o2.type = 'triangle';
  o.frequency.value = freq;
  o2.frequency.value = freq * 1.003;
  f.type = 'lowpass';
  f.Q.value = 2;
  f.frequency.setValueAtTime(freq * 9, t);
  f.frequency.exponentialRampToValueAtTime(freq * 1.6, t + 0.25);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.32 * gain, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(f);
  o2.connect(f);
  f.connect(g).connect(master);
  o.start(t);
  o2.start(t);
  o.stop(t + len + 0.05);
  o2.stop(t + len + 0.05);
}

// две струны домбры строятся в кварту: ре и соль
const D = 293.66;
const SCALE = [1, 9 / 8, 4 / 3, 3 / 2, 5 / 3, 2, 9 / 4, 8 / 3];

/** Короткий наигрыш: двойные удары по двум струнам, как в кюе. */
export function dombra(phrase = 0): void {
  if (!sound.on) return;
  const tunes = [
    [0, 2, 3, 2, 4, 3, 2, 0],
    [3, 4, 5, 4, 3, 2, 3, 0],
    [2, 3, 5, 6, 5, 3, 4, 2, 0],
  ];
  const tune = tunes[phrase % tunes.length];
  let at = 0;
  tune.forEach((n, i) => {
    const f = D * SCALE[n];
    pluck(f, at, 0.9);
    pluck(D * (4 / 3), at, 0.25, 0.6); // открытая струна гудит в ответ
    if (i % 2 === 0) pluck(f, at + 0.11, 0.45, 0.5);
    at += i === tune.length - 2 ? 0.42 : 0.24;
  });
}

/** Тёплый аккорд у юрты. */
export function hearth(): void {
  if (!sound.on) return;
  [0, 3, 5].forEach((n, i) => pluck(D * SCALE[n] / 2, i * 0.05, 0.7, 1.6));
}

/** Огни моста пробегают звенящей гаммой. */
export function bridgeRun(): void {
  if (!sound.on) return;
  [0, 1, 2, 3, 4, 5, 6].forEach((n, i) => bell(NOTES[n], i * 0.17, 0.35));
}

/** Тихий звон снежинки от касания неба. */
export function tink(): void {
  if (!sound.on) return;
  bell(NOTES[Math.floor(Math.random() * NOTES.length)] * 2, 0, 0.25);
}

/** Мурлыканье: низкий гул, который дрожит примерно 22 раза в секунду. */
export function purr(): void {
  if (!sound.on) return;
  const a = ctx();
  if (!a || !master) return;
  const t = a.currentTime;
  const o = a.createOscillator();
  const f = a.createBiquadFilter();
  const am = a.createGain();
  const lfo = a.createOscillator();
  const lg = a.createGain();
  const env = a.createGain();
  o.type = 'sawtooth';
  o.frequency.value = 46;
  f.type = 'lowpass';
  f.frequency.value = 240;
  am.gain.value = 0.5;
  lfo.frequency.value = 22;
  lg.gain.value = 0.5;
  lfo.connect(lg).connect(am.gain);
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(0.22, t + 0.25);
  env.gain.linearRampToValueAtTime(0.0001, t + 1.4);
  o.connect(f).connect(am).connect(env).connect(master);
  o.start(t);
  lfo.start(t);
  o.stop(t + 1.5);
  lfo.stop(t + 1.5);
}

/** Капля по воде: низкий мягкий звон. */
export function drip(): void {
  if (!sound.on) return;
  bell(NOTES[Math.floor(Math.random() * 5)] / 2, 0, 0.55);
}

/** Сова: два мягких тона с придыханием. */
export function hoot(): void {
  if (!sound.on) return;
  const a = ctx();
  if (!a || !master) return;
  ([[0, 0.22, 0.5], [0.34, 0.16, 0.35], [0.56, 0.5, 0.6]] as const).forEach(([when, len, gain]) => {
    const t = a.currentTime + when;
    const o = a.createOscillator();
    const g = a.createGain();
    o.frequency.setValueAtTime(330, t);
    o.frequency.linearRampToValueAtTime(372, t + len * 0.35);
    o.frequency.linearRampToValueAtTime(318, t + len);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.06);
    g.gain.setValueAtTime(gain, t + len * 0.6);
    g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(g).connect(master!);
    o.start(t);
    o.stop(t + len + 0.02);
  });
}

/** Тихая россыпь колокольчиков вверх или вниз: ответ секрета. */
export function sprinkle(up = true, step = 0.09): void {
  if (!sound.on) return;
  const n = [0, 1, 2, 4, 6];
  (up ? n : n.reverse()).forEach((k, i) => bell(NOTES[k], i * step, 0.4));
}
