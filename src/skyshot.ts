// Картинка её неба: созвездия, горящие звёзды и фигуры. Ответов на картинке нет.

import { GROUPS, edgesOf } from './questions';
import { isLit, litCount } from './store';
import { SKY_BOX, SKY_POS, artImage } from './heavens';

const W = 1080, H = 1350;

/** Детерминированный шум: одинаковое небо при каждом сохранении. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function loadSvg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
  });
}

export async function skyCanvas(complete: number[]): Promise<HTMLCanvasElement> {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d')!;
  try {
    await Promise.all([document.fonts.load('700 76px Philosopher'), document.fonts.load('500 24px "Golos Text"')]);
  } catch {
    /* шрифты не загрузились: подойдут запасные */
  }

  // небо: ночь сверху, рассвет у горизонта
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#061428');
  bg.addColorStop(0.45, '#14234a');
  bg.addColorStop(0.78, '#4a3566');
  bg.addColorStop(1, '#e48e7c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const r = rng(42);
  // млечная дымка
  ctx.save();
  ctx.translate(W / 2, H * 0.42);
  ctx.rotate(-0.5);
  const mw = ctx.createLinearGradient(0, -160, 0, 160);
  mw.addColorStop(0, 'rgba(190,200,255,0)');
  mw.addColorStop(0.5, 'rgba(190,200,255,0.07)');
  mw.addColorStop(1, 'rgba(190,200,255,0)');
  ctx.fillStyle = mw;
  ctx.fillRect(-W, -160, W * 2, 320);
  ctx.restore();
  for (let i = 0; i < 520; i++) {
    const x = r() * W, y = r() * H * 0.9, s = r();
    ctx.fillStyle = `rgba(255,${235 + Math.floor(r() * 20)},${220 + Math.floor(r() * 35)},${(0.15 + 0.6 * s * s) * (1 - y / H)})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.5 + s * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // река внизу
  ctx.fillStyle = 'rgba(20,16,44,0.55)';
  ctx.fillRect(0, H * 0.93, W, H * 0.07);
  for (let k = 0; k < 6; k++) {
    ctx.fillStyle = `rgba(255,220,190,${0.25 - k * 0.035})`;
    ctx.fillRect(W * 0.5 - 60 - k * 16, H * 0.935 + k * 13, 120 + k * 32, 2);
  }

  // раскладка созвездий, как на карте неба
  const pad = 70, top = 300, bottom = H - 230;
  const s = Math.min((W - pad * 2) / SKY_BOX.w, (bottom - top) / SKY_BOX.h);
  const ox = (W - SKY_BOX.w * s) / 2 - SKY_BOX.x * s;
  const oy = top + (bottom - top - SKY_BOX.h * s) / 2 - SKY_BOX.y * s;
  const P = (gi: number, j: number) => {
    const [px, py] = GROUPS[gi].points[j];
    return [ox + (SKY_POS[gi][0] + px) * s, oy + (SKY_POS[gi][1] + py) * s];
  };

  // фигуры собранных созвездий
  const imgs = await Promise.all(GROUPS.map((_, gi) => (complete.includes(gi) ? loadSvg(artImage(gi)) : Promise.resolve(null))));
  imgs.forEach((img, gi) => {
    if (!img) return;
    ctx.globalAlpha = 0.6;
    const x = ox + (SKY_POS[gi][0] - 4) * s, y = oy + (SKY_POS[gi][1] - 4) * s;
    ctx.drawImage(img, x, y, 108 * s, 92 * s);
    ctx.globalAlpha = 1;
  });

  GROUPS.forEach((g, gi) => {
    for (const [a, b] of edgesOf(g)) {
      const both = isLit(gi * 7 + a) && isLit(gi * 7 + b);
      if (!both && !complete.includes(gi)) continue;
      const [x1, y1] = P(gi, a), [x2, y2] = P(gi, b);
      ctx.strokeStyle = `rgba(255,227,214,${both ? 0.85 : 0.28})`;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    g.points.forEach((_, j) => {
      const [x, y] = P(gi, j);
      if (isLit(gi * 7 + j)) {
        const gl = ctx.createRadialGradient(x, y, 0, x, y, 26);
        gl.addColorStop(0, 'rgba(255,236,224,0.85)');
        gl.addColorStop(0.4, 'rgba(255,184,162,0.25)');
        gl.addColorStop(1, 'rgba(255,157,135,0)');
        ctx.fillStyle = gl;
        ctx.fillRect(x - 26, y - 26, 52, 52);
        ctx.fillStyle = '#fff8f0';
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(255,232,220,0.4)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
    // подпись созвездия
    const lx = ox + (SKY_POS[gi][0] + 50) * s, ly = oy + (SKY_POS[gi][1] + 100) * s;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,240,230,0.8)';
    ctx.font = '500 24px "Golos Text", system-ui, sans-serif';
    ctx.fillText(complete.includes(gi) ? `${g.name} · ${g.figure.toLowerCase()}` : g.name, lx, ly);
  });

  // заголовок
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3ea';
  ctx.font = '700 76px Philosopher, Georgia, serif';
  ctx.fillText('Моё небо', W / 2, 220);
  ctx.font = '400 28px "Golos Text", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,240,230,0.75)';
  ctx.fillText(`Зажжено звёзд: ${litCount()} из 42`, W / 2, H - 130);
  return cv;
}

/** Скачать картинку неба. */
export async function saveSky(complete: number[]): Promise<boolean> {
  const cv = await skyCanvas(complete);
  const blob = await new Promise<Blob | null>((res) => cv.toBlob(res, 'image/png'));
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'moyo-nebo.png';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}
