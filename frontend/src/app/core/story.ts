/**
 * "Share my progress": stats, tier, message and a 1080×1920 story image drawn on a canvas.
 * Task titles never appear on the image.
 */
import { DateKey, MONTHS, WEEKDAYS_SHORT, addDays, dateAt, fa, formatLong, jalaliOfKey, persianWeekday } from './jalali';

export type StoryTier = 'ahead' | 'ok' | 'behind';
export type StoryRange = 'day' | 'week';

export interface StoryTaskLike {
  date: DateKey;
  time: string;
  duration: number;
  done: boolean;
}

export interface StoryStats {
  total: number;
  done: number;
  left: number;
  /** Tasks whose time has already passed (what "on schedule" would have done by now). */
  expected: number;
  pct: number;
  tier: StoryTier;
  days: { key: DateKey; total: number; done: number }[];
}

/** Saturday-to-Friday week containing `today` (Persian week). */
export function weekKeys(today: DateKey): DateKey[] {
  const start = addDays(today, -persianWeekday(today));
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function storyStats(tasks: StoryTaskLike[], range: StoryRange, today: DateKey, now: Date): StoryStats {
  const keys = range === 'day' ? [today] : weekKeys(today);
  const set = new Set(keys);
  const list = tasks.filter((t) => set.has(t.date));
  const total = list.length;
  const done = list.filter((t) => t.done).length;
  const expected = list.filter((t) => dateAt(t.date, t.time).getTime() + t.duration * 60000 <= now.getTime()).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return {
    total,
    done,
    left: total - done,
    expected,
    pct,
    tier: storyTier(total, done, expected),
    days: keys.map((key) => {
      const d = list.filter((t) => t.date === key);
      return { key, total: d.length, done: d.filter((t) => t.done).length };
    }),
  };
}

/** Ahead: everything (or ≥90%) done, or more done than was due by now. Behind: under half of what was due. */
export function storyTier(total: number, done: number, expected: number): StoryTier {
  if (!total) return 'ok';
  if (done >= total || done / total >= 0.9) return 'ahead';
  if (done > expected && done > 0) return 'ahead';
  if (expected > 0 && done / expected < 0.5) return 'behind';
  return 'ok';
}

/** {when} = «امروز» / «این هفته». Gentle on slow days: never guilt. */
export const STORY_LINES: Record<StoryTier, string[]> = {
  ahead: [
    '{when} از برنامه‌ام جلوترم!',
    'جوانه‌ام حسابی قد کشید.',
    'قدم‌به‌قدم، ولی پیوسته؛ و حالا یک قدم جلوتر.',
    'نظم کوچک، حال خوب بزرگ.',
  ],
  ok: [
    'دارم درست پیش می‌روم؛ یکی‌یکی و با حوصله.',
    '{when} هم سهم خودم را برداشتم.',
    'کارهای کوچک، روزهای بزرگ می‌سازند.',
    'آرام و پیوسته؛ همان‌طور که باید.',
  ],
  behind: [
    '{when} آرام‌تر بود، و این هم بخشی از راه است.',
    'دوباره شروع می‌کنم؛ جوانه‌ها هم یک‌شبه بزرگ نمی‌شوند.',
    'هر کاری که انجام دادم، یک قدم جلوتر بود.',
    'مهم این است که ادامه می‌دهم، نه این‌که چقدر سریع.',
  ],
};

export const STORY_SUB: Record<StoryTier, string> = {
  ahead: 'از خودم ممنونم که ادامه دادم.',
  ok: 'هر کار کوچک، یک قدم به جلو.',
  behind: 'با خودم مهربانم؛ فردا روز تازه‌ای است.',
};

export function storyLine(tier: StoryTier, range: StoryRange, index: number): string {
  const pool = STORY_LINES[tier];
  return pool[((index % pool.length) + pool.length) % pool.length].replace('{when}', range === 'day' ? 'امروز' : 'این هفته');
}

// ---------------------------------------------------------------- drawing

interface Palette {
  bg: string;
  fg: string;
  mut: string;
  acc: string;
  card: string;
  bar0: string;
}

export function storyPalette(tier: StoryTier, male: boolean): Palette {
  if (tier === 'ahead') return { bg: '#183f2e', fg: '#f4f1e6', mut: '#bcd3c4', acc: '#f2c94c', card: '#225440', bar0: '#2f6650' };
  if (tier === 'behind') return { bg: '#efe9f7', fg: '#2a2238', mut: '#5f5672', acc: '#d9692f', card: '#ffffff', bar0: '#ddd3ea' };
  return male
    ? { bg: '#e4eef9', fg: '#14243a', mut: '#4d607a', acc: '#2563eb', card: '#ffffff', bar0: '#c9d8ec' }
    : { bg: '#fde8ec', fg: '#2b1d22', mut: '#6b5a60', acc: '#c2365f', card: '#ffffff', bar0: '#efcdd5' };
}

/** Javaneh's three story moods as SVG (132×132 artboard). */
export function storyAvatarSvg(tier: StoryTier): string {
  let face: string;
  let leaves: string;
  if (tier === 'ahead') {
    face =
      '<path d="M50 84 q6 -7 12 0" stroke="#1d2b22" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M70 84 q6 -7 12 0" stroke="#1d2b22" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M54 94 Q66 108 78 94 Z" fill="#1d2b22"/>';
    leaves =
      '<path d="M66 64 C44 60 30 42 32 22 C52 26 66 42 66 64Z" fill="#7fd39c"/><path d="M66 56 C88 52 102 34 100 14 C80 18 66 34 66 56Z" fill="#5cc082"/><path d="M20 30 l4 -10 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4Z" fill="#f2c94c"/><path d="M108 50 l3 -7 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3Z" fill="#f2c94c"/>';
  } else if (tier === 'ok') {
    face =
      '<circle cx="57" cy="84" r="3.4" fill="#1d2b22"/><circle cx="75" cy="84" r="3.4" fill="#1d2b22"/><path d="M57 94 Q66 102 75 94" stroke="#1d2b22" stroke-width="3" fill="none" stroke-linecap="round"/>';
    leaves =
      '<path d="M66 68 C48 64 38 50 40 34 C56 38 66 50 66 68Z" fill="#7fd39c"/><path d="M66 60 C84 56 94 42 92 26 C76 30 66 42 66 60Z" fill="#5cc082"/>';
  } else {
    face =
      '<path d="M52 86 q5 4 10 0" stroke="#1d2b22" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M70 86 q5 4 10 0" stroke="#1d2b22" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M59 97 Q66 101 73 97" stroke="#1d2b22" stroke-width="3" fill="none" stroke-linecap="round"/>';
    leaves =
      '<path d="M66 72 C50 74 38 66 34 54 C48 50 62 58 66 72Z" fill="#8fd3a6"/><path d="M66 66 C80 60 90 48 90 34 C76 38 66 50 66 66Z" fill="#6cc08b"/><path d="M96 104 l14 -8 l10 6 l-4 4 l-8 -3 l-8 6Z" fill="#7aa7d9"/><circle cx="118" cy="112" r="2" fill="#7aa7d9"/><circle cx="114" cy="120" r="2" fill="#7aa7d9"/>';
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="132" height="132" viewBox="0 0 132 132"><ellipse cx="66" cy="118" rx="36" ry="8" fill="rgba(0,0,0,0.13)"/><path d="M38 100 h56 l-6 20 h-44Z" fill="#e3a083"/><path d="M66 100 V64" stroke="#3f8f5a" stroke-width="5" stroke-linecap="round"/>${leaves}${face}</svg>`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > max && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export interface StoryInput {
  stats: StoryStats;
  range: StoryRange;
  today: DateKey;
  line: string;
  male: boolean;
}

export function storyWhen(range: StoryRange, today: DateKey): string {
  if (range === 'day') return 'امروز · ' + formatLong(today, false);
  const k = weekKeys(today);
  const a = jalaliOfKey(k[0]);
  const b = jalaliOfKey(k[6]);
  return 'این هفته · ' + fa(a.jd) + (a.jm === b.jm ? '' : ' ' + MONTH(a.jm)) + ' تا ' + fa(b.jd) + ' ' + MONTH(b.jm);
}

const MONTH = (m: number) => MONTHS[m - 1];

export async function renderStory(d: StoryInput): Promise<Blob> {
  const W = 1080;
  const H = 1920;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  try {
    await Promise.all([document.fonts.load('900 150px Vazirmatn'), document.fonts.load('700 50px Vazirmatn'), document.fonts.load('400 36px Vazirmatn')]);
  } catch {
    /* fonts optional */
  }
  const p = storyPalette(d.stats.tier, d.male);
  const F = (w: number, s: number) => `${w} ${s}px Vazirmatn, Tahoma, sans-serif`;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  if (d.stats.tier === 'behind') {
    ctx.fillStyle = 'rgba(247, 205, 176, 0.55)';
    ctx.beginPath();
    ctx.arc(W / 2, 560, 360, 0, Math.PI * 2);
    ctx.fill();
  }
  if (d.stats.tier === 'ahead') {
    ctx.fillStyle = 'rgba(242, 201, 76, 0.10)';
    ctx.beginPath();
    ctx.arc(W / 2, 560, 380, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.direction = 'rtl';
  ctx.textBaseline = 'alphabetic';

  // header
  ctx.textAlign = 'right';
  ctx.fillStyle = p.fg;
  ctx.font = F(800, 50);
  ctx.fillText('تسکی', W - 80, 150);
  ctx.textAlign = 'left';
  ctx.fillStyle = p.mut;
  ctx.font = F(500, 34);
  ctx.direction = 'rtl';
  ctx.fillText(storyWhen(d.range, d.today), 80, 148);

  // avatar
  const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(storyAvatarSvg(d.stats.tier)));
  const A = 470;
  ctx.drawImage(img, (W - A) / 2, 220, A, A);

  // percentage
  ctx.textAlign = 'center';
  ctx.fillStyle = p.acc;
  ctx.font = F(900, 170);
  ctx.fillText(fa(d.stats.pct) + '٪', W / 2, 860);

  // stat cards
  const cw = (W - 160 - 30) / 2;
  const cards: [string, number][] = [
    ['انجام‌شده', d.stats.done],
    ['باقی‌مانده', d.stats.left],
  ];
  cards.forEach(([label, n], i) => {
    const x = W - 80 - cw - i * (cw + 30);
    ctx.fillStyle = p.card;
    roundRect(ctx, x, 920, cw, 190, 40);
    ctx.fill();
    ctx.fillStyle = p.fg;
    ctx.font = F(800, 72);
    ctx.fillText(fa(n), x + cw / 2, 1015);
    ctx.fillStyle = p.mut;
    ctx.font = F(500, 36);
    ctx.fillText(label, x + cw / 2, 1075);
  });

  let y = 1200;
  if (d.range === 'week') {
    const bw = (W - 160 - 6 * 24) / 7;
    const maxH = 170;
    const most = Math.max(1, ...d.stats.days.map((x) => x.total));
    d.stats.days.forEach((day, i) => {
      const x = W - 80 - bw - i * (bw + 24);
      const h = day.total ? Math.max(14, (day.done / most) * maxH) : 14;
      ctx.fillStyle = p.bar0;
      roundRect(ctx, x, 1170, bw, maxH, 16);
      ctx.fill();
      if (day.done) {
        ctx.fillStyle = p.acc;
        roundRect(ctx, x, 1170 + maxH - h, bw, h, 16);
        ctx.fill();
      }
      ctx.fillStyle = p.mut;
      ctx.font = F(600, 30);
      ctx.fillText(WEEKDAYS_SHORT[persianWeekday(day.key)], x + bw / 2, 1170 + maxH + 48);
    });
    y = 1460;
  }

  // message
  ctx.fillStyle = p.fg;
  ctx.font = F(800, 62);
  const lines = wrap(ctx, d.line, W - 180);
  lines.forEach((l, i) => ctx.fillText(l, W / 2, y + 40 + i * 100));
  y += 40 + lines.length * 100;
  ctx.fillStyle = p.mut;
  ctx.font = F(500, 40);
  wrap(ctx, STORY_SUB[d.stats.tier], W - 200).forEach((l, i) => ctx.fillText(l, W / 2, y + 10 + i * 64));

  ctx.font = F(500, 32);
  ctx.fillText('با تسکی، قدم‌به‌قدم', W / 2, H - 90);

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('canvas'))), 'image/png'));
}

export function storyFileName(today: DateKey): string {
  const j = jalaliOfKey(today);
  return 'Tasky-story-' + j.jy + '-' + String(j.jm).padStart(2, '0') + '-' + String(j.jd).padStart(2, '0') + '.png';
}
