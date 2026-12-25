// Шесть созвездий на одном небе. «Камера» наезжает на текущее созвездие
// и отъезжает, чтобы показать всю карту. Анимируются только transform и opacity.

import gsap from 'gsap';
import { GROUPS, QUESTIONS, edgesOf } from './questions';
import { isLit, litInGroup } from './store';
import { motion, onFrame } from './motion';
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
    isle(gi, con, defs);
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

    con.addEventListener('click', () => {
      if (!con.classList.contains('pickable') || dragged) return;
      if (document.activeElement === con) con.blur();
      if (orb.on) flyInto(gi);
      else picker?.(gi);
    });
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
  if (orb.on) {
    orb.rx = slot.w / slot.h < 1.3 ? 132 : 196;
    orbitCam(0);
  }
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

// ---------- карта: объёмное небо, которое поворачивают пальцем ----------

/** Цвет света каждого мира: гроза, зима, застолье, крыши, глубина, путь. */
const GLOW = ['#9db4ff', '#d4ecff', '#ffc27e', '#cdb6ff', '#72e6d2', '#ffb39c'];
/** Маленький силуэт мира на острове, в координатах созвездия (остров в 50 86). */
const ISLE_ART = [
  'M30 82 q-6 0 -6 -5 q0 -5 6 -5 q2 -6 9 -5 q5 -4 10 1 q7 -1 7 5 q5 1 4 5 q0 4 -5 4 Z M44 83 l-3 5 l3 0 l-3 6',
  'M34 84 q0 -10 10 -11 q10 1 10 11 Z M40 84 l0 -5 l8 0 l0 5 M58 85 q8 -7 16 -2 q4 1 6 2',
  'M28 84 l44 0 M33 84 l0 -4 M67 84 l0 -4 M30 80 l40 0 M50 80 l0 -9 M46 71 q4 -6 8 0 Z',
  'M26 85 l0 -7 l8 -7 l8 7 l0 7 M44 85 l0 -10 l10 -8 l10 8 l0 10 M66 85 l0 -6 l6 -5 l6 5 l0 6 M58 69 l0 -5',
  'M24 84 q6 -5 12 0 q6 5 12 0 q6 -5 12 0 q6 5 12 0 M44 77 q5 -4 10 0 q-5 4 -10 0 M54 77 l4 -3 l0 6 Z',
  'M26 86 q24 -4 48 0 M42 84 l16 0 l-3 3 l-10 0 Z M50 84 l0 -16 M51 69 q9 7 7 14 l-7 0 Z',
];
const orb = { on: false, yaw: 0.2, pitch: 0.36, vy: 0, auto: 1, flying: false, rx: 196 };
const conT = POS.map(([x, y]) => ({ x, y, s: 1, o: 1, z: 0 }));
let dragged = false;
let order = '';

const secretLights: SVGGElement[][] = [];
/** Найденные секреты: мир n >> 1, огонёк n & 1. */
export function setSecrets(list: number[]): void {
  secretLights.forEach((pair, w) => pair.forEach((s, k) => s.classList.toggle('on', list.includes(w * 2 + k))));
}

function isle(gi: number, con: SVGGElement, defs: SVGDefsElement): void {
  const id = 'isle' + gi;
  const rg = el('radialGradient', { id, cy: '0.35' }, defs);
  el('stop', { offset: '0', 'stop-color': GLOW[gi], 'stop-opacity': '0.95' }, rg);
  el('stop', { offset: '0.55', 'stop-color': GLOW[gi], 'stop-opacity': '0.35' }, rg);
  el('stop', { offset: '1', 'stop-color': GLOW[gi], 'stop-opacity': '0' }, rg);
  const g = el('g', { class: 'isle' }, con);
  // столб мягкого света над островом и сам остров: светлый верх и тёмный низ
  el('ellipse', { cx: 50, cy: 52, rx: 56, ry: 48, fill: `url(#${id})`, class: 'aura' }, g);
  el('path', { d: 'M8 86 q42 26 84 0 q-14 22 -42 30 q-28 -8 -42 -30 Z', class: 'rock' }, g);
  el('ellipse', { cx: 50, cy: 86, rx: 42, ry: 9, class: 'top', fill: GLOW[gi] }, g);
  el('path', { d: ISLE_ART[gi], class: 'mini-art' }, g);
  // огоньки найденных секретов на краю острова
  secretLights[gi] = [21, 79].map((x) => {
    const s = el('g', { class: 'sec' }, g);
    el('circle', { cx: x, cy: 88, r: 9, class: 'sec-halo' }, s);
    el('circle', { cx: x, cy: 88, r: 2.3, class: 'sec-core' }, s);
    return s;
  });
}

/** Положение мира на небесной сфере и его проекция в координаты карты. */
function project(gi: number): { x: number; y: number; s: number; o: number; z: number } {
  const lon = (gi * Math.PI) / 3, lat = gi % 2 ? -0.16 : 0.18;
  const a = lon + orb.yaw;
  const x = Math.sin(a) * Math.cos(lat), y = Math.sin(lat), z = Math.cos(a) * Math.cos(lat);
  const cp = Math.cos(orb.pitch), sp = Math.sin(orb.pitch);
  const y2 = y * cp - z * sp, z2 = y * sp + z * cp;
  const persp = 2.3 / (3.3 - z2);
  const s = 1.06 * persp;
  return { x: 215 + orb.rx * x * persp - 50 * s, y: 128 - 150 * y2 * persp - 46 * s, s, o: 0.34 + 0.66 * ((z2 + 1) / 2) ** 1.3, z: z2 };
}

function setCon(gi: number): void {
  const t = conT[gi];
  cons[gi].setAttribute('transform', `translate(${t.x.toFixed(2)} ${t.y.toFixed(2)}) scale(${t.s.toFixed(4)})`);
  cons[gi].style.opacity = t.o.toFixed(3);
}

function layoutOrbit(): void {
  GROUPS.forEach((_, gi) => {
    Object.assign(conT[gi], project(gi));
    setCon(gi);
  });
  // дальние миры рисуются раньше ближних; порядок меняется редко
  const ids = GROUPS.map((_, gi) => gi).sort((a, b) => conT[a].z - conT[b].z);
  const key = ids.join('');
  if (key !== order) {
    order = key;
    ids.forEach((gi) => cam.append(cons[gi]));
  }
}

let dragFrom: { x: number; y: number; yaw: number; pitch: number; t: number; lx: number } | null = null;
function onDown(e: PointerEvent): void {
  dragged = false;
  if (!orb.on || orb.flying) return;
  dragFrom = { x: e.clientX, y: e.clientY, yaw: orb.yaw, pitch: orb.pitch, t: performance.now(), lx: e.clientX };
  orb.vy = 0;
  orb.auto = 0;
}
function onMove(e: PointerEvent): void {
  if (!dragFrom) return;
  const dx = e.clientX - dragFrom.x, dy = e.clientY - dragFrom.y;
  if (!dragged && Math.hypot(dx, dy) > 8) dragged = true;
  if (!dragged) return;
  const k = 3.2 / Math.max(320, svg.clientWidth);
  orb.yaw = dragFrom.yaw + dx * k;
  if (e.pointerType === 'mouse') orb.pitch = Math.max(0.12, Math.min(0.72, dragFrom.pitch + dy * 0.003));
  const now = performance.now();
  orb.vy = ((e.clientX - dragFrom.lx) * k) / Math.max(0.008, (now - dragFrom.t) / 1000);
  dragFrom.lx = e.clientX;
  dragFrom.t = now;
  layoutOrbit();
}
function onUp(): void {
  if (!dragFrom) return;
  dragFrom = null;
  if (!dragged) orb.vy = 0;
}

let stopSpin: (() => void) | null = null;
let listening = false;

/** Включить объёмную карту: миры висят на сфере, её можно поворачивать пальцем. */
export function orbit(on: boolean, duration = 1.2): void {
  if (on === orb.on) return;
  orb.on = on;
  svg.classList.toggle('orbit', on);
  if (!listening) {
    listening = true;
    svg.addEventListener('pointerdown', onDown);
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onUp);
  }
  gsap.killTweensOf(conT);
  if (on) {
    gsap.killTweensOf(cons, 'opacity');
    orb.auto = motion.reduced ? 0 : 1;
    orb.flying = false;
    order = '';
    // на узком экране кольцо уже, чтобы миры были крупнее
    orb.rx = slot.w / slot.h < 1.3 ? 132 : 196;
    orbitCam(duration);
    const from = conT.map((t) => ({ ...t }));
    GROUPS.forEach((_, gi) => {
      const to = project(gi);
      if (!duration || motion.reduced) return;
      Object.assign(conT[gi], from[gi]);
      gsap.to(conT[gi], { ...to, duration, ease: 'power3.inOut', onUpdate: () => setCon(gi) });
    });
    let t0 = 0;
    stopSpin?.();
    stopSpin = onFrame((_t, dt) => {
      if (!orb.on) return;
      t0 += dt;
      if (duration && !motion.reduced && t0 < duration) return;
      if (!dragFrom && !orb.flying) {
        orb.vy *= Math.pow(0.04, dt);
        orb.auto = Math.min(1, orb.auto + dt * 0.25 * (motion.reduced ? 0 : 1));
        orb.yaw += (orb.vy + orb.auto * 0.09) * dt;
      }
      layoutOrbit();
    });
    if (!duration || motion.reduced) layoutOrbit();
  } else {
    stopSpin?.();
    stopSpin = null;
    // миры возвращаются на свои места на плоском небе
    POS.forEach(([x, y], gi) => {
      cam.append(cons[gi]);
      cons[gi].style.opacity = '';
      if (!duration || motion.reduced) {
        Object.assign(conT[gi], { x, y, s: 1, o: 1 });
        setCon(gi);
        cons[gi].style.opacity = '';
        return;
      }
      gsap.to(conT[gi], { x, y, s: 1, duration, ease: 'power3.inOut', onUpdate: () => {
        const t = conT[gi];
        cons[gi].setAttribute('transform', `translate(${t.x.toFixed(2)} ${t.y.toFixed(2)}) scale(${t.s.toFixed(4)})`);
      } });
    });
    order = '';
  }
}

/** Камера охватывает всё кольцо при любом повороте. */
function orbitCam(duration: number): void {
  const keep = orb.yaw;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k < 24; k++) {
    orb.yaw = (k / 24) * Math.PI * 2;
    GROUPS.forEach((_, gi) => {
      const p = project(gi);
      x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x + 100 * p.s); y1 = Math.max(y1, p.y + 112 * p.s);
    });
  }
  orb.yaw = keep;
  const t = target({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, 2.2);
  gsap.killTweensOf(camState);
  if (!duration || motion.reduced) {
    Object.assign(camState, t);
    applyCam();
  } else gsap.to(camState, { ...t, duration, ease: 'power3.inOut', onUpdate: applyCam });
}

export function refitOrbit(): void {
  if (orb.on) orbitCam(0);
}

/** Касание острова: небо разворачивает его к себе, и камера влетает внутрь. */
function flyInto(gi: number): void {
  if (orb.flying) return;
  orb.flying = true;
  if (motion.reduced) {
    picker?.(gi);
    return;
  }
  const lon = (gi * Math.PI) / 3;
  // ближайший поворот, при котором мир окажется спереди
  let target = -lon;
  while (target - orb.yaw > Math.PI) target -= Math.PI * 2;
  while (orb.yaw - target > Math.PI) target += Math.PI * 2;
  // второе касание сразу открывает вопрос
  const land = () => {
    removeEventListener('pointerdown', land, true);
    tl.kill();
    gsap.killTweensOf(camState);
    gsap.killTweensOf(cons, 'opacity');
    picker?.(gi);
  };
  const tl = gsap.timeline({ onComplete: land });
  addEventListener('pointerdown', land, true);
  tl.to(orb, { yaw: target, duration: 0.7, ease: 'power2.inOut', onUpdate: layoutOrbit });
  tl.add(() => {
    const t = conT[gi];
    const box = { x: t.x + 6 * t.s, y: t.y - 4 * t.s, w: 88 * t.s, h: 92 * t.s };
    const s = Math.min(slot.w / box.w, slot.h / box.h) * 1.6;
    gsap.to(camState, { s, x: slot.x + slot.w / 2 - (box.x + box.w / 2) * s, y: slot.y + slot.h / 2 - (box.y + box.h / 2) * s, duration: 0.6, ease: 'power2.in', onUpdate: applyCam });
    cons.forEach((c, k) => k !== gi && gsap.to(c, { opacity: 0, duration: 0.4 }));
  }, 0.55);
  tl.to({}, { duration: 0.55 });
}

// ---------- финал ----------

function placeCon(gi: number): void {
  const t = conT[gi];
  cons[gi].setAttribute('transform', `translate(${t.x.toFixed(2)} ${t.y.toFixed(2)}) scale(${t.s.toFixed(4)})`);
}

function orbitTarget() {
  const keep = orb.yaw;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k < 24; k++) {
    orb.yaw = (k / 24) * Math.PI * 2;
    GROUPS.forEach((_, gi) => {
      const p = project(gi);
      x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x + 100 * p.s); y1 = Math.max(y1, p.y + 112 * p.s);
    });
  }
  orb.yaw = keep;
  return target({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, 2.2);
}

/**
 * Финал. full: все звёзды горят, тогда созвездия проходят парадом и по сети бежит свет;
 * иначе финал короче и спокойнее. color: цвет из q04.
 */
export function finale(full: boolean, color: string): gsap.core.Timeline {
  const tl = gsap.timeline();
  svg.classList.toggle('wait', !full);
  if (motion.reduced) {
    tl.set(linkLines, { scaleX: 1, opacity: 0 }).to(linkLines, { opacity: full ? 0.55 : 0.3, duration: 0.6 });
    return tl;
  }
  const world = { ...target(WORLD, 2.2), m: 1 };
  // 1. созвездия поднимаются из своих миров
  POS.forEach(([x, y], gi) => {
    Object.assign(conT[gi], { x, y: y + 120, s: 0.8 });
    placeCon(gi);
    gsap.set(cons[gi], { opacity: 0 });
    const d = 0.2 + gi * (full ? 0.28 : 0.4);
    tl.to(conT[gi], { y, s: 1, duration: full ? 1.3 : 1.8, ease: full ? 'back.out(1.3)' : 'power2.out', onUpdate: () => placeCon(gi) }, d)
      .to(cons[gi], { opacity: 1, duration: 0.8 }, d)
      .fromTo(stars.slice(gi * 7, gi * 7 + 7).map((s) => s.flare), { opacity: 0.6, scale: 0.4 }, { opacity: 0, scale: 1.4, duration: 0.6, stagger: 0.05 }, d + 0.7);
  });
  let at = full ? 2.8 : 3;
  if (full) {
    // 2. парад: небо поворачивается каруселью, каждая фигура проходит спереди
    orb.rx = slot.w / slot.h < 1.3 ? 132 : 196;
    orb.pitch = 0.3;
    const yaw0 = 0.5;
    const ring = { k: 0 };
    const from = POS.map(([x, y]) => ({ x, y, s: 1 }));
    const blend = () => {
      orb.yaw = yaw0;
      GROUPS.forEach((_, gi) => {
        const p = project(gi), f = from[gi], k = ring.k;
        Object.assign(conT[gi], { x: f.x + (p.x - f.x) * k, y: f.y + (p.y - f.y) * k, s: 1 + (p.s - 1) * k });
        placeCon(gi);
        cons[gi].style.opacity = (1 + (p.o - 1) * k).toFixed(3);
      });
    };
    const spin = { yaw: yaw0 };
    tl.to(ring, { k: 1, duration: 0.9, ease: 'power2.inOut', onUpdate: blend }, at)
      .to(camState, { ...orbitTarget(), duration: 0.9, ease: 'power2.inOut', onUpdate: applyCam }, at)
      .to(labels, { opacity: 0, duration: 0.3 }, at)
      .to(spin, { yaw: yaw0 - Math.PI * 2, duration: 4, ease: 'sine.inOut', onUpdate: () => {
        orb.yaw = spin.yaw;
        layoutOrbit();
      } }, at + 0.9)
      .add(() => {
        ring.k = 1;
        orb.yaw = yaw0;
      }, at + 4.9)
      .to(ring, { k: 0, duration: 0.8, ease: 'power2.inOut', onUpdate: blend }, at + 4.9)
      .to(camState, { ...world, duration: 0.8, ease: 'power2.inOut', onUpdate: applyCam }, at + 4.9)
      .add(() => {
        cons.forEach((c, gi) => {
          c.style.opacity = '';
          Object.assign(conT[gi], from[gi]);
          placeCon(gi);
          cam.append(c);
        });
        order = '';
      }, at + 5.75);
    at += 5.9;
  }
  // 3. сеть: созвездия соединяются, по линиям бежит свет выбранного цвета
  tl.fromTo(linkLines, { scaleX: 0, opacity: full ? 0.6 : 0.3 }, { scaleX: 1, duration: 0.6, stagger: full ? 0.22 : 0.3, ease: 'power2.inOut' }, at);
  if (full) {
    const chain = [0, 1, 2, 5, 4, 3];
    chain.forEach((gi, k) => {
      const lines = edges.filter((e) => e.group === gi).map((e) => e.line);
      const d = at + 0.3 + k * 0.32;
      tl.to(lines, { stroke: color, duration: 0.25, stagger: 0.03 }, d)
        .to(lines, { stroke: '#ffe3d6', duration: 1.4, stagger: 0.03 }, d + 0.5)
        .fromTo(stars.slice(gi * 7, gi * 7 + 7).map((s) => s.flare), { opacity: 0.7, scale: 0.3, fill: color }, { opacity: 0, scale: 1.2, duration: 0.7, stagger: 0.04, clearProps: 'fill' }, d);
      const ln = linkLines[k];
      tl.to(ln, { stroke: color, opacity: 1, duration: 0.2 }, d + 0.15).to(ln, { stroke: '#ffe3d6', opacity: 0.55, duration: 1.2 }, d + 0.6);
    });
    at += 2.6;
  } else at += 1.6;
  tl.to({}, { duration: 0.01 }, at);
  return tl;
}

/** Экранные точки горящих звёзд: из них вылетают фонарики. */
export function litPoints(): { x: number; y: number }[] {
  return QUESTIONS.filter((_, i) => isLit(i)).map((q) => starPoint(q.index));
}

/** Звёзды становятся фонариками: само небо бледнеет, остаётся лёгкий след. */
export function fadeStars(to: number, duration: number): gsap.core.Tween {
  return gsap.to(svg, { opacity: to, duration, ease: 'sine.inOut' });
}
export function restoreStars(): void {
  gsap.killTweensOf(svg, 'opacity');
  gsap.set(svg, { opacity: 1 });
  svg.classList.remove('wait');
}

/** Рисунок собранного созвездия как отдельная SVG-картинка (для PNG). */
export function artImage(gi: number): string {
  const css: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const r of Array.from(rules)) {
      if (r instanceof CSSStyleRule && /^#heavens \.(art|bolt|window|vol|tea|flash|school|sail|bead|eye|pupil)/.test(r.selectorText) && !r.selectorText.includes(':')) {
        css.push(r.cssText.replace(/#heavens /g, '').replace(/vector-effect:[^;]+;/g, ''));
      }
    }
  }
  return `<svg xmlns="${NS}" viewBox="-4 -4 108 92" width="432" height="368"><style>${css.join('')}</style><g>${arts[gi].innerHTML}</g></svg>`;
}

export const SKY_POS = POS;
export const SKY_BOX = WORLD;

export function hideLinks(): void {
  gsap.set(linkLines, { scaleX: 0 });
}
export function showLinks(): void {
  gsap.set(linkLines, { scaleX: 1, opacity: 0.55 });
}
