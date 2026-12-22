// Тихие колокольчики, синтезированные в браузере: ни одного звукового файла.

import { storage } from './store';

let ac: AudioContext | null = null;
let master: GainNode | null = null;
export const sound = { on: storage.get('z42:sound', false) };

// пентатоника: звёзды созвездия звучат как одна мелодия
const NOTES = [659.25, 739.99, 880, 987.77, 1108.73, 1318.51, 1479.98];

function ctx(): AudioContext | null {
  if (!ac) {
    const C = window.AudioContext || (window as any).webkitAudioContext;
    if (!C) return null;
    ac = new C();
    master = ac.createGain();
    master.gain.value = 0.16;
    master.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}

export function setSound(on: boolean): void {
  sound.on = on;
  storage.set('z42:sound', on);
  if (on) ctx();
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
