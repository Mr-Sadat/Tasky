/**
 * Minimal PDF writer: one JPEG image per A4 page (DCTDecode). Pure TS, no DOM, unit-tested.
 * Persian text is shaped by the browser's canvas (correct RTL + letter joining), then embedded
 * as an image, so the PDF looks the same in every viewer, including iOS Files and Telegram.
 */

export interface PdfPage {
  jpeg: Uint8Array;
  width: number; // pixels
  height: number; // pixels
}

const A4_W = 595.28;
const A4_H = 841.89;

const enc = new TextEncoder();

export function buildPdf(pages: PdfPage[], title = 'Tasky report'): Uint8Array {
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (data: string | Uint8Array) => {
    const b = typeof data === 'string' ? enc.encode(data) : data;
    chunks.push(b);
    length += b.length;
  };
  const obj = (n: number, body: string | (string | Uint8Array)[]) => {
    offsets[n] = length;
    push(n + ' 0 obj\n');
    for (const part of Array.isArray(body) ? body : [body]) push(part);
    push('\nendobj\n');
  };

  // 1: catalog, 2: pages, 3: info, then 3 objects per page (page, content, image)
  const first = 4;
  const kids = pages.map((_, i) => first + i * 3 + ' 0 R').join(' ');
  push('%PDF-1.4\n%âãÏÓ\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [' + kids + '] /Count ' + pages.length + ' >>');
  obj(3, '<< /Title (' + title.replace(/[()\\]/g, '') + ') /Producer (Tasky) >>');

  pages.forEach((p, i) => {
    const pageN = first + i * 3;
    const contentN = pageN + 1;
    const imageN = pageN + 2;
    // Fit the image to the A4 page, keeping its aspect ratio.
    const scale = Math.min(A4_W / p.width, A4_H / p.height);
    const w = (p.width * scale).toFixed(2);
    const h = (p.height * scale).toFixed(2);
    const x = ((A4_W - p.width * scale) / 2).toFixed(2);
    const y = ((A4_H - p.height * scale) / 2).toFixed(2);
    const content = 'q ' + w + ' 0 0 ' + h + ' ' + x + ' ' + y + ' cm /Im0 Do Q';
    obj(
      pageN,
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + A4_W + ' ' + A4_H + '] /Resources << /XObject << /Im0 ' + imageN +
        ' 0 R >> >> /Contents ' + contentN + ' 0 R >>',
    );
    obj(contentN, ['<< /Length ' + content.length + ' >>\nstream\n', content, '\nendstream']);
    obj(imageN, [
      '<< /Type /XObject /Subtype /Image /Width ' + p.width + ' /Height ' + p.height +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.jpeg.length + ' >>\nstream\n',
      p.jpeg,
      '\nendstream',
    ]);
  });

  const count = first + pages.length * 3;
  const xref = length;
  let table = 'xref\n0 ' + count + '\n0000000000 65535 f \n';
  for (let n = 1; n < count; n++) table += String(offsets[n]).padStart(10, '0') + ' 00000 n \n';
  push(table);
  push('trailer\n<< /Size ' + count + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');

  const out = new Uint8Array(length);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}
