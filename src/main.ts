import '@fontsource/golos-text/400.css';
import '@fontsource/golos-text/500.css';
import '@fontsource/golos-text/600.css';
import '@fontsource/philosopher/700.css';
import './styles.css';

import gsap from 'gsap';
import { COLORS, GROUPS, QUESTIONS, type FlatQuestion } from './questions';
import {
  answers, clean, current, drafts, filled, hadPlace, isLit, litCount, litInGroup, place, storage,
  sameContent, saveAnswers, saveDrafts, savePlace, stamp, type Draft, type View,
} from './store';
import { configured, enqueue, forgetKey, load, onAuthFail, onStatus, readKey, startSync } from './sync';
import { askTilt, clamp, haptic, motion, onFrame, sensor, startLoop, tiltAsks } from './motion';
import { initScene, setSky, sky, colorWave, shootingStar, hearthGlow, bridgeLights, SKY_OF_GROUP, SKY_DAWN, SKY_PRE_INTRO, figurePulse } from './scene';
import { calm, setFocusRect, startWorld, worldAnchor, worldTap } from './world';
import { burst, finishFlights, flySpark, initFx, rain, ring, twinkle } from './fx';
import { lantern, toyOn } from './toy';
import * as H from './heavens';
import { ambience, bridgeRun, chime, chord, dombra, hearth, setSound, sound, tink } from './audio';
import { hasVig, hideVig, initVig, poke, preload, showVig, sink, swirl, vigCenter } from './vig';
import { hexLab, mixLab, skyMod } from './world/palette';
import { ACTIVITY, hasPlay, playing, preloadPlay, startPlay, stopPlay } from './play';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $('stage');
const slot = $('slot');
const wrap = $('heavensWrap');
const svg = document.getElementById('heavens') as unknown as SVGSVGElement;

type Props = Record<string, any>;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const k in props) {
    if (k === 'class') e.className = props[k];
    else if (k.startsWith('on')) (e as any)[k] = props[k];
    else if (k in e && k !== 'list') (e as any)[k] = props[k];
    else e.setAttribute(k, props[k]);
  }
  e.append(...kids);
  return e;
}
const btn = (text: string, onclick: () => void, cls = '') => el('button', { type: 'button', class: cls, onclick }, text);

// ---------- сцены, которые можно пропустить касанием ----------

let scene: { finish: () => void } | null = null;
function playScene(tl: gsap.core.Timeline, tip = false): Promise<void> {
  scene?.finish();
  const tipEl = document.querySelector('.skip-tip') as HTMLElement | null;
  let tipTimer = 0;
  if (tip && tipEl && !motion.reduced) tipTimer = window.setTimeout(() => tipEl.classList.add('on'), 900);
  return new Promise((res) => {
    const done = () => {
      if (scene === me) scene = null;
      clearTimeout(tipTimer);
      tipEl?.classList.remove('on');
      res();
    };
    const me = {
      finish: () => {
        finishFlights();
        tl.progress(1);
        done();
      },
    };
    scene = me;
    tl.eventCallback('onComplete', done);
  });
}
const skipScene = () => scene?.finish();
addEventListener('pointerdown', skipScene, { capture: true });
addEventListener('keydown', (e) => {
  if (scene && !['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) skipScene();
}, { capture: true });

// ---------- раскладка и камера ----------

const SLOT_SMALL = '';
const SLOT_BIG = 'clamp(300px, 52dvh, 560px)';

const mainEl = $('main');

/** Вопрос со сценкой: созвездие сжато в шапку, место над панелью занимает сценка. */
const miniMode = () => place.v === 'q' && hasVig(QUESTIONS[place.i].group);
const MINI: H.CamOpt = { others: 0, m: 0.6 };

function layout(big: boolean): void {
  document.documentElement.style.setProperty('--slot', big ? SLOT_BIG : SLOT_SMALL || null);
  if (!big) document.documentElement.style.removeProperty('--slot');
  // от 900 px: созвездие и сценка слева, панель справа
  mainEl.classList.toggle('split', place.v === 'q' || place.v === 'g');
  mainEl.classList.toggle('vig-on', miniMode());
  const r = slot.getBoundingClientRect();
  setFocusRect(place.v === 'start' ? null : { x: r.left, y: r.top, w: r.width, h: r.height });
  const top = r.top + scrollY;
  wrap.style.height = Math.ceil(top + r.height + 36) + 'px';
  const vw = document.documentElement.clientWidth;
  if (big) {
    const w = Math.min(vw - 24, 980);
    H.setSlot({ x: (vw - w) / 2, y: top + 4, w, h: r.height - 8 });
  } else if (miniMode()) {
    const m = $('dots').getBoundingClientRect();
    H.setSlot({ x: m.left, y: m.top + scrollY, w: m.width, h: m.height });
  } else {
    H.setSlot({ x: r.left, y: top, w: r.width, h: r.height });
  }
}

let resizeTimer = 0;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    layout(place.v === 'map' || place.v === 'end');
    if (miniMode()) H.camera(QUESTIONS[place.i].group, 0, false, MINI);
    else H.refit();
  }, 150);
});

// ---------- шапка ----------

const STATUS: Record<string, string> = {
  none: '',
  saving: 'Сохраняю',
  saved: 'Сохранено',
  offline: 'Нет сети, сохраню позже',
  error: 'Не получилось, сохраню позже',
};
onStatus((s) => {
  const e = $('saveStatus');
  e.textContent = STATUS[s];
  e.classList.toggle('warn', s === 'offline' || s === 'error');
});

const soundBtn = $('soundBtn');
const syncSound = () => {
  soundBtn.setAttribute('aria-pressed', String(sound.on));
  document.querySelectorAll('.switch.snd').forEach((b) => b.setAttribute('aria-checked', String(sound.on)));
};
syncSound();
soundBtn.onclick = () => {
  setSound(!sound.on);
  syncSound();
  if (sound.on) chime(2);
};
$('mapBtn').onclick = () => go('map');

function header(): void {
  const { v, i } = place;
  const q = QUESTIONS[i];
  $('mapBtn').hidden = v === 'start' || v === 'map' || v === 'end';
  $('where').textContent =
    v === 'q' ? `${GROUPS[q.group].name}: ${q.star + 1} из 7` : v === 'start' ? '42 вопроса, 6 созвездий' : `Звёзд зажжено: ${litCount()} из 42`;
  dots(v === 'q' ? q : null);
}

/** Семь точек под названием созвездия: горят отвеченные, мерцает текущая. */
function dots(q: FlatQuestion | null): void {
  const box = $('dots');
  const mini = !!q && hasVig(q.group);
  box.classList.toggle('mini', mini);
  box.parentElement!.classList.toggle('with-mini', mini);
  if (!q || mini) {
    box.replaceChildren();
    delete box.dataset.g;
    return;
  }
  const base = q.group * 7;
  if (box.dataset.g !== String(q.group) || box.children.length !== 7) {
    box.dataset.g = String(q.group);
    box.replaceChildren(...[0, 1, 2, 3, 4, 5, 6].map(() => el('i')));
    if (!motion.reduced) gsap.from(box.children, { scale: 0, opacity: 0, duration: 0.4, stagger: 0.05, ease: 'back.out(3)', clearProps: 'all' });
  }
  [...box.children].forEach((d, k) => {
    d.classList.toggle('lit', isLit(base + k));
    d.classList.toggle('now', k === q.star);
  });
}

// ---------- появление текста ----------

/** Заголовок разбивается на строки, строки всплывают по очереди с лёгким размытием. */
function splitLines(h: HTMLElement): HTMLElement[][] {
  const words = (h.textContent ?? '').split(/\s+/).filter(Boolean);
  h.textContent = '';
  const spans = words.map((w, k) => {
    const s = el('span', { class: 'line' }, w);
    h.append(s, k < words.length - 1 ? ' ' : '');
    return s;
  });
  const lines: HTMLElement[][] = [];
  let lastTop = -Infinity;
  for (const s of spans) {
    const top = s.offsetTop;
    if (Math.abs(top - lastTop) > 4) lines.push([]);
    lines[lines.length - 1].push(s);
    lastTop = top;
  }
  return lines;
}

function reveal(nodes: HTMLElement[], heading?: HTMLElement, delay = 0): gsap.core.Timeline {
  const tl = gsap.timeline({ delay });
  if (motion.reduced) {
    tl.from(stage, { opacity: 0, duration: 0.25 });
    return tl;
  }
  let t = 0;
  if (heading) {
    const lines = splitLines(heading);
    lines.forEach((line, k) => {
      tl.from(line, { opacity: 0, y: 14, filter: 'blur(6px)', duration: 0.42, ease: 'power2.out', clearProps: 'filter,transform' }, k * 0.07);
    });
    t = Math.min(0.26, lines.length * 0.07);
  }
  nodes.forEach((n, k) => {
    tl.from(n, { opacity: 0, y: 16, duration: 0.38, ease: 'power2.out', clearProps: 'transform' }, t + k * 0.06);
  });
  return tl;
}

function show(nodes: HTMLElement[], heading?: HTMLElement, delay = 0): gsap.core.Timeline {
  gsap.killTweensOf(stage);
  gsap.set(stage, { opacity: 1, y: 0 });
  stage.replaceChildren(...nodes);
  return reveal(nodes.filter((n) => n !== heading), heading, delay);
}

// ---------- переходы ----------

function go(v: View, i = place.i, extra: RenderOpts = {}): void {
  scene?.finish();
  const prevGroup = QUESTIONS[place.i].group;
  const prevView = place.v;
  place.v = v;
  place.i = i;
  if (v === 'q') place.max = Math.max(place.max, i);
  savePlace();
  render({ from: prevView, prevGroup, ...extra });
}

/** keepCam: камеру ведёт сцена зажигания звезды, не трогать. */
interface RenderOpts { from?: View; prevGroup?: number; boot?: boolean; keepCam?: boolean }

function render(o: RenderOpts = {}): void {
  const { v, i } = place;
  const q = QUESTIONS[i];
  header();
  const big = v === 'map' || v === 'end';
  wrap.classList.toggle('wide', big);
  layout(big);
  H.setPickable(v === 'map' || v === 'end');
  if (v !== 'end') {
    H.hideLinks();
    H.restoreStars();
    toyOn(false);
    sky.home = false;
    stage.classList.remove('quiet-end');
  }
  H.paint(v === 'q' ? i : -1, place.done);

  const camDur = o.boot ? 0 : 1.2;
  if (v !== 'q' || !hasVig(q.group)) hideVig();
  if (v !== 'g') stopPlay();
  syncSkyMods(v === 'q' ? q.id : '');
  if (v !== 'map') H.orbit(false, camDur);
  if (v === 'q' || v === 'g') {
    const same = o.from === 'q' && o.prevGroup === q.group;
    if (!o.keepCam) {
      if (miniMode()) H.camera(q.group, same ? 0.5 : camDur, false, MINI);
      else H.camera(q.group, same ? 0 : camDur);
    }
    if (q.group + 1 < GROUPS.length) preload(q.group + 1);
    // перелёт в другой мир длится 2.5 с, одним движением камеры
    setSky(SKY_OF_GROUP[q.group], o.boot ? 0 : 2.5);
  } else if (v === 'map') {
    H.camera('world', camDur);
    H.orbit(true, camDur);
    setSky(SKY_OF_GROUP[q.group], o.boot ? 0 : 3.5);
  } else if (v === 'start') {
    H.camera('world', camDur, false);
  }

  if (v === 'start') showStart();
  if (v === 'q') showQuestion(q);
  if (v === 'g') showGroup(q.group, false);
  if (v === 'map') showMap();
  if (v === 'end') showEnd(!o.boot);
  if (!o.boot && v !== 'end') scrollTo({ top: 0, behavior: motion.reduced ? 'auto' : 'smooth' });
}

// ---------- экраны ----------

const START_HINT =
  'Правильных ответов нет, любой вопрос можно пропустить. Когда ты зажигаешь звезду, ответ сразу приходит мне. Передумаешь, его всегда можно изменить или стереть.';

function startNodes(): { h: HTMLElement; nodes: HTMLElement[] } {
  const h = el('h1', {}, '42 звезды о тебе');
  const resumable = () => litCount() > 0 || place.max >= 0;
  const go1 = btn(resumable() ? 'Продолжить' : 'Зажечь первую', () => {
    if (!resumable()) go('q', 0);
    else if (place.max >= 41 && place.done.includes(5)) go('map');
    else go('q', Math.min(place.i, 41));
  });
  go1.id = 'go';
  const nodes = [
    h,
    soundSwitch(),
    ...tiltSwitch(),
    el('p', { class: 'lead' }, 'Небо пока пустое. Каждый твой ответ зажигает звезду, а семь звёзд складываются в созвездие. Какое именно, узнаешь, когда соберёшь.'),
    el('p', { class: 'hint' }, START_HINT),
    el('div', { class: 'row' }, go1),
  ];
  return { h, nodes };
}

function showStart(): void {
  const { h, nodes } = startNodes();
  show(nodes, h);
}

/** Переключатель «Со звуком» прямо под заголовком входа; по умолчанию выключен. */
function soundSwitch(): HTMLElement {
  const b = el('button', { type: 'button', class: 'switch snd', role: 'switch', 'aria-checked': String(sound.on) },
    el('span', { class: 'knob', 'aria-hidden': 'true' }), 'Со звуком');
  b.onclick = () => {
    setSound(!sound.on);
    syncSound();
    if (sound.on) chime(2);
  };
  return b;
}

/** iPhone отдаёт датчик наклона только по нажатию. На остальных устройствах переключатель не нужен. */
function tiltSwitch(): HTMLElement[] {
  if (!tiltAsks() || motion.reduced) return [];
  const msg = el('p', { class: 'hint tilt-msg', role: 'status' });
  const b = el('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(sensor.on) },
    el('span', { class: 'knob', 'aria-hidden': 'true' }), 'Двигать небо наклоном');
  b.onclick = async () => {
    const want = !sensor.on;
    const on = await askTilt(want);
    b.setAttribute('aria-checked', String(on));
    msg.textContent = want && !on ? 'Телефон не разрешил следить за наклоном. Небо двигается и пальцем.' : '';
  };
  return [b, msg];
}

/** Заголовок собирается из пыли: буквы слетаются с разных сторон и проступают из размытия. */
function dust(h: HTMLElement): gsap.core.Timeline {
  const text = h.textContent ?? '';
  h.textContent = '';
  const letters: HTMLElement[] = [];
  for (const word of text.split(' ')) {
    if (h.childNodes.length) h.append(' ');
    const w = el('span', { class: 'word' });
    for (const ch of word) {
      const l = el('span', { class: 'dust' }, ch);
      letters.push(l);
      w.append(l);
    }
    h.append(w);
  }
  const tl = gsap.timeline();
  letters.forEach((l, k) => {
    const a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 140;
    tl.fromTo(l,
      { opacity: 0, x: Math.cos(a) * r, y: Math.sin(a) * r * 0.6, scale: 0.3, filter: 'blur(8px)' },
      { opacity: 1, x: 0, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.1, ease: 'expo.out', clearProps: 'transform,filter' },
      0.03 * k + Math.random() * 0.15);
  });
  return tl;
}

/**
 * Первый вход: чёрное небо и одна точка света. Касание (или 4 секунды тишины): вспышка,
 * рождаются звёзды, камера опускается к реке, из пыли собирается заголовок. Всего до 6 секунд.
 * Повторный вход: короткая версия на секунду.
 */
function intro(): void {
  const { h, nodes } = startNodes();
  stage.replaceChildren(...nodes);
  const top = $('top');
  if (motion.reduced) {
    sky.t = 1;
    gsap.from([stage, wrap], { opacity: 0, duration: 0.3 });
    return;
  }
  if (hadPlace || storage.get('z42:seen', 0)) {
    sky.t = 1;
    sky.intro = 0.3;
    gsap.to(sky, { intro: 1, duration: 1, ease: 'power1.out' });
    gsap.from([stage, wrap, top], { opacity: 0, duration: 0.6, stagger: 0.1 });
    return;
  }
  sky.t = SKY_PRE_INTRO;
  sky.intro = 0;
  sky.hills = 0;
  gsap.set([stage, wrap, top], { opacity: 0 });
  // чёрное небо: завеса над миром, пока не коснулись звезды
  const veil = el('div', { class: 'veil', 'aria-hidden': 'true' });
  document.body.append(veil);
  const seed = el('button', { type: 'button', class: 'seed' }, el('span', { class: 'seed-dot', 'aria-hidden': 'true' }), el('span', { class: 'seed-cap' }, 'Коснись звезды'));
  document.body.append(seed);
  gsap.fromTo(seed, { opacity: 0 }, { opacity: 1, duration: 1.2, ease: 'sine.out' });
  let begun = false;
  const begin = () => {
    if (begun) return;
    begun = true;
    clearTimeout(auto);
    storage.set('z42:seen', 1);
    // вспышка от звезды, сама точка растворяется
    const flash = el('div', { class: 'flash', 'aria-hidden': 'true' });
    document.body.append(flash);
    gsap.fromTo(flash, { opacity: 0.9 }, { opacity: 0, duration: 0.9, ease: 'power2.out', onComplete: () => flash.remove() });
    gsap.to(seed, { opacity: 0, scale: 1.6, duration: 0.5, ease: 'power2.out', onComplete: () => seed.remove() });
    chime(4);
    const tl = gsap.timeline();
    // звёзды проступают сквозь редеющую темноту, потом темнота уходит вниз: камера опускается к реке
    tl.to(veil, { opacity: 0.45, duration: 0.9, ease: 'power1.out' }, 0)
      .to(veil, { yPercent: 100, duration: 2.2, ease: 'power2.inOut' }, 0.8)
      .add(() => veil.remove(), 3.1)
      .to(sky, { intro: 1, duration: 1.5, ease: 'power2.out' }, 0.05)
      .to(sky, { t: 1, duration: 3.1, ease: 'sine.inOut' }, 0.15)
      .to(sky, { hills: 1, duration: 1.5, ease: 'power3.out' }, 1.3)
      .to(wrap, { opacity: 1, duration: 0.8 }, 2.2)
      .set(stage, { opacity: 1 }, 2.3)
      .add(dust(h), 2.3)
      .add(reveal(nodes.filter((n) => n !== h)), 3.7)
      .to(top, { opacity: 1, duration: 0.6 }, 4.1)
      .add(() => bridgeLights(), 3.3);
    playScene(tl, true).then(() => {
      gsap.set([stage, wrap, top], { opacity: 1 });
      veil.remove();
    });
  };
  const auto = window.setTimeout(begin, 4000);
  seed.addEventListener('click', begin);
}

function shortIntro(): void {
  if (motion.reduced) return;
  sky.intro = 0.5;
  gsap.to(sky, { intro: 1, duration: 0.9, ease: 'power1.out' });
  gsap.from(wrap, { opacity: 0, duration: 0.8 });
}

// ---------- вопрос ----------

/** Защита от двойного нажатия: один вопрос подтверждается один раз. */
let stepped = -1;

function nextLabel(q: FlatQuestion, d: Draft): { text: string; quiet: boolean } {
  const prev = answers[q.id];
  const has = filled(d);
  if (!has) return prev && filled(prev) ? { text: 'Стереть ответ', quiet: true } : { text: 'Пропустить', quiet: true };
  if (prev && filled(prev)) return sameContent(clean(d), prev) ? { text: 'Дальше', quiet: false } : { text: 'Обновить ответ', quiet: false };
  return { text: 'Зажечь звезду', quiet: false };
}

let holdAt = 0;

function showQuestion(q: FlatQuestion): void {
  stepped = -1;
  holdAt = 0;
  const d: Draft = current(q.id);
  if (hasVig(q.group)) showVig(q.group, q.id, d);
  const h = el('h2', { id: 'qh', tabindex: '-1' }, q.text);
  const next = el('button', { type: 'button', id: 'next' });
  const ember = el('span', { class: 'ember', 'aria-hidden': 'true' }, el('b', {}, el('i')));
  const box = el('div', { class: 'box' });

  const update = (persist = true) => {
    if (persist) {
      drafts[q.id] = d;
      saveDrafts();
    }
    if (persist) poke(0.35);
    const l = nextLabel(q, d);
    next.textContent = l.text;
    next.className = l.quiet ? 'quiet' : '';
    const len = (d.t ?? '').trim().length;
    const choice = Array.isArray(d.v) ? d.v.length / 3 : d.v != null ? 1 : 0;
    const e = clamp(0.22 + Math.log(1 + len) / Math.log(500) * 0.78 + choice * 0.4);
    ember.style.setProperty('--e', e.toFixed(2));
    // искра у поля роняет огоньки, пока пишешь
    if (persist && len > typed) {
      const now = performance.now();
      if (now - lastSpark > 260 && ember.isConnected) {
        lastSpark = now;
        const r = ember.getBoundingClientRect();
        twinkle(r.left + r.width / 2, r.top + r.height / 2, 2, 46);
      }
    }
    typed = len;
  };
  let typed = (d.t ?? '').trim().length;
  let lastSpark = 0;
  next.onclick = () => step(q.index);
  // долгое нажатие даёт вспышку ярче
  next.onpointerdown = () => (holdAt = performance.now());

  const note = (ph: string) => {
    const f = el('input', {
      type: 'text', id: 'note', value: d.t ?? '', placeholder: ph, maxLength: 10000, autocomplete: 'off',
      'aria-label': ph,
      oninput: (e: Event) => { d.t = (e.target as HTMLInputElement).value; update(); },
      onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); step(q.index); } },
    });
    return el('div', { class: 'field' }, f, ember);
  };

  if (q.kind === 'text' || q.kind === 'phrase') {
    const f = el('textarea', {
      id: 'answer', value: d.t ?? '', maxLength: 10000, rows: q.kind === 'phrase' ? 3 : 5,
      placeholder: q.kind === 'phrase' ? q.hint! : 'Рассказывай, как рассказала бы вслух',
      'aria-labelledby': 'qh',
      class: q.kind === 'phrase' ? 'short' : '',
      oninput: (e: Event) => { d.t = (e.target as HTMLTextAreaElement).value; update(); },
      onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); step(q.index); } },
    });
    box.append(el('div', { class: 'field' }, f, ember));
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) setTimeout(() => f.isConnected && f.focus({ preventScroll: true }), 600);
  }

  if (q.kind === 'choice' || q.kind === 'color') {
    const isColor = q.kind === 'color';
    const w = el('div', { class: isColor ? 'cols' : 'opts', role: 'group', 'aria-labelledby': 'qh' });
    const items = isColor ? COLORS.map((c) => c[0]) : q.options!;
    const sync = () => {
      [...w.children].forEach((b, n) => b.setAttribute('aria-pressed', String(d.v === items[n])));
      w.classList.toggle('chosen', d.v != null);
    };
    items.forEach((t, n) => {
      const b = btn(isColor ? '' : t, () => {
        d.v = d.v === t ? null : t;
        sync();
        update();
        if (d.v != null) {
          if (!motion.reduced) gsap.fromTo(b, { scale: 0.95 }, { scale: 1, duration: 0.25, ease: 'back.out(4)', clearProps: 'transform' });
          sparkleOn(b);
          haptic(10);
          poke(1);
          if (isColor) colorWave(COLORS[n][1]);
        }
        if (isColor) tintTo(d.v as string | null);
      });
      if (isColor) {
        b.style.background = COLORS[n][1];
        b.setAttribute('aria-label', t);
        b.title = t;
      }
      w.append(b);
    });
    sync();
    box.append(w, note(isColor ? 'Почему именно этот?' : 'Почему? Или свой вариант'));
  }

  if (q.kind === 'multi') {
    if (!Array.isArray(d.v)) d.v = [];
    const list = d.v as string[];
    const w = el('div', { class: 'tags', role: 'group', 'aria-labelledby': 'qh' });
    const sync = () => {
      [...w.children].forEach((b) => b.setAttribute('aria-pressed', String(list.includes(b.textContent!))));
      w.classList.toggle('full', list.length >= 3);
    };
    q.options!.forEach((t) => {
      const b = btn(t, () => {
        const k = list.indexOf(t);
        if (k >= 0) list.splice(k, 1);
        else {
          if (list.length > 2) list.shift();
          list.push(t);
          if (!motion.reduced) gsap.fromTo(b, { scale: 0.93 }, { scale: 1, duration: 0.25, ease: 'back.out(4)', clearProps: 'transform' });
          sparkleOn(b);
          haptic(10);
          poke(1);
        }
        sync();
        update();
      });
      w.append(b);
    });
    sync();
    box.append(w, note('Добавь своё слово или пример'));
  }

  if (q.kind === 'scale') box.append(scaleWidget(q, d, () => update(), !hasVig(q.group)), note('Расскажи подробнее, если хочется'));
  if (q.id === 'q02' && typeof d.v === 'number') dayTo(d.v / 100);
  if (q.id === 'q04') tintTo(typeof d.v === 'string' ? d.v : null);

  update(false);
  const row = el('div', { class: 'row' }, next);
  if (q.index > 0) row.append(btn('Назад', () => stepped !== q.index && go('q', q.index - 1), 'quiet'));
  show([h, box, row], h);
}

function sparkleOn(b: HTMLElement): void {
  const r = b.getBoundingClientRect();
  twinkle(r.left + r.width * (0.2 + Math.random() * 0.6), r.top + 4, 5, 70);
}

function scaleWidget(q: FlatQuestion, d: Draft, changed: () => void, withArc = true): HTMLElement {
  const NS = 'http://www.w3.org/2000/svg';
  const arc = el('div', { class: 'arc', 'aria-hidden': 'true' });
  arc.innerHTML =
    `<svg class="path" viewBox="0 0 100 50" preserveAspectRatio="none"><path d="M2 46 Q50 -30 98 46"/></svg>` +
    `<svg class="moon" viewBox="0 0 30 30"><defs><clipPath id="mclip"><circle cx="15" cy="15" r="12"/></clipPath>` +
    `<radialGradient id="mglow"><stop offset="0" stop-color="#fff3ea" stop-opacity=".5"/><stop offset="1" stop-color="#fff3ea" stop-opacity="0"/></radialGradient></defs>` +
    `<circle cx="15" cy="15" r="15" fill="url(#mglow)"/><circle cx="15" cy="15" r="12" fill="#fff1e2"/>` +
    `<circle class="shade" cx="25" cy="13" r="12" fill="#1a1d4a" clip-path="url(#mclip)"/></svg>`;
  void NS;
  const moon = arc.querySelector('.moon') as SVGSVGElement;
  const shade = arc.querySelector('.shade') as SVGCircleElement;
  const range = el('input', {
    type: 'range', id: 'range', min: 0, max: 100, step: 1, value: String(typeof d.v === 'number' ? d.v : 50),
    'aria-label': `${q.text} От «${q.options![0]}» до «${q.options![1]}»`,
    class: typeof d.v === 'number' ? '' : 'untouched',
  });
  const place = () => {
    const p = Number(range.value) / 100;
    const w = arc.clientWidth || 300;
    // луна идёт по той же дуге, что нарисована пунктиром
    const y = (1 - p) * (1 - p) * 46 + 2 * (1 - p) * p * -30 + p * p * 46;
    const x = 0.02 * w + p * 0.96 * w;
    moon.style.transform = `translate(${(x - 15).toFixed(1)}px, ${(14 + y - 15).toFixed(1)}px)`;
    const phase = Math.abs(p - 0.5) * 2;
    shade.setAttribute('cx', String(15 + (p < 0.5 ? -1 : 1) * (30 - 21 * phase)));
    moon.classList.toggle('idle', typeof d.v !== 'number');
  };
  range.oninput = () => {
    d.v = Number(range.value);
    range.classList.remove('untouched');
    place();
    if (q.id === 'q02') dayTo(d.v / 100);
    changed();
  };
  requestAnimationFrame(place);
  new ResizeObserver(place).observe(arc);
  return el('div', { class: 'scale' }, ...(withArc ? [arc] : []), range, el('div', { class: 'ends', 'aria-hidden': 'true' }, el('span', {}, q.options![0]), el('span', {}, q.options![1])));
}

/** Подтверждение ответа: данные сразу в очередь, анимация не ждёт сервера. */
function step(i: number): void {
  if (stepped === i || place.v !== 'q' || place.i !== i) return;
  stepped = i;
  const q = QUESTIONS[i];
  const d = clean(current(q.id));
  const prev = answers[q.id];
  const had = filled(prev);
  const has = filled(d);
  let kind: 'new' | 'update' | 'same' | 'erase' | 'skip';
  if (has) kind = !had ? 'new' : sameContent(d, prev) ? 'same' : 'update';
  else kind = had ? 'erase' : 'skip';

  if (kind === 'new' || kind === 'update') {
    const now = stamp();
    answers[q.id] = { ...d, createdAt: prev?.createdAt ?? now, updatedAt: now };
    saveAnswers();
    enqueue(q, answers[q.id], now);
  } else if (kind === 'erase') {
    const now = stamp();
    delete answers[q.id];
    saveAnswers();
    enqueue(q, null, now);
  }
  delete drafts[q.id];
  saveDrafts();

  const nextBtn = $('next');
  const btnRect = nextBtn.getBoundingClientRect();
  const strong = holdAt > 0 && performance.now() - holdAt > 400;
  (document.activeElement as HTMLElement | null)?.blur?.();
  const lit = kind === 'new' || kind === 'update';
  const mini = miniMode();
  const vc = vigCenter();

  if (lit) {
    H.hold(i);
    // сценка закручивается в точку света, искра летит в созвездие
    const from = vc ?? { x: btnRect.left + btnRect.width / 2, y: btnRect.top + btnRect.height / 2 };
    const lag = vc && !motion.reduced ? 0.3 : 0;
    if (vc) swirl();
    if (mini) openMini(q.group, q.star === 6);
    gsap.delayedCall(lag, () => {
      if (vc) twinkle(from.x, from.y, strong ? 10 : 5, 30);
      flySpark(from, () => H.starPoint(i), 0.6, () => {
        H.ignite(i, strong);
        const p = H.starPoint(i);
        burst(p.x, p.y, strong ? 46 : 22);
        if (strong) ring(p.x, p.y, 56);
        chime(q.star);
        haptic(15);
      });
    });
    if (kind === 'new' && i % 5 === 2) setTimeout(shootingStar, 1100);
  } else {
    if (vc) sink();
    if (kind === 'erase') H.dim(i);
  }

  if (q.star === 6) {
    // звезда долетает, затем сцена сборки созвездия
    gsap.to(stage, { opacity: 0, y: -8, duration: 0.25 });
    scrollTo({ top: 0, behavior: motion.reduced ? 'auto' : 'smooth' });
    const wait = lit ? (vc ? 1.3 : 1.05) : 0.45;
    const tl = gsap.timeline().to({}, { duration: motion.reduced ? 0.4 : wait });
    playScene(tl).then(() => {
      place.v = 'g';
      place.max = Math.max(place.max, i);
      savePlace();
      header();
      hideVig();
      layout(false);
      if (mini) H.camera(q.group, motion.reduced ? 0 : 0.9);
      H.paint(-1, place.done);
      showGroup(q.group, true, mini && !motion.reduced ? 0.55 : 0);
    });
  } else {
    gsap.to(stage, {
      opacity: 0, y: -10, duration: motion.reduced ? 0.01 : 0.2, ease: 'power1.in',
      onComplete: () => go('q', i + 1, { keepCam: mini }),
    });
    scrollTo({ top: 0, behavior: motion.reduced ? 'auto' : 'smooth' });
  }
}

/** Миниатюра в шапке на мгновение раскрывается навстречу искре. */
function openMini(g: number, last: boolean): void {
  if (motion.reduced) return;
  const m = $('dots').getBoundingClientRect();
  const w = Math.min(190, innerWidth * 0.46);
  H.setSlot({ x: m.left - 4, y: m.top + scrollY - 2, w, h: w * 0.84 });
  H.camera(g, 0.38, false, { others: 0, m: 0.8 });
  if (last) return;
  setTimeout(() => {
    if (!miniMode() || QUESTIONS[place.i].group !== g) return;
    layout(false);
    H.camera(g, 0.5, false, MINI);
  }, 1150);
}

// ---------- небо отвечает на q02 и q04 ----------

/** q02: шкала двигает время суток всего неба, пока открыт вопрос. */
function dayTo(p: number): void {
  skyMod.day = p;
  gsap.to(skyMod, { dayK: 1, duration: 0.5, ease: 'power2.out', overwrite: 'auto' });
}

let tintName: string | null = null;

/** q04: выбранный цвет остаётся сиянием в небе до конца анкеты. */
function tintTo(name: string | null): void {
  if (name === tintName) return;
  tintName = name;
  const c = COLORS.find((x) => x[0] === name);
  gsap.killTweensOf(skyMod, 'tintK');
  if (!c) {
    gsap.to(skyMod, { tintK: 0, duration: 1.2 });
    return;
  }
  // чёрный в сложении света пропадает, вместо него глубокий фиалковый
  const to = hexLab(name === 'Чёрный' ? '#7d6fd6' : c[1]);
  const from = skyMod.tint.slice() as typeof to, k0 = skyMod.tintK;
  const kMax = name === 'Белый' ? 0.7 : 1;
  const p = { f: 0 };
  gsap.to(p, {
    f: 1, duration: motion.reduced ? 0.3 : 1.4, ease: 'sine.inOut',
    onUpdate: () => {
      skyMod.tint = k0 < 0.05 ? to : mixLab(from, to, p.f);
      skyMod.tintK = k0 + (kMax - k0) * p.f;
    },
  });
}

function syncSkyMods(qid: string): void {
  if (qid !== 'q02' && skyMod.dayK > 0) gsap.to(skyMod, { dayK: 0, duration: 1.5, ease: 'sine.inOut', overwrite: 'auto' });
  if (qid !== 'q04') {
    const a = answers['q04'];
    tintTo(a && typeof a.v === 'string' ? a.v : null);
  }
}

// ---------- созвездие собрано ----------

function figureTitle(g: number): string {
  const f = GROUPS[g].figure;
  return 'Это ' + f.charAt(0).toLowerCase() + f.slice(1);
}

function showGroup(g: number, play: boolean, delay = 0): void {
  const last = g === 5;
  const firstTime = !place.done.includes(g);
  if (firstTime) {
    place.done.push(g);
    savePlace();
  }
  const h = el('h2', {}, figureTitle(g));
  const act = hasPlay(g) ? el('p', { class: 'act' }, ACTIVITY[g]) : null;
  if (act) preloadPlay(g);
  const nodes = [
    h,
    el('p', { class: 'lead' }, GROUPS[g].words),
    ...(act ? [act] : []),
    el('div', { class: 'row' },
      btn(last ? 'Посмотреть всё небо' : `Дальше: ${GROUPS[g + 1].name}`, () => (last ? go('end') : go('q', g * 7 + 7))),
      btn('Назад', () => go('q', g * 7 + 6), 'quiet')),
  ];
  gsap.set(stage, { opacity: 1, y: 0 });
  if (!play) {
    H.paint(-1, place.done);
    show(nodes, h);
    if (act) startPlay(g);
    return;
  }
  stage.replaceChildren(...nodes);
  gsap.set(nodes, { opacity: 0 });
  // пустая панель не висит на экране, пока собирается созвездие
  gsap.set(stage, { opacity: 0, y: 14 });
  const tl = gsap.timeline();
  tl.add(H.completeScene(g), delay);
  tl.add(() => dombra(g), delay + 0.15);
  tl.add(() => figurePulse(g), delay + 0.4);
  tl.to(stage, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' }, delay + 1.05);
  tl.add(() => {
    gsap.set(nodes, { opacity: 1 });
    reveal(nodes.filter((n) => n !== h), h);
  }, delay + 1.2);
  playScene(tl).then(() => {
    gsap.set(stage, { opacity: 1, y: 0 });
    H.live(g, false);
    if (act && place.v === 'g') startPlay(g);
  });
}

// ---------- карта и финал ----------

function pickGroup(g: number): void {
  const firstDark = [0, 1, 2, 3, 4, 5, 6].find((j) => !isLit(g * 7 + j));
  go('q', g * 7 + (firstDark ?? 0));
}

const groupNote = (gi: number) => (litInGroup(gi) === 7 ? GROUPS[gi].figure.toLowerCase() : `${litInGroup(gi)} из 7`);

function pickList(): HTMLElement {
  return el('div', { class: 'picklist', role: 'group', 'aria-label': 'Созвездия' },
    ...GROUPS.map((g, gi) => {
      const b = btn('', () => pickGroup(gi));
      b.append(g.name, el('small', {}, groupNote(gi)));
      return b;
    }));
}

function answersText(): string {
  let out = '42 звезды о тебе\n';
  GROUPS.forEach((g, a) => {
    let s = '';
    g.questions.forEach((_, b) => {
      const i = a * 7 + b;
      const q = QUESTIONS[i];
      const x = answers[q.id];
      if (!filled(x)) return;
      let v = Array.isArray(x.v) ? x.v.join(', ') : x.v != null ? String(x.v) : '';
      if (q.kind === 'scale' && x.v != null) v = `${x.v} из 100 (0: ${q.options![0]}, 100: ${q.options![1]})`;
      s += `\n${i + 1}. ${q.text}\n${[v, x.t?.trim()].filter(Boolean).join('. ')}\n`;
    });
    if (s) out += `\n== ${g.name} ==\n${s}`;
  });
  return out;
}

function copyRow(): HTMLElement {
  const msg = el('p', { id: 'msg', role: 'status' });
  const ta = el('textarea', { id: 'all', readOnly: true, hidden: true, 'aria-label': 'Все ответы' });
  const b = btn('Скопировать ответы', async () => {
    ta.value = answersText();
    try {
      await navigator.clipboard.writeText(ta.value);
      msg.textContent = 'Скопировано. Теперь вставь в наш чат и отправь мне.';
    } catch {
      ta.hidden = false;
      ta.focus();
      ta.select();
      msg.textContent = 'Скопируй текст из поля ниже и отправь мне в чат.';
    }
  }, 'quiet');
  return el('div', { class: 'copy' }, el('div', { class: 'row' }, b), msg, ta);
}

function showMap(): void {
  const h = el('h2', {}, 'Твоё небо');
  show([
    h,
    el('p', { class: 'hint' }, 'Поверни небо пальцем и коснись мира, чтобы влететь в него. Или выбери созвездие в списке.'),
    pickList(),
    ...tiltSwitch(),
    el('div', { class: 'row' }, btn('Вернуться к вопросу', () => go('q'))),
    copyRow(),
  ], h, 0.5);
}

/** Кнопка «Сохранить своё небо»: PNG с созвездиями, без ответов. */
function saveRow(): HTMLElement {
  const msg = el('p', { class: 'save-msg', role: 'status' });
  const b = btn('Сохранить своё небо', async () => {
    b.disabled = true;
    msg.textContent = '';
    try {
      const { saveSky } = await import('./skyshot');
      const ok = await saveSky(place.done);
      msg.textContent = ok ? 'Картинка сохранена.' : 'Не получилось сохранить картинку.';
    } catch {
      msg.textContent = 'Не получилось сохранить картинку.';
    }
    b.disabled = false;
  });
  b.id = 'saveSky';
  return el('div', { class: 'save-sky' }, el('div', { class: 'row' }, b), msg);
}

/** Цвет света в финале: выбранный в q04. Чёрный в сложении света пропадает. */
function finaleColor(): string {
  const a = answers['q04'];
  const c = COLORS.find((x) => x[0] === (a && a.v));
  if (!c) return '#ffd9a8';
  return c[0] === 'Чёрный' ? '#7d6fd6' : c[1];
}

/**
 * Финал. Все звёзды: созвездия поднимаются, проходят парадом, сеть вспыхивает цветом из q04,
 * рассвет, звёзды улетают фонариками, затем заголовок. Не все: короче и спокойнее.
 * Кнопки сохранения доступны сразу, заголовок и текст приходят в конце.
 */
function showEnd(play: boolean): void {
  const n = litCount();
  const full = n === 42;
  const h = el('h1', {}, full ? 'Небо собрано' : 'Почти всё небо');
  const lead = el('p', { class: 'lead' }, full ? 'Все звёзды горят. Спасибо, что рассказала.' : `Зажжено звёзд: ${n}. Можно вернуться к пропущенным: нажми на созвездие.`);
  const toyHint = el('p', { class: 'hint toy-hint' }, 'Коснись неба, чтобы запустить фонарик. Смахни, чтобы поднять птиц.');
  const head: HTMLElement[] = [h, lead];
  if (!full) head.push(pickList());
  if (!motion.reduced) head.push(toyHint);
  const tail = [saveRow(), copyRow()];
  const nodes = [...head, ...tail];
  H.paint(-1, place.done);
  H.setPickable(!full);
  const done = () => {
    stage.classList.remove('quiet-end');
    toyOn(true);
  };
  if (!play) {
    sky.home = true;
    setSky(SKY_DAWN, 0);
    H.camera('world', 0);
    H.showLinks();
    H.fadeStars(0.6, 0);
    show(nodes, h);
    done();
    return;
  }
  gsap.killTweensOf(stage);
  gsap.set(stage, { opacity: 1, y: 0 });
  stage.replaceChildren(...nodes);
  // пока идёт финал, видны только кнопки сохранения
  stage.classList.add('quiet-end');
  gsap.from(tail, { opacity: 0, y: 10, duration: 0.5, delay: 0.6, stagger: 0.1, clearProps: 'transform' });
  scrollTo({ top: 0, behavior: motion.reduced ? 'auto' : 'smooth' });
  if (motion.reduced) {
    sky.home = true;
    setSky(SKY_DAWN, 0.6);
    H.camera('world', 0);
    H.finale(full, finaleColor());
    done();
    reveal(head.filter((x) => x !== h), h);
    return;
  }
  const tl = gsap.timeline();
  tl.add(() => { H.camera('world', 1.2); }, 0);
  const fin = H.finale(full, finaleColor());
  tl.add(fin, 0);
  tl.add(() => chord(), 0.8);
  const net = fin.duration();
  // 4. рассвет и солнечная дорожка; звёзды становятся фонариками и улетают
  const dawn = full ? net - 1.2 : net - 0.8;
  tl.add(() => {
    sky.home = true;
    setSky(SKY_DAWN, full ? 5 : 4);
  }, dawn);
  tl.add(() => {
    const pts = H.litPoints();
    pts.forEach((p, k) => lantern(p.x, p.y, (k / pts.length) * (full ? 2.4 : 1.8) + Math.random() * 0.3));
  }, dawn + 1.4);
  tl.add(H.fadeStars(0.6, 2.4), dawn + 1.5);
  tl.add(() => { rain(2.4); bridgeLights(); }, dawn + 1.2);
  // 5. заголовок
  const titleAt = dawn + (full ? 4.2 : 3.4);
  tl.add(() => {
    stage.classList.remove('quiet-end');
    reveal(head.filter((x) => x !== h), h);
    dombra(2);
  }, titleAt);
  tl.to({}, { duration: 1.2 }, titleAt);
  playScene(tl, true).then(() => {
    stage.classList.remove('quiet-end');
    sky.home = true;
    gsap.killTweensOf(sky, 't');
    if (sky.t < SKY_DAWN) setSky(SKY_DAWN, 1.2);
    H.showLinks();
    done();
  });
}

// ---------- секреты и фон мира ----------

let secrets: typeof import('./secrets') | null = null;

/** Мир, чьи секреты сейчас на небе: только на вопросе и когда перелёт закончен. */
function secretWorld(): number {
  if (place.v !== 'q' || scene) return -1;
  const g = QUESTIONS[place.i].group;
  return Math.abs(sky.t - SKY_OF_GROUP[g]) < 0.2 ? g : -1;
}

function startSecrets(): void {
  import('./secrets').then((m) => {
    secrets = m;
    m.initSecrets({ where: secretWorld, hint: () => place.i === 2, anchor: worldAnchor, changed: H.setSecrets });
  }).catch(() => {});
}

/** Какой мир звучит: река на входе, рассвет в финале, иначе мир вопроса. */
const heard = () => (place.v === 'start' ? 0 : place.v === 'end' && sky.home ? 6 : QUESTIONS[place.i].group);

// ---------- касания пейзажа ----------

let taps: number[] = [];
function sceneTap(e: MouseEvent): void {
  if (playing()) return;
  if (scene) return;
  const x = e.clientX, y = e.clientY;
  const what = worldTap(x, y);
  if (what === 'yurt') {
    hearthGlow();
    hearth();
    twinkle(x, y - 10, 8, 50);
    return;
  }
  if (what === 'bridge') {
    if (secrets?.openSecret('bridge')) return;
    bridgeLights();
    bridgeRun();
    return;
  }
  ring(x, y, 26);
  twinkle(x, y, 5, 55);
  tink();
  const now = performance.now();
  taps = taps.filter((t) => now - t < 1600);
  taps.push(now);
  if (taps.length >= 3) {
    taps = [];
    shootingStar();
  }
}

// касание основной кнопки оставляет кольцо света
addEventListener('pointerdown', (e) => {
  const b = (e.target as HTMLElement).closest?.('button');
  if (b && !b.classList.contains('quiet') && !b.closest('.opts,.tags,.cols,.picklist')) ring(e.clientX, e.clientY, 30);
}, { passive: true });

// свет мира на кромке панели идёт за пальцем
let lxRaf = 0;
addEventListener('pointermove', (e) => {
  if (lxRaf) return;
  lxRaf = requestAnimationFrame(() => {
    lxRaf = 0;
    const r = stage.getBoundingClientRect();
    if (!r.width) return;
    stage.style.setProperty('--lx', `${clamp((e.clientX - r.left) / r.width, 0, 1) * 100}%`);
  });
}, { passive: true });

// ---------- клавиатура на телефоне ----------

const vv = window.visualViewport;
const typing = () => {
  const a = document.activeElement as HTMLElement | null;
  return !!a && /^(TEXTAREA|INPUT)$/.test(a.tagName) && (a as HTMLInputElement).type !== 'range';
};
/** Наибольшая высота окна при этой ширине: от неё видно, что снизу выехала клавиатура. */
const full = { w: 0, h: 0, sky: 0 };

/**
 * Пока клавиатура открыта, сценка сжимается, а страница получает место снизу:
 * в Safari клавиатура ложится поверх страницы, в Chrome окно само становится ниже.
 * Закрытие ловим по высоте, а не по потере фокуса: иначе кнопка уедет из-под пальца.
 */
function keyboard(): void {
  const h = vv ? vv.height * vv.scale : innerHeight;
  if (innerWidth !== full.w) Object.assign(full, { w: innerWidth, h: Math.max(innerHeight, h) });
  full.h = Math.max(full.h, innerHeight, h);
  const root = document.documentElement;
  const was = root.classList.contains('kb');
  const low = h < full.h * 0.78 && full.h - h > 120;
  const open = low && (was || typing());
  root.style.setProperty('--kb', open ? `${Math.max(0, Math.round(innerHeight - h))}px` : '0px');
  // небо не перестраивается под низкое окно
  if (open) root.style.setProperty('--sky-h', `${full.sky}px`);
  else {
    root.style.removeProperty('--sky-h');
    if (!low) full.sky = $('scene').clientHeight;
  }
  if (open !== was) {
    root.classList.toggle('kb', open);
    layout(place.v === 'map' || place.v === 'end');
    if (miniMode()) H.camera(QUESTIONS[place.i].group, 0, false, MINI);
  }
  if (!open || !typing() || !vv) return;
  // видно и поле, и кнопку под ним; если вместе не помещаются, важнее поле
  const field = document.activeElement!.getBoundingClientRect();
  const next = (document.getElementById('next') ?? document.activeElement!).getBoundingClientRect();
  const top = vv.offsetTop + 8, bottom = vv.offsetTop + vv.height - 8;
  const by = next.bottom > bottom ? next.bottom - bottom : 0;
  const lift = field.top - by < top ? field.top - top : by;
  if (Math.abs(lift) > 1) scrollBy({ top: lift, behavior: 'auto' });
}
vv?.addEventListener('resize', keyboard);
addEventListener('resize', keyboard);
// клавиатура уже открыта, а поле другое: например, следующий вопрос
document.addEventListener('focusin', () => {
  if (typing() && document.documentElement.classList.contains('kb')) keyboard();
});

// ---------- без ключа ----------

function gate(): void {
  place.v = 'start';
  scene?.finish();
  $('mapBtn').hidden = true;
  $('where').textContent = '';
  $('saveStatus').textContent = '';
  soundBtn.hidden = true;
  wrap.style.opacity = '0';
  const h = el('h2', {}, 'Нужна личная ссылка');
  show([
    el('div', { class: 'gate' },
      h,
      el('p', { class: 'hint' }, 'Эта страница открывается только по личной ссылке. Если она у тебя есть, открой её ещё раз целиком, вместе со всеми знаками после решётки.')),
  ]);
}

// ---------- запуск ----------

function boot(): void {
  initScene($('scene') as HTMLCanvasElement);
  $('scene').addEventListener('click', sceneTap);
  $('world').addEventListener('click', sceneTap);
  startWorld($('world') as HTMLCanvasElement);
  initFx($('fx') as HTMLCanvasElement);
  H.initHeavens(svg, pickGroup);
  initVig(slot);
  preload(QUESTIONS[place.i].group);
  document.body.append(el('div', { class: 'skip-tip', 'aria-hidden': 'true' }, 'Коснись, чтобы пропустить'));
  startLoop();
  keyboard();

  const key = readKey();
  if (!configured() || !key) {
    sky.t = 1;
    gate();
    return;
  }
  startSecrets();
  onFrame(() => ambience(heard(), calm.k));
  onAuthFail(() => {
    forgetKey();
    gate();
  });
  startSync();

  // быстрые переходы для проверки: ?q=17, ?world=5, ?end=1; в сборку не попадают
  if (import.meta.env.DEV) {
    const sp = new URLSearchParams(location.search);
    const q = Number(sp.get('q')), w = Number(sp.get('world'));
    if (q >= 1 && q <= 42) Object.assign(place, { v: 'q', i: q - 1, max: Math.max(place.max, q - 1) });
    if (w >= 1 && w <= 6) Object.assign(place, { v: 'q', i: (w - 1) * 7, max: Math.max(place.max, (w - 1) * 7) });
    if (sp.has('end')) Object.assign(place, { v: 'end', i: 41, max: 41 });
  }

  if (place.v === 'start') {
    layout(false);
    H.camera('world', 0, false);
    H.paint(-1, place.done);
    intro();
  } else {
    render({ boot: true });
    shortIntro();
  }

  // ответы с сервера: продолжить с того же места на другом устройстве
  load().then((r) => {
    if (r === 'auth') {
      forgetKey();
      gate();
      return;
    }
    if (r !== 'ok') return;
    if (!hadPlace && place.max < 0) {
      const lastLit = QUESTIONS.reduce((m, q) => (isLit(q) ? q.index : m), -1);
      if (lastLit >= 0) {
        place.max = lastLit;
        place.i = Math.min(lastLit + 1, 41);
        place.done = GROUPS.map((_, g) => g).filter((g) => lastLit >= g * 7 + 6);
        savePlace();
      }
    }
    // обновить экран, не перебивая ввод
    const goBtn = document.getElementById('go');
    if (place.v === 'start' && goBtn && (litCount() > 0 || place.max >= 0)) goBtn.textContent = 'Продолжить';
    if (place.v === 'map' || place.v === 'end' || place.v === 'start') H.paint(-1, place.done);
    else if (place.v === 'q') H.paint(place.i, place.done);
    header();
    // карта могла открыться раньше, чем пришли ответы с другого устройства
    document.querySelectorAll('.picklist small').forEach((e, gi) => (e.textContent = groupNote(gi)));
    if (!(place.v === 'q' && QUESTIONS[place.i].id === 'q04')) syncSkyMods(place.v === 'q' ? QUESTIONS[place.i].id : '');
  });
}

boot();
