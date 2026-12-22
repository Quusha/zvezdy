// Активности миров: у каждого созвездия своя игра на экране фигуры.
// Первая живёт в основном коде, остальные грузятся, когда понадобятся.

import { motion } from '../motion';
import { charging, startCharge, stopCharge } from './charge';

interface Play { start(): void; stop(): void; busy(): boolean }

const charge: Play = { start: () => startCharge(0), stop: stopCharge, busy: charging };
const LOADERS: (() => Promise<Play>)[] = [
  () => Promise.resolve(charge),
  () => import('./frost'),
  () => import('./tea'),
  () => import('./cat'),
  () => import('./river'),
  () => import('./wind'),
];
const loaded: (Play | null)[] = [charge];
let current: Play | null = null;
let want = -1;

/** Подписи активностей на экране фигуры. */
export const ACTIVITY = ['Заряди облако и отпусти', 'Нарисуй что-нибудь на стекле', 'Разлей чай по пиалам', 'Поведи огонёк, кошка заметит', 'Коснись воды', 'Смахни, чтобы поймать ветер'];

export function hasPlay(g: number): boolean {
  return !!LOADERS[g] && !motion.reduced;
}

export function preloadPlay(g: number): void {
  if (LOADERS[g] && !loaded[g]) LOADERS[g]().then((p) => (loaded[g] = p)).catch(() => {});
}

export function startPlay(g: number): void {
  if (!hasPlay(g)) return;
  want = g;
  const run = (p: Play) => {
    if (want !== g) return;
    if (current && current !== p) current.stop();
    current = p;
    p.start();
  };
  if (loaded[g]) run(loaded[g]!);
  else LOADERS[g]().then((p) => run((loaded[g] = p))).catch(() => {});
}

export function stopPlay(): void {
  want = -1;
  current?.stop();
  current = null;
}

/** Палец сейчас занят игрой: касание мира не считается. */
export const playing = () => !!current?.busy();
