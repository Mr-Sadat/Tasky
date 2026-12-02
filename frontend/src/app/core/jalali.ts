/**
 * Jalali (Solar Hijri) <-> Gregorian conversion.
 * Algorithm by Kazimierz M. Borkowski, as used in jalaali-js (MIT).
 * Dates inside the app are stored as Gregorian local "YYYY-MM-DD" keys (DateKey);
 * everything shown to the user is converted to Jalali here.
 */

export type DateKey = string; // "YYYY-MM-DD" (Gregorian, local time)

export interface JDate {
  jy: number;
  jm: number;
  jd: number;
}

const BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456,
  3178,
];

const div = (a: number, b: number) => ~~(a / b);
const mod = (a: number, b: number) => a - ~~(a / b) * b;

function jalCal(jy: number): { leap: number; gy: number; march: number } {
  const bl = BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0];
  let jump = 0;
  if (jy < jp || jy >= BREAKS[bl - 1]) throw new Error('Invalid Jalaali year ' + jy);
  for (let i = 1; i < bl; i += 1) {
    const jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number): { gy: number; gm: number; gd: number } {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn: number): JDate {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}

export function toJalali(gy: number, gm: number, gd: number): JDate {
  return d2j(g2d(gy, gm, gd));
}

export function toGregorian(jy: number, jm: number, jd: number): { gy: number; gm: number; gd: number } {
  return d2g(j2d(jy, jm, jd));
}

export function isLeapJalali(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isLeapJalali(jy) ? 30 : 29;
}

// ---------- DateKey helpers ----------

const pad = (n: number) => (n < 10 ? '0' : '') + n;

export function keyOf(d: Date): DateKey {
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

export function todayKey(): DateKey {
  return keyOf(new Date());
}

export function parseKey(k: DateKey): { y: number; m: number; d: number } {
  const [y, m, d] = k.split('-').map(Number);
  return { y, m, d };
}

/** Local Date at the given time on that day. */
export function dateAt(k: DateKey, hhmm = '00:00'): Date {
  const { y, m, d } = parseKey(k);
  const [hh, mm] = hhmm.split(':').map(Number);
  return new Date(y, m - 1, d, hh || 0, mm || 0, 0, 0);
}

function utcDays(k: DateKey): number {
  const { y, m, d } = parseKey(k);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

export function addDays(k: DateKey, n: number): DateKey {
  const t = new Date((utcDays(k) + n) * 86400000);
  return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate());
}

/** b - a in whole days. */
export function diffDays(a: DateKey, b: DateKey): number {
  return utcDays(b) - utcDays(a);
}

/** 0 = Saturday ... 6 = Friday (Persian week). */
export function persianWeekday(k: DateKey): number {
  const { y, m, d } = parseKey(k);
  const js = new Date(y, m - 1, d).getDay(); // 0 = Sunday
  return (js + 1) % 7;
}

export function jalaliOfKey(k: DateKey): JDate {
  const { y, m, d } = parseKey(k);
  return toJalali(y, m, d);
}

export function keyOfJalali(jy: number, jm: number, jd: number): DateKey {
  const g = toGregorian(jy, jm, jd);
  return g.gy + '-' + pad(g.gm) + '-' + pad(g.gd);
}

// ---------- Persian formatting ----------

export const MONTHS = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند',
];
export const WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
export const WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
const GREG_MONTHS = ['ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر'];

const FA = '۰۱۲۳۴۵۶۷۸۹';
export function fa(v: number | string): string {
  return String(v).replace(/\d/g, (c) => FA[+c]).replace(/\./g, '٫');
}

/** Converts Persian/Arabic digits typed by the user back to ASCII. */
export function toAsciiDigits(s: string): string {
  return s
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660));
}

/** "سه‌شنبه ۱۰ آذر ۱۴۰۵" */
export function formatLong(k: DateKey, withYear = true): string {
  const j = jalaliOfKey(k);
  return WEEKDAYS[persianWeekday(k)] + ' ' + fa(j.jd) + ' ' + MONTHS[j.jm - 1] + (withYear ? ' ' + fa(j.jy) : '');
}

/** "۱۰ آذر" */
export function formatShort(k: DateKey): string {
  const j = jalaliOfKey(k);
  return fa(j.jd) + ' ' + MONTHS[j.jm - 1];
}

export function gregorianSpan(jy: number, jm: number): string {
  const a = toGregorian(jy, jm, 1);
  const b = toGregorian(jy, jm, jalaliMonthLength(jy, jm));
  const ma = GREG_MONTHS[a.gm - 1];
  const mb = GREG_MONTHS[b.gm - 1];
  return ma === mb ? ma + ' ' + fa(a.gy) : ma + ' – ' + mb + ' ' + fa(b.gy);
}

export function formatDuration(min: number): string {
  if (min < 60) return fa(min) + ' دقیقه';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? fa(h) + ' ساعت و ' + fa(m) + ' دقیقه' : fa(h) + ' ساعت';
}

export function nowHHMM(): string {
  const d = new Date();
  return pad(d.getHours()) + ':' + pad(d.getMinutes());
}

export function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function hhmmOf(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  return pad(Math.floor(m / 60)) + ':' + pad(m % 60);
}

/** Persian digits only (keeps dots), e.g. version numbers "۲.۱.۰". */
export function faDigits(v: number | string): string {
  return String(v).replace(/\d/g, (c) => FA[+c]);
}
