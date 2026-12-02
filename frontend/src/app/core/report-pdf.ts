/** Draws the doctor report on A4-sized canvases (RTL Persian shaped by the browser) and builds a PDF. */
import { buildPdf, PdfPage } from './pdf';

export interface ReportData {
  name: string;
  age: string;
  generated: string;
  generatedG: string;
  coverage: string;
  avgCycle: string;
  minmax: string;
  avgPeriod: string;
  lastStart: string;
  nextStart: string;
  rows: { j: string; g: string; len: string; period: string; flag: string }[];
  phaseLabels: string[];
  heat: { symptom: string; cells: number[]; total: number }[];
  medications: string;
  conditions: string;
  notes: { d: string; text: string }[];
}

const W = 1240;
const H = 1754;
const M = 90; // margin
const FONT = 'Vazirmatn, Tahoma, sans-serif';
const ROSE = '#E11D48';
const INK = '#1F1720';
const SUB = '#6B5560';
const LINE = '#F3D3DC';

class Painter {
  pages: HTMLCanvasElement[] = [];
  ctx!: CanvasRenderingContext2D;
  y = 0;

  constructor() {
    this.page();
  }

  page(): void {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
    ctx.direction = 'rtl';
    ctx.textBaseline = 'alphabetic';
    this.pages.push(c);
    this.ctx = ctx;
    this.y = M;
  }

  ensure(h: number): void {
    if (this.y + h > H - M - 40) this.page();
  }

  font(size: number, weight = 400, color = INK): void {
    this.ctx.font = weight + ' ' + size + 'px ' + FONT;
    this.ctx.fillStyle = color;
  }

  /** Right-aligned text at the right edge minus `inset`. */
  text(s: string, size: number, weight = 400, color = INK, inset = 0, align: CanvasTextAlign = 'right', x?: number): void {
    this.font(size, weight, color);
    this.ctx.textAlign = align;
    this.ctx.fillText(s, x ?? W - M - inset, this.y);
  }

  /** Wraps a paragraph to the content width and advances y. */
  para(s: string, size: number, color = INK, lineH = 1.75): void {
    this.font(size, 400, color);
    this.ctx.textAlign = 'right';
    const max = W - 2 * M;
    const words = s.split(/\s+/);
    let line = '';
    const flush = () => {
      this.ensure(size * lineH);
      this.y += size * lineH;
      this.ctx.fillText(line, W - M, this.y);
      line = '';
    };
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (this.ctx.measureText(t).width > max && line) {
        flush();
        line = w;
      } else line = t;
    }
    if (line) flush();
  }

  heading(s: string): void {
    this.ensure(90);
    this.y += 64;
    this.text(s, 30, 800, INK);
    this.y += 14;
  }

  rule(color = LINE, width = 2): void {
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.beginPath();
    this.ctx.moveTo(M, this.y);
    this.ctx.lineTo(W - M, this.y);
    this.ctx.stroke();
  }

  box(x: number, y: number, w: number, h: number, fill: string, stroke?: string, r = 14): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  /** Table with column widths as fractions of the content width (first column on the right). */
  table(head: string[], rows: string[][], fr: number[], opts: { cellFill?: (r: number, c: number) => string | null; flagCol?: number } = {}): void {
    const cw = W - 2 * M;
    const rowH = 54;
    const xs: number[] = [];
    let acc = 0;
    for (const f of fr) {
      xs.push(W - M - acc * cw);
      acc += f;
    }
    const drawHead = () => {
      this.ensure(rowH);
      this.box(M, this.y, cw, rowH, '#FDEEF2', undefined, 10);
      this.font(22, 700, INK);
      this.ctx.textAlign = 'right';
      head.forEach((h, i) => this.ctx.fillText(h, xs[i] - 14, this.y + 35));
      this.y += rowH;
    };
    drawHead();
    rows.forEach((r, ri) => {
      if (this.y + rowH > H - M - 40) {
        this.page();
        drawHead();
      }
      r.forEach((cell, ci) => {
        const fill = opts.cellFill?.(ri, ci);
        if (fill) this.box(xs[ci] - fr[ci] * cw + 6, this.y + 7, fr[ci] * cw - 12, rowH - 14, fill, undefined, 8);
        this.font(22, ci === opts.flagCol ? 600 : 400, ci === opts.flagCol ? '#BE123C' : INK);
        this.ctx.textAlign = 'right';
        this.ctx.fillText(cell, xs[ci] - 14, this.y + 35);
      });
      this.y += rowH;
      this.rule('#F6E3E8', 1.5);
    });
  }

  footer(): void {
    const n = this.pages.length;
    this.pages.forEach((c, i) => {
      const ctx = c.getContext('2d')!;
      ctx.direction = 'rtl';
      ctx.font = '400 19px ' + FONT;
      ctx.fillStyle = '#9A8790';
      ctx.textAlign = 'center';
      ctx.fillText('تسکی · گزارش چرخه‌ی قاعدگی · صفحه‌ی ' + fa(i + 1) + ' از ' + fa(n), W / 2, H - 50);
    });
  }
}

const fa = (n: number) => String(n).replace(/\d/g, (c) => '۰۱۲۳۴۵۶۷۸۹'[+c]);

export async function renderReportPages(d: ReportData): Promise<HTMLCanvasElement[]> {
  try {
    await Promise.all([document.fonts.load('400 24px Vazirmatn'), document.fonts.load('800 24px Vazirmatn')]);
  } catch {
    /* falls back to system font */
  }
  const p = new Painter();

  // Header
  p.y += 20;
  p.text('گزارش چرخه‌ی قاعدگی', 46, 800, INK);
  p.ctx.direction = 'ltr';
  p.text('Menstrual Cycle Report', 22, 400, SUB, 0, 'left', M);
  p.ctx.direction = 'rtl';
  p.y += 42;
  p.text('برای ارائه به پزشک زنان', 24, 400, SUB);
  p.text('تاریخ تهیه: ' + d.generated, 22, 400, SUB, 0, 'left', M);
  p.y += 34;
  p.ctx.direction = 'ltr';
  p.text(d.generatedG, 20, 400, SUB, 0, 'left', M);
  p.ctx.direction = 'rtl';
  p.y += 26;
  p.rule(ROSE, 4);

  // Patient
  p.y += 56;
  const kv = (k: string, v: string) => {
    p.text(k, 24, 400, SUB);
    p.text(v, 24, 700, INK, 300);
    p.y += 44;
  };
  kv('نام', d.name);
  kv('سن', d.age);
  kv('بازه‌ی گزارش', d.coverage);

  // Summary boxes
  p.heading('خلاصه');
  const bw = (W - 2 * M - 40) / 3;
  const top = p.y;
  const boxes: [string, string][] = [
    ['میانگین طول چرخه', d.avgCycle],
    ['کوتاه‌ترین – بلندترین', d.minmax],
    ['میانگین طول پریود', d.avgPeriod],
  ];
  boxes.forEach(([k, v], i) => {
    const x = W - M - (i + 1) * bw - i * 20;
    p.box(x, top, bw, 130, '#fff', LINE);
    p.ctx.textAlign = 'center';
    p.font(21, 400, SUB);
    p.ctx.fillText(k, x + bw / 2, top + 48);
    p.font(36, 800, INK);
    p.ctx.fillText(v, x + bw / 2, top + 100);
  });
  p.y = top + 130 + 44;
  p.text('آخرین پریود: ' + d.lastStart + '   ·   پیش‌بینی پریود بعدی: ' + d.nextStart, 22, 400, SUB);

  // Cycles table
  p.heading('تاریخچه‌ی چرخه‌ها');
  if (d.rows.length) {
    p.table(['شروع (شمسی)', 'میلادی', 'طول چرخه', 'طول پریود', 'نکته'], d.rows.map((r) => [r.j, r.g, r.len, r.period, r.flag]), [0.2, 0.2, 0.17, 0.15, 0.28], { flagCol: 4 });
  } else p.para('هنوز چرخه‌ای ثبت نشده است.', 22, SUB);

  // Symptoms
  p.heading('علائم پرتکرار (تعداد روزهای ثبت‌شده در هر فاز)');
  if (d.heat.length) {
    const max = Math.max(1, ...d.heat.flatMap((h) => h.cells));
    p.table(
      ['علامت', ...d.phaseLabels, 'کل'],
      d.heat.map((h) => [h.symptom, ...h.cells.map((c) => (c ? fa(c) : '–')), fa(h.total)]),
      [0.24, 0.13, 0.13, 0.13, 0.13, 0.12, 0.12],
      {
        cellFill: (r, c) => {
          if (c < 1 || c > 5) return null;
          const v = d.heat[r].cells[c - 1];
          return v ? 'rgba(225,29,72,' + (0.12 + (0.55 * v) / max).toFixed(2) + ')' : null;
        },
      },
    );
  } else p.para('علائمی ثبت نشده است.', 22, SUB);

  p.heading('داروها / روش پیشگیری');
  p.para(d.medications || '—', 23);
  p.heading('بیماری‌ها یا نکات پزشکی');
  p.para(d.conditions || '—', 23);

  if (d.notes.length) {
    p.heading('یادداشت‌های اخیر');
    for (const n of d.notes) p.para(n.d + ': ' + n.text, 22);
  }

  p.ensure(120);
  p.y += 50;
  p.rule();
  p.y += 6;
  p.para('این گزارش بر اساس اطلاعات ثبت‌شده توسط کاربر در برنامه‌ی تسکی تهیه شده و تشخیص پزشکی نیست. پیش‌بینی‌ها تخمینی‌اند.', 19, '#8A7480');
  p.footer();
  return p.pages;
}

function canvasJpeg(c: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) =>
    c.toBlob(
      (b) => (b ? b.arrayBuffer().then((a) => resolve(new Uint8Array(a)), reject) : reject(new Error('toBlob failed'))),
      'image/jpeg',
      0.9,
    ),
  );
}

export async function buildReportPdf(d: ReportData): Promise<Blob> {
  const canvases = await renderReportPages(d);
  const pages: PdfPage[] = [];
  for (const c of canvases) pages.push({ jpeg: await canvasJpeg(c), width: c.width, height: c.height });
  return new Blob([buildPdf(pages, 'Tasky cycle report') as BlobPart], { type: 'application/pdf' });
}
