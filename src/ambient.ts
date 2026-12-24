// Тихие фоновые слои миров: ветер, печь, костёр, ночной город, вода, звёздный гул, рассвет.
// Всё синтезируется из шума и синусов. Работает с любым BaseAudioContext, поэтому слой
// можно отрисовать и в OfflineAudioContext для проверки громкости.

type AC = BaseAudioContext;

export interface Layer {
  /** запланировать отдельные звуки (треск, капли, птицы) до момента until */
  tick(until: number): void;
  /** затихнуть за dur секунд и освободить узлы */
  stop(dur: number): void;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

const noises = new WeakMap<AC, { pink: AudioBuffer; brown: AudioBuffer }>();
/** Петли шума по 6 секунд; концы сведены, чтобы стык не щёлкал. */
function noise(ac: AC) {
  const had = noises.get(ac);
  if (had) return had;
  const sr = ac.sampleRate, n = Math.floor(sr * 6), fade = Math.floor(sr * 0.25);
  const make = (kind: 'pink' | 'brown') => {
    const raw = new Float32Array(n + fade);
    let b0 = 0, b1 = 0, b2 = 0, br = 0;
    for (let i = 0; i < raw.length; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'pink') {
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        raw[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16;
      } else {
        br = (br + 0.02 * w) / 1.02;
        raw[i] = br * 3.2;
      }
    }
    const buf = ac.createBuffer(1, n, sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const k = i < fade ? i / fade : 1;
      d[i] = k < 1 ? raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k) : raw[i];
    }
    return buf;
  };
  const made = { pink: make('pink'), brown: make('brown') };
  noises.set(ac, made);
  return made;
}

/** Мир n (0..5) или рассвет над рекой (6). fade: за сколько секунд слой проявится. */
export function layer(ac: AC, n: number, dest: AudioNode, fade = 2.5): Layer {
  const out = ac.createGain();
  const t0 = ac.currentTime;
  out.gain.setValueAtTime(0, t0);
  out.gain.linearRampToValueAtTime(1, t0 + fade);
  out.connect(dest);
  const running: AudioScheduledSourceNode[] = [];
  const events: { next: number; every: () => number; play: (at: number) => void }[] = [];

  /** Постоянный шум через фильтр; громкость и частота медленно дышат. */
  const bed = (kind: 'pink' | 'brown', type: BiquadFilterType, freq: number, q: number, gain: number, sway = 0, rate = 0.08, swayGain = 0.35) => {
    const s = ac.createBufferSource();
    s.buffer = noise(ac)[kind];
    s.loop = true;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ac.createGain();
    g.gain.value = gain;
    s.connect(f).connect(g).connect(out);
    s.start(t0, rnd(0, 5));
    running.push(s);
    const lfo = (hz: number, amount: number, to: AudioParam) => {
      const o = ac.createOscillator(), a = ac.createGain();
      o.frequency.value = hz;
      a.gain.value = amount;
      o.connect(a).connect(to);
      o.start(t0);
      running.push(o);
    };
    if (sway) lfo(rate, sway, f.frequency);
    // две несоизмеримые волны: дыхание не повторяется на слух
    lfo(rate * 0.73, gain * swayGain, g.gain);
    lfo(rate * 1.61, gain * swayGain * 0.5, g.gain);
  };

  /** Короткий кусочек шума: треск, шорох, дальний гром. */
  const puff = (at: number, kind: 'pink' | 'brown', type: BiquadFilterType, freq: number, q: number, gain: number, attack: number, decay: number) => {
    const s = ac.createBufferSource();
    s.buffer = noise(ac)[kind];
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ac.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    s.connect(f).connect(g).connect(out);
    s.start(at, rnd(0, 1.5));
    s.stop(at + attack + decay + 0.05);
  };

  /** Короткий тон, который скользит от f0 к f1: пузырь, сверчок, птица. */
  const blip = (at: number, f0: number, f1: number, gain: number, dur: number) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(f1, at + dur);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + dur + 0.02);
  };

  const every = (a: number, b: number, play: (at: number) => void, first = rnd(a, b)) =>
    events.push({ next: t0 + first, every: () => rnd(a, b), play });

  const crackle = (level: number) => (at: number) => {
    const k = Math.random() < 0.3 ? 3 : 1;
    for (let i = 0; i < k; i++) puff(at + i * rnd(0.03, 0.09), 'pink', 'bandpass', rnd(1400, 4200), 1.2, level * rnd(0.4, 1), 0.001, rnd(0.012, 0.05));
  };
  const crickets = (level: number) => (at: number) => {
    const f = rnd(3900, 4200);
    for (let i = 0; i < 3; i++) blip(at + i * 0.055, f, f * 0.99, level, 0.04);
  };

  if (n === 0) {
    // гроза на закате: ветер над набережной, изредка далёкий гром
    bed('pink', 'bandpass', 420, 0.8, 0.5, 190, 0.09, 0.45);
    bed('brown', 'lowpass', 160, 0.5, 0.3);
    every(14, 26, (at) => {
      puff(at, 'brown', 'lowpass', 95, 0.7, 0.85, 0.25, 2.6);
      puff(at + 0.7, 'brown', 'lowpass', 70, 0.7, 0.6, 0.4, 3);
    }, 7);
  } else if (n === 1) {
    // зимний дом: треск печи, за стеной приглушённый ветер
    bed('brown', 'lowpass', 210, 0.6, 0.26, 60, 0.07, 0.4);
    bed('pink', 'bandpass', 560, 2.2, 0.42, 170, 0.06, 0.5);
    every(0.12, 0.9, crackle(0.9));
  } else if (n === 2) {
    // костёр под открытым небом и сверчки вдали
    bed('brown', 'lowpass', 300, 0.5, 0.26, 90, 0.5, 0.25);
    bed('pink', 'bandpass', 760, 0.6, 0.24, 200, 0.7, 0.4);
    every(0.05, 0.4, crackle(0.95));
    every(0.8, 1.7, crickets(0.02));
  } else if (n === 3) {
    // ночной город сверху: ровный гул, редкая машина, сверчки на крыше
    bed('brown', 'lowpass', 190, 0.4, 0.26, 40, 0.05, 0.25);
    bed('pink', 'bandpass', 480, 0.7, 0.3, 90, 0.05, 0.3);
    every(8, 17, (at) => puff(at, 'pink', 'bandpass', rnd(260, 420), 0.7, 0.24, 2.4, 3.4), 4);
    every(0.9, 2.1, crickets(0.028));
  } else if (n === 4) {
    // подо льдом: глухая вода и пузыри
    bed('brown', 'lowpass', 260, 1.4, 0.34, 110, 0.11, 0.35);
    bed('pink', 'bandpass', 430, 1.8, 0.42, 150, 0.13, 0.45);
    every(1.1, 4.2, (at) => {
      const k = 2 + Math.floor(Math.random() * 5);
      let d = 0;
      for (let i = 0; i < k; i++) {
        const f = rnd(260, 620);
        blip(at + d, f, f * rnd(1.6, 2.3), rnd(0.06, 0.15), rnd(0.05, 0.11));
        d += rnd(0.05, 0.16);
      }
    }, 0.8);
  } else if (n === 5) {
    // звёздный гул: чистые тоны, каждый дышит сам по себе
    [110, 146.83, 220, 293.66, 440, 587.33, 880].forEach((f, i) => {
      for (const det of [-1.6, 1.6]) {
        const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
        const a = 0.075 / (1 + i * 0.3);
        o.frequency.value = f;
        o.detune.value = det * 2;
        g.gain.value = a * 0.55;
        l.frequency.value = rnd(0.04, 0.13);
        lg.gain.value = a * 0.45;
        l.connect(lg).connect(g.gain);
        o.connect(g).connect(out);
        o.start(t0);
        l.start(t0);
        running.push(o, l);
      }
    });
    bed('pink', 'highpass', 5200, 0.4, 0.03, 0, 0.1, 0.5);
  } else {
    // рассвет: река у берега и первые птицы
    bed('pink', 'bandpass', 620, 0.6, 0.26, 180, 0.17, 0.4);
    bed('brown', 'lowpass', 180, 0.5, 0.28);
    every(1.8, 5.5, (at) => {
      const f = rnd(2300, 3300);
      const k = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < k; i++) blip(at + i * 0.13, f * rnd(0.94, 1.06), f * rnd(1.1, 1.35), rnd(0.035, 0.07), rnd(0.07, 0.11));
    }, 1.2);
  }

  return {
    tick(until) {
      for (const e of events) {
        // после паузы вкладки пропущенное не догоняем
        if (e.next < ac.currentTime) e.next = ac.currentTime + 0.05;
        while (e.next < until) {
          e.play(e.next);
          e.next += e.every();
        }
      }
    },
    stop(dur) {
      const t = ac.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(out.gain.value, t);
      out.gain.linearRampToValueAtTime(0, t + dur);
      running.forEach((s) => s.stop(t + dur + 0.05));
      if (running[0]) running[0].onended = () => out.disconnect();
    },
  };
}
