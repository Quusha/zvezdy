// Шесть созвездий на одном небе. «Камера» наезжает на текущее созвездие
// и отъезжает, чтобы показать всю карту. Анимируются только transform и opacity.

import gsap from 'gsap';
import { GROUPS, QUESTIONS, edgesOf } from './questions';
import { isLit, litInGroup } from './store';
import { motion } from './motion';
import { lightningFlash } from './scene';

const NS = 'http://www.w3.org/2000/svg';
const POS: [number, number][] = [[0, 44], [150, 0], [300, 52], [36, 196], [186, 152], [330, 206]];
const WORLD = { x: -46, y: -14, w: 522, h: 330 };
const LINKS: [number, number][] = [[0, 1], [1, 2], [2, 5], [5, 4], [4, 3], [3, 0]];

let svg: SVGSVGElement;
let cam: SVGGElement;
let linksG: SVGGElement;
const cons: SVGGElement[] = [];
const lives: SVGGElement[] = [];
const arts: SVGGElement[] = [];
const labels: SVGTextElement[] = [];
const stars: { g: SVGGElement; core: SVGCircleElement; halo: SVGCircleElement; flare: SVGCircleElement }[] = [];
/** Лучи звезды: четыре длинных и четыре коротких. */
const RAYS = 'M0 -12 L0.9 -1.2 L12 0 L0.9 1.2 L0 12 L-0.9 1.2 L-12 0 L-0.9 -1.2 Z M5 -5 L0.8 0 L5 5 L0 0.8 L-5 5 L-0.8 0 L-5 -5 L0 -0.8 Z';
const edges: { line: SVGLineElement; a: number; b: number; group: number }[] = [];
const linkLines: SVGLineElement[] = [];
const liveTl: (gsap.core.Timeline | null)[] = [null, null, null, null, null, null];
const camState = { x: 0, y: 0, s: 1, m: 1 };
let camOpt: CamOpt = {};
export interface CamOpt { others?: number; m?: number }
let focus: number | 'world' = 'world';
let labelsOn = true;
let picker: ((g: number) => void) | null = null;

const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, parent?: Element) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  parent?.append(e);
  return e;
};

// Рисунки фигур в системе координат созвездия 100 x 84.
const ART: ((g: SVGGElement) => void)[] = [
  (g) => {
    el('path', { d: 'M58 8 L28 44 L47 44 L37 78 L74 35 L55 35 L68 8 Z', class: 'bolt' }, g);
    el('path', { d: 'M58 8 L28 44 L47 44 L37 78 L74 35 L55 35 L68 8 Z', class: 'art' }, g);
    el('path', { d: 'M20 30 l-7 -3 M82 52 l8 2 M30 70 l-6 5', class: 'art thin' }, g);
  },
  (g) => {
    el('path', { d: 'M62 24 V14 H70 V32', class: 'art' }, g);
    el('path', { d: 'M66 12 c-3 -4 3 -6 0 -10', class: 'art thin smoke' }, g);
    el('rect', { x: 43, y: 56, width: 14, height: 20, rx: 1.5, class: 'art' }, g);
    // объём: боковая стена и скат уходят вглубь
    el('path', { d: 'M78 76 L90 68 V36 L78 42 M50 14 L62 8 L90 36', class: 'art thin vol' }, g);
    el('rect', { x: 28, y: 49, width: 11, height: 11, rx: 1, class: 'window' }, g);
    el('path', { d: 'M81 54.5 L86 52 V59 L81 61.5 Z', class: 'window w2' }, g);
    el('rect', { x: 28, y: 49, width: 11, height: 11, rx: 1, class: 'art' }, g);
    el('path', { d: 'M33.5 49 V60 M28 54.5 H39', class: 'art thin' }, g);
  },
  (g) => {
    el('ellipse', { cx: 45, cy: 30, rx: 25, ry: 3.4, class: 'tea' }, g);
    el('ellipse', { cx: 45, cy: 26, rx: 27, ry: 4, class: 'art' }, g);
    el('ellipse', { cx: 45, cy: 78, rx: 36, ry: 4.5, class: 'art' }, g);
    for (const [i, x] of [32, 45, 58].entries()) {
      el('path', { d: `M${x} 19 c-4 -6 4 -9 0 -15 c-4 -6 3 -9 0 -14`, class: 'art thin steam s' + i }, g);
    }
    // пар складывается в цепочку огоньков
    for (let k = 0; k < 7; k++) el('circle', { cx: 32 + k * 4.3, cy: -6 - Math.sin((k / 6) * Math.PI) * 7, r: 1.3, class: 'bead' }, g);
  },
  (g) => {
    const eyes = el('g', { class: 'eyes' }, g);
    el('ellipse', { cx: 37, cy: 45, rx: 5.5, ry: 4.6, class: 'eye' }, eyes);
    el('ellipse', { cx: 63, cy: 45, rx: 5.5, ry: 4.6, class: 'eye' }, eyes);
    el('path', { d: 'M37 41.5 V48.5 M63 41.5 V48.5', class: 'pupil' }, eyes);
    el('path', { d: 'M46.5 56 L53.5 56 L50 60 Z M50 60 V63 M50 63 c-2 3 -5 3 -7 1 M50 63 c2 3 5 3 7 1', class: 'art' }, g);
    el('path', { d: 'M36 59 L16 56 M36 62 L17 64 M64 59 L84 56 M64 62 L83 64', class: 'art thin' }, g);
  },
  (g) => {
    // вспышка рыбки и стая, которая идёт следом
    el('ellipse', { cx: 44, cy: 42, rx: 30, ry: 20, class: 'flash' }, g);
    for (let k = 0; k < 6; k++) el('circle', { cx: 80 + k * 5, cy: 40 + Math.sin(k * 1.3) * 5, r: 1.6 - k * 0.15, class: 'school' }, g);
    el('circle', { cx: 24, cy: 39, r: 2.6, class: 'art fill' }, g);
    el('path', { d: 'M40 28 c5 10 5 22 -1 32', class: 'art thin' }, g);
    el('path', { d: 'M52 30 c-4 6 -4 14 0 20 M62 32 l8 -10 M62 52 l8 8', class: 'art thin' }, g);
    for (const [i, [x, y, r]] of ([[6, 32, 2.2], [2, 22, 1.6], [7, 13, 1.2]] as const).entries()) {
      el('circle', { cx: x, cy: y, r, class: 'art thin bubble b' + i }, g);
    }
  },
  (g) => {
    // парус: полотно надувается от мачты
    el('path', { d: 'M51 20 C68 32 74 52 70 72 L51 72 Z', class: 'sail' }, g);
    el('path', { d: 'M50 6 V78', class: 'art' }, g);
    el('path', { d: 'M50 6 L62 11 L50 15', class: 'art fill' }, g);
    el('path', { d: 'M50 22 C36 34 30 44 26 52', class: 'art thin' }, g);
    el('path', { d: 'M-6 86 q9 -4 18 0 t18 0 t18 0 t18 0 t18 0 t18 0 t18 0', class: 'art thin waves' }, g);
  },
];

export function initHeavens(root: SVGSVGElement, onPick: (g: number) => void): void {
  svg = root;
  picker = onPick;
  const defs = el('defs', {}, svg);
  const rg = el('radialGradient', { id: 'halo' }, defs);
  el('stop', { offset: '0', 'stop-color': '#ffe2d4', 'stop-opacity': '0.75' }, rg);
  el('stop', { offset: '0.45', 'stop-color': '#ffb8a2', 'stop-opacity': '0.28' }, rg);
  el('stop', { offset: '1', 'stop-color': '#ff9d87', 'stop-opacity': '0' }, rg);
  cam = el('g', { id: 'cam' }, svg);
  linksG = el('g', { class: 'links' }, cam);

  GROUPS.forEach((grp, gi) => {
    const con = el('g', { class: 'con', transform: `translate(${POS[gi][0]} ${POS[gi][1]})`, 'data-group': gi }, cam);
    const live = el('g', { class: 'live' }, con);
    // прозрачная площадка, чтобы по созвездию было удобно попадать пальцем
    el('rect', { x: -6, y: -6, width: 112, height: 112, class: 'hit' }, con);
    const art = el('g', { class: 'figure' }, live);
    ART[gi](art);
    gsap.set(art, { opacity: 0 });

    for (const [a, b] of edgesOf(grp)) {
      const [ax, ay] = grp.points[a];
      const [bx, by] = grp.points[b];
      const len = Math.hypot(bx - ax, by - ay);
      const deg = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
      const holder = el('g', { transform: `translate(${ax} ${ay}) rotate(${deg})` }, live);
      const line = el('line', { x1: 0, y1: 0, x2: len, y2: 0, class: 'ln' }, holder);
      gsap.set(line, { scaleX: 0, transformOrigin: '0% 50%' });
      edges.push({ line, a, b, group: gi });
    }

    grp.points.forEach(([x, y]) => {
      const g = el('g', { transform: `translate(${x} ${y})`, class: 'st' }, live);
      g.style.setProperty('--d', `${(-Math.random() * 4).toFixed(2)}s`);
      const sz = el('g', { class: 'sz' }, g);
      const halo = el('circle', { r: 13, class: 'halo' }, sz);
      el('path', { d: RAYS, class: 'rays' }, sz);
      el('circle', { r: 3.6, class: 'ring' }, sz);
      const flare = el('circle', { r: 14, class: 'flare' }, sz);
      const core = el('circle', { r: 3.4, class: 'core' }, sz);
      gsap.set(flare, { opacity: 0, transformOrigin: '50% 50%' });
      gsap.set(core, { transformOrigin: '50% 50%' });
      stars.push({ g, core, halo, flare });
    });

    const lab = el('g', { transform: 'translate(50 100)' }, con);
    const sz = el('g', { class: 'sz' }, lab);
    const text = el('text', { class: 'label', 'text-anchor': 'middle' }, sz);
    labels.push(text);

    con.addEventListener('click', () => con.classList.contains('pickable') && picker?.(gi));
    con.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && con.classList.contains('pickable')) {
        e.preventDefault();
        picker?.(gi);
      }
    });
    cons.push(con);
    lives.push(live);
    arts.push(art);
  });

  // линии между созвездиями для финала
  const world = (gi: number, j: number) => [POS[gi][0] + GROUPS[gi].points[j][0], POS[gi][1] + GROUPS[gi].points[j][1]];
  for (const [a, b] of LINKS) {
    let best = [0, 0], d = Infinity;
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
      const [x1, y1] = world(a, i), [x2, y2] = world(b, j);
      const dd = Math.hypot(x2 - x1, y2 - y1);
      if (dd < d) { d = dd; best = [i, j]; }
    }
    const [x1, y1] = world(a, best[0]), [x2, y2] = world(b, best[1]);
    const holder = el('g', { transform: `translate(${x1} ${y1}) rotate(${(Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI})` }, linksG);
    const line = el('line', { x1: 0, y1: 0, x2: d, y2: 0, class: 'link' }, holder);
    gsap.set(line, { scaleX: 0, transformOrigin: '0% 50%' });
    linkLines.push(line);
  }
}

// ---------- камера ----------

let slot = { x: 0, y: 0, w: 360, h: 220 };

export function setSlot(r: { x: number; y: number; w: number; h: number }): void {
  slot = r;
}

function target(box: { x: number; y: number; w: number; h: number }, maxScale: number) {
  const s = Math.min(slot.w / box.w, slot.h / box.h, maxScale);
  return { s, x: slot.x + (slot.w - box.w * s) / 2 - box.x * s, y: slot.y + (slot.h - box.h * s) / 2 - box.y * s };
}

function applyCam(): void {
  cam.setAttribute('transform', `translate(${camState.x.toFixed(2)} ${camState.y.toFixed(2)}) scale(${camState.s.toFixed(4)})`);
  svg.style.setProperty('--k', String(1 / camState.s));
  svg.style.setProperty('--m', camState.m.toFixed(3));
}

/**
 * Камера на созвездие или на всё небо.
 * others: яркость остальных созвездий; m: размер звёзд (в шапке они мельче).
 */
export function camera(to: number | 'world', duration = 1.2, showLabels = to === 'world', opt: CamOpt = {}): Promise<void> {
  focus = to;
  labelsOn = showLabels;
  camOpt = opt;
  const box = to === 'world' ? WORLD : { x: POS[to][0] - 6, y: POS[to][1] - 8, w: 112, h: 100 };
  const t = { ...target(box, to === 'world' ? 2.2 : 3.4), m: opt.m ?? 1 };
  svg.classList.toggle('mini', (opt.m ?? 1) < 0.7);
  cons.forEach((c, gi) => {
    const o = to === 'world' || gi === to ? 1 : opt.others ?? 0.18;
    gsap.to(c, { opacity: o, duration: duration ? Math.max(0.3, duration * 0.8) : 0 });
  });
  labels.forEach((l) => gsap.to(l, { opacity: showLabels ? 1 : 0, duration: duration ? 0.4 : 0 }));
  gsap.killTweensOf(camState);
  if (!duration || motion.reduced) {
    Object.assign(camState, t);
    applyCam();
    return Promise.resolve();
  }
  return new Promise((res) => {
    gsap.to(camState, { ...t, duration, ease: opt.m != null ? 'expo.inOut' : 'power3.inOut', onUpdate: applyCam, onComplete: () => res() });
  });
}

export function refit(): void {
  camera(focus, 0, labelsOn, camOpt);
}

// ---------- звёзды ----------

/** Звёзды, к которым ещё летит искра: горят только после её прилёта. */
const held = new Set<number>();
const litNow = (i: number) => isLit(i) && !held.has(i);
export function hold(i: number): void {
  held.add(i);
}

/** Тихо привести все звёзды и линии к текущим ответам. */
export function paint(current = -1, complete: number[] = []): void {
  QUESTIONS.forEach((q, i) => {
    const s = stars[i];
    const lit = litNow(i);
    gsap.killTweensOf(s.core);
    gsap.set(s.core, { opacity: lit ? 1 : 0, scale: lit ? 1 : 0.7 });
    s.g.classList.toggle('lit', lit);
    s.g.classList.toggle('now', i === current);
    s.halo.classList.toggle('on', lit);
    s.halo.classList.toggle('now', i === current);
  });
  edges.forEach((e) => {
    const both = litNow(e.group * 7 + e.a) && litNow(e.group * 7 + e.b);
    const ghost = !both && complete.includes(e.group);
    gsap.killTweensOf(e.line);
    gsap.set(e.line, { scaleX: both || ghost ? 1 : 0, opacity: both ? 1 : ghost ? 0.3 : 1 });
  });
  GROUPS.forEach((g, gi) => {
    const n = litInGroup(gi);
    labels[gi].textContent = `${g.name} · ${complete.includes(gi) || n === 7 ? g.figure.toLowerCase() : n + ' из 7'}`;
    labels[gi].setAttribute('aria-hidden', 'true');
    cons[gi].setAttribute('aria-label', `${g.name}: зажжено ${n} из 7`);
    gsap.set(arts[gi], { opacity: complete.includes(gi) ? 0.55 : 0 });
    if (complete.includes(gi)) live(gi, false);
    else stopLive(gi);
  });
}

export function setCurrent(i: number): void {
  stars.forEach((s, k) => {
    s.halo.classList.toggle('now', k === i);
    s.g.classList.toggle('now', k === i);
  });
}

/** Центр звезды на экране. */
export function starPoint(i: number): { x: number; y: number } {
  const r = stars[i].core.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** Звезда загорается: вспышка, затем линии к уже горящим соседям. */
export function ignite(i: number, strong = false): void {
  held.delete(i);
  const q = QUESTIONS[i];
  const s = stars[i];
  s.halo.classList.remove('now');
  s.halo.classList.add('on');
  s.g.classList.remove('now');
  s.g.classList.add('lit');
  gsap.killTweensOf(s.core);
  if (motion.reduced) {
    gsap.to(s.core, { opacity: 1, scale: 1, duration: 0.3 });
  } else {
    gsap.timeline()
      .to(s.core, { opacity: 1, scale: strong ? 3 : 2, duration: 0.12, ease: 'power2.out' })
      .to(s.core, { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.45)' });
    gsap.fromTo(s.flare, { opacity: 0.9, scale: 0.3 }, { opacity: 0, scale: strong ? 2.6 : 1.6, duration: strong ? 0.9 : 0.6, ease: 'power2.out' });
  }
  edges
    .filter((e) => e.group === q.group && (e.a === q.star || e.b === q.star))
    .forEach((e) => {
      if (!litNow(q.group * 7 + e.a) || !litNow(q.group * 7 + e.b)) return;
      // линия прочерчивается от только что зажжённой звезды
      const fromStart = e.a === q.star;
      gsap.set(e.line, { transformOrigin: fromStart ? '0% 50%' : '100% 50%', opacity: 1 });
      gsap.fromTo(e.line, { scaleX: 0 }, { scaleX: 1, duration: motion.reduced ? 0.2 : 0.4, delay: motion.reduced ? 0 : 0.1, ease: 'power2.out' });
    });
}

/** Пропуск или стёртый ответ: звезда тихо гаснет, линии к ней убираются. */
export function dim(i: number): void {
  held.delete(i);
  const q = QUESTIONS[i];
  const s = stars[i];
  s.halo.classList.remove('now', 'on');
  s.g.classList.remove('lit', 'now');
  gsap.to(s.core, { opacity: 0, scale: 0.7, duration: 0.2 });
  edges
    .filter((e) => e.group === q.group && (e.a === q.star || e.b === q.star))
    .forEach((e) => gsap.to(e.line, { scaleX: 0, duration: 0.2 }));
}

// ---------- созвездие собрано ----------

export function completeScene(gi: number): gsap.core.Timeline {
  const tl = gsap.timeline();
  const gEdges = edges.filter((e) => e.group === gi);
  // линии, у которых погашен конец, проступают призрачно
  gEdges.forEach((e) => {
    const both = isLit(gi * 7 + e.a) && isLit(gi * 7 + e.b);
    if (!both) gsap.set(e.line, { scaleX: 1, opacity: 0 });
  });
  if (motion.reduced) {
    tl.to(gEdges.map((e) => e.line), { opacity: (k: number) => (isLit(gi * 7 + gEdges[k].a) && isLit(gi * 7 + gEdges[k].b) ? 1 : 0.3), duration: 0.4 });
    tl.to(arts[gi], { opacity: 0.55, duration: 0.5 }, 0);
    return tl;
  }
  // вспышки по кругу
  gEdges.forEach((e, k) => {
    const both = isLit(gi * 7 + e.a) && isLit(gi * 7 + e.b);
    tl.fromTo(e.line, { opacity: 0.2 }, { opacity: both ? 1 : 0.3, duration: 0.35, ease: 'power1.out' }, k * 0.11);
  });
  const st = stars.slice(gi * 7, gi * 7 + 7);
  st.forEach((s, k) => {
    tl.fromTo(s.flare, { opacity: 0.75, scale: 0.4 }, { opacity: 0, scale: 1.3, duration: 0.5 }, k * 0.11 + 0.05);
  });
  tl.fromTo(arts[gi], { opacity: 0 }, { opacity: 0.55, duration: 1.1, ease: 'sine.out' }, 0.8);
  tl.add(() => live(gi, true), 1.7);
  tl.to({}, { duration: 1.3 }, 1.7);
  return tl;
}

function stopLive(gi: number): void {
  liveTl[gi]?.kill();
  liveTl[gi] = null;
}

/** Фигура оживает. loud: сцена сборки, с молнией по всему небу. */
export function live(gi: number, loud: boolean): void {
  if (liveTl[gi]) return;
  if (motion.reduced) return;
  const a = arts[gi];
  const q = (s: string) => a.querySelectorAll(s);
  const tl = gsap.timeline({ repeat: -1 });
  switch (gi) {
    case 0: {
      const bolt = q('.bolt');
      tl.to(bolt, { opacity: 0.8, duration: 0.05 })
        .to(bolt, { opacity: 0.1, duration: 0.07 })
        .to(bolt, { opacity: 0.6, duration: 0.05 })
        .to(bolt, { opacity: 0, duration: 0.6 })
        .to({}, { duration: 3.2 });
      if (loud) lightningFlash();
      break;
    }
    case 1: {
      const w = q('.window');
      const vol = q('.vol') as NodeListOf<SVGPathElement>;
      vol.forEach((p) => {
        const L = p.getTotalLength();
        gsap.fromTo(p, { strokeDasharray: L, strokeDashoffset: L, opacity: 0.75 }, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut' });
      });
      gsap.to(w, { opacity: 1, duration: 0.6, delay: 0.1, stagger: 0.35 });
      tl.to(w, { opacity: 0.75, duration: 1.4, ease: 'sine.inOut' }).to(w, { opacity: 1, duration: 1.6, ease: 'sine.inOut' });
      gsap.fromTo(q('.smoke'), { y: 2, opacity: 0 }, { y: -6, opacity: 0.6, duration: 2.4, repeat: -1, ease: 'sine.out' });
      break;
    }
    case 2: {
      // чашка наполняется снизу вверх
      gsap.fromTo(q('.tea'), { attr: { cy: 70, rx: 17 }, opacity: 0 }, { attr: { cy: 30, rx: 25 }, opacity: 0.85, duration: 1.4, ease: 'power2.out' });
      const beads = q('.bead');
      gsap.set(beads, { opacity: 0 });
      gsap.to(beads, { opacity: 1, duration: 0.25, stagger: 0.12, delay: 1.2 });
      gsap.to(beads, { opacity: 0.45, duration: 0.9, stagger: { each: 0.15, repeat: -1, yoyo: true }, delay: 2.2, ease: 'sine.inOut' });
      q('.steam').forEach((s, k) => {
        tl.fromTo(s, { y: 4, opacity: 0 }, { y: -8, opacity: 0.8, duration: 1.4, ease: 'sine.out' }, k * 0.6)
          .to(s, { y: -16, opacity: 0, duration: 1.2, ease: 'sine.in' }, k * 0.6 + 1.4);
      });
      break;
    }
    case 3: {
      // кошка сходит с неба на своё место
      if (loud) gsap.fromTo(lives[gi], { y: -16, opacity: 0.3 }, { y: 0, opacity: 1, duration: 1.1, ease: 'bounce.out' });
      const wh = q('.thin');
      gsap.set(wh, { transformOrigin: '50% 50%' });
      tl.to(wh, { scaleX: 1.08, duration: 0.12, yoyo: true, repeat: 1 }, 0.6);
      const eyes = q('.eye, .pupil');
      gsap.set(eyes, { transformOrigin: '50% 50%' });
      tl.to({}, { duration: 2.2 })
        .to(eyes, { scaleY: 0.08, duration: 0.09, ease: 'power2.in' })
        .to(eyes, { scaleY: 1, duration: 0.14, ease: 'power2.out' })
        .to({}, { duration: 1.6 })
        .to(eyes, { scaleY: 0.08, duration: 0.08 })
        .to(eyes, { scaleY: 1, duration: 0.12 })
        .to(eyes, { scaleY: 0.08, duration: 0.08 })
        .to(eyes, { scaleY: 1, duration: 0.12 });
      break;
    }
    case 4: {
      // одна вспышка, затем стая тянется за рыбкой
      gsap.fromTo(q('.flash'), { opacity: 0 }, { opacity: 0.55, duration: 0.25, yoyo: true, repeat: 1, ease: 'power2.out' });
      const sc = q('.school');
      gsap.fromTo(sc, { opacity: 0, x: 10 }, { opacity: 0.85, x: 0, duration: 0.8, stagger: 0.12, delay: 0.3 });
      gsap.to(sc, { y: (k) => (k % 2 ? 3 : -3), duration: 1.1, stagger: 0.15, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: 1.2 });
      tl.to(lives[gi], { x: -4, y: -1.5, duration: 1.6, ease: 'sine.inOut' })
        .to(lives[gi], { x: 2, y: 1, duration: 1.8, ease: 'sine.inOut' })
        .to(lives[gi], { x: 0, y: 0, duration: 1.2, ease: 'sine.inOut' });
      q('.bubble').forEach((b, k) => {
        gsap.fromTo(b, { y: 6, opacity: 0 }, { y: -10, opacity: 0.8, duration: 2.2, repeat: -1, delay: k * 0.7, ease: 'sine.out' });
      });
      break;
    }
    case 5: {
      // парус наполняется, и корабль чуть отрывается от созвездия
      const sail = q('.sail');
      gsap.set(sail, { svgOrigin: '51 46' });
      gsap.fromTo(sail, { scaleX: 0.15, opacity: 0 }, { scaleX: 1, opacity: 0.85, duration: 1.4, ease: 'back.out(1.6)' });
      if (loud) gsap.fromTo(lives[gi], { y: 0 }, { y: -7, duration: 1.6, ease: 'sine.inOut', yoyo: true, repeat: 1, delay: 0.6 });
      gsap.set(lives[gi], { svgOrigin: '50 80' });
      tl.to(lives[gi], { rotation: 3.5, duration: 1.8, ease: 'sine.inOut' })
        .to(lives[gi], { rotation: -3, duration: 2, ease: 'sine.inOut' })
        .to(lives[gi], { rotation: 0, duration: 1.2, ease: 'sine.inOut' });
      gsap.fromTo(q('.waves'), { x: 0 }, { x: -18, duration: 3, repeat: -1, ease: 'none' });
      break;
    }
  }
  liveTl[gi] = tl;
}

// ---------- карта и финал ----------

export function setPickable(on: boolean): void {
  svg.classList.toggle('picking', on);
  svg.setAttribute('aria-hidden', on ? 'false' : 'true');
  cons.forEach((c) => {
    c.classList.toggle('pickable', on);
    if (on) {
      c.setAttribute('role', 'button');
      c.setAttribute('tabindex', '0');
    } else {
      c.removeAttribute('role');
      c.removeAttribute('tabindex');
    }
  });
}

export function finale(): gsap.core.Timeline {
  const tl = gsap.timeline();
  if (motion.reduced) {
    tl.set(linkLines, { scaleX: 1, opacity: 0 }).to(linkLines, { opacity: 0.5, duration: 0.6 });
    return tl;
  }
  GROUPS.forEach((_, gi) => {
    tl.fromTo(stars.slice(gi * 7, gi * 7 + 7).map((s) => s.flare), { opacity: 0.6, scale: 0.4 }, { opacity: 0, scale: 1.4, duration: 0.6, stagger: 0.04 }, 1.2 + gi * 0.35);
  });
  tl.fromTo(linkLines, { scaleX: 0, opacity: 0.55 }, { scaleX: 1, duration: 0.7, stagger: 0.38, ease: 'power2.inOut' }, 1.4);
  return tl;
}

export function hideLinks(): void {
  gsap.set(linkLines, { scaleX: 0 });
}
export function showLinks(): void {
  gsap.set(linkLines, { scaleX: 1, opacity: 0.55 });
}
