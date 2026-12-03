// Plain-Node tests for the pure core logic.  Run:  npx tsx scripts/selftest.ts
import assert from 'node:assert/strict';
import {
  toJalali, toGregorian, jalaliMonthLength, isLeapJalali, addDays, diffDays, persianWeekday,
  formatLong, keyOfJalali, fa, toAsciiDigits,
} from '../src/app/core/jalali';
import { cycleNow, computeStats, applyRetention, dayKind, phaseForDay } from '../src/app/core/cycle';
import { buildIcs, fold } from '../src/app/core/ics';
import { modeForUrl, autoSnapshot, exportDue, hashString, showNavFor, stableStringify, KEEP_SNAPSHOTS, parseQuick, purgeTasks, drawFromBag, touchStreak, liveStreak, stageOf, nextOccurrence, seriesOccursOn, materializeSeries } from '../src/app/core/logic';
import { Task, Series } from '../src/app/core/models';
import { APP_VERSION, RELEASES, compareVersions, pendingReleases } from '../src/app/core/version';
import { buildPdf } from '../src/app/core/pdf';
import { readFileSync } from 'node:fs';
import { normalizeName, letterSeed, tryUnlock, deriveKeyHex, sealLetter, openLetter, sealBinary, openBinary, LetterContent } from '../src/app/core/letter';
import { PARTNER_LINES, partnerLinesFor, partnerChance, renderPartnerLine } from '../src/app/core/partner';
import { storyStats, storyTier, storyLine, weekKeys, STORY_LINES } from '../src/app/core/story';
import { yourWord, ageOf } from '../src/app/core/logic';
import { buildTaskShare, parseTaskShare, TaskShareError } from '../src/app/core/task-share';
import { CATEGORIES } from '../src/app/core/models';

let n = 0;
const t = (name: string, fn: () => void) => { fn(); n++; console.log('ok', name); };

t('jalali known dates', () => {
  assert.deepEqual(toJalali(2026, 12, 1), { jy: 1405, jm: 9, jd: 10 });
  assert.deepEqual(toJalali(2026, 3, 21), { jy: 1405, jm: 1, jd: 1 });
  assert.deepEqual(toJalali(2025, 3, 21), { jy: 1404, jm: 1, jd: 1 });
  assert.deepEqual(toJalali(2026, 12, 21), { jy: 1405, jm: 9, jd: 30 }); // Yalda
  assert.deepEqual(toGregorian(1405, 11, 22), { gy: 2027, gm: 2, gd: 11 });
  assert.deepEqual(toJalali(2024, 3, 20), { jy: 1403, jm: 1, jd: 1 });
});
t('round trip 4000 days', () => {
  let k = '2024-01-01';
  for (let i = 0; i < 4000; i++) {
    const [y, m, d] = k.split('-').map(Number);
    const j = toJalali(y, m, d);
    const g = toGregorian(j.jy, j.jm, j.jd);
    assert.deepEqual([g.gy, g.gm, g.gd], [y, m, d]);
    k = addDays(k, 1);
  }
});
t('month lengths & leap', () => {
  assert.equal(jalaliMonthLength(1405, 9), 30);
  assert.equal(jalaliMonthLength(1405, 1), 31);
  assert.equal(isLeapJalali(1403), true);
  assert.equal(jalaliMonthLength(1403, 12), 30);
  assert.equal(jalaliMonthLength(1404, 12), 29);
});
t('weekday + format', () => {
  assert.equal(persianWeekday('2026-12-01'), 3); // سه‌شنبه
  assert.equal(formatLong('2026-12-01'), 'سه‌شنبه ۱۰ آذر ۱۴۰۵');
  assert.equal(persianWeekday(keyOfJalali(1405, 9, 1)), 1); // 1 Azar 1405 = Sunday
  assert.equal(fa('12:30'), '۱۲:۳۰');
  assert.equal(toAsciiDigits('۱۴۰۵'), '1405');
  assert.equal(diffDays('2026-12-01', '2027-01-01'), 31);
});

const ps = { cycleLength: 28, periodLength: 5 };
const real = [
  { start: '2026-06-03', end: '2026-06-07' }, // 28
  { start: '2026-07-01', end: '2026-07-06' }, // 30
  { start: '2026-07-31', end: '2026-08-04' }, // 27
  { start: '2026-08-27', end: '2026-08-30' }, // 31
  { start: '2026-09-27', end: '2026-10-01' }, // 29
  { start: '2026-10-26', end: '2026-10-30' }, // 29
  { start: '2026-11-24', end: '2026-11-28' }, // current (3 Azar)
];
const cycles = [{ start: '2026-05-06', end: '2026-05-10' }, ...real];
const withGap = [...real.slice(0, 6), { start: '2026-11-17' }, real[6]];
t('cycle stats', () => {
  const s = computeStats(real, ps);
  assert.equal(s.avgCycle, 29);
  assert.equal(s.avgPeriod, 5);
  assert.equal(s.minCycle, 27);
  assert.equal(s.maxCycle, 31);
  const now = cycleNow(real, ps, '2026-12-01');
  assert.equal(now.day, 8);
  assert.equal(now.phase, 'follicular');
  assert.equal(now.nextStart, '2026-12-23'); // 2 Dey
  assert.equal(now.daysToNext, 22);
  assert.equal(now.ovulation, '2026-12-09'); // 18 Azar
  assert.equal(dayKind(real, ps, '2026-11-26', '2026-12-01'), 'period');
  assert.equal(dayKind(real, ps, '2026-12-09', '2026-12-01'), 'ovulation');
  assert.equal(dayKind(real, ps, '2026-12-20', '2026-12-01'), 'pms');
  assert.equal(dayKind(real, ps, '2026-12-24', '2026-12-01'), 'predicted-period');
  assert.equal(phaseForDay(1, 29, 5), 'menstruation');
  assert.equal(phaseForDay(29, 29, 5), 'pms');
});
t('implausible gap ignored', () => {
  const s = computeStats(withGap, ps); // contains a 7-day gap
  assert.ok(s.avgCycle >= 28 && s.avgCycle <= 30);
});
t('retention keeps 6 completed + current', () => {
  const logs: any = { '2026-05-08': { date: '2026-05-08', symptoms: [], savedAt: '' }, '2026-11-30': { date: '2026-11-30', symptoms: [], savedAt: '' } };
  const r = applyRetention(cycles, logs);
  assert.equal(r.cycles.length, 7);
  assert.equal(r.cycles[0].start, '2026-06-03');
  assert.ok(!r.logs['2026-05-08'] && r.logs['2026-11-30']);
});
t('no data', () => {
  const now = cycleNow([], ps, '2026-12-01');
  assert.equal(now.hasData, false);
});

t('ics', () => {
  const ics = buildIcs([{ uid: 'a1', title: 'کلاس زبان, انگلیسی', date: '2026-12-01', time: '16:30', duration: 60, alarms: [10, 0] }], new Date(Date.UTC(2026, 11, 1, 10)));
  // never floating: one-off events carry the exact UTC instant of the phone's local time
  const start = new Date(2026, 11, 1, 16, 30);
  const z = (d: Date) => d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  assert.ok(ics.includes('DTSTART:' + z(start)), ics);
  assert.ok(ics.includes('DTEND:' + z(new Date(start.getTime() + 3600000))));
  assert.ok(!/DTSTART:\d{8}T\d{6}\r/.test(ics), 'no floating DTSTART');
  assert.ok(ics.includes('TRIGGER:-PT10M'));
  assert.ok(ics.includes('TRIGGER:-PT0M'));
  assert.ok(ics.includes('\\,'));
  const long = fold('SUMMARY:' + 'سلام '.repeat(40));
  for (const line of long.split('\r\n')) assert.ok(new TextEncoder().encode(line).length <= 75);
  const allDay = buildIcs([{ uid: 'b', title: 'تولد', date: '2026-12-05', alarms: [3], allDayAlarmHour: '09:00' }]);
  assert.ok(allDay.includes('DTSTART;VALUE=DATE:20261205'));
  assert.ok(allDay.includes('TRIGGER:-PT3780M'));
});

t('purge tasks into summaries', () => {
  const mk = (date: string, done: boolean): Task => ({ id: date, title: 'x', date, time: '10:00', duration: 30, category: 'work', done, alarmLead: -1, createdAt: '' });
  const r = purgeTasks([mk('2026-10-01', true), mk('2026-10-02', false), mk('2026-11-20', true)], [], '2026-12-01');
  assert.equal(r.tasks.length, 1);
  assert.equal(r.removed, 2);
  assert.equal(r.summaries[0].key, '1405-07');
  assert.equal(r.summaries[0].planned, 2);
  assert.equal(r.summaries[0].done, 1);
  assert.equal(r.summaries[0].minutesByCat.work, 30);
});

t('quote bag no repeats', () => {
  const ids = Array.from({ length: 20 }, (_, i) => 'q' + i);
  let bag: any;
  const seen = new Set<string>();
  for (let i = 0; i < 20; i++) { const r = drawFromBag(bag, ids); bag = r.bag; assert.ok(!seen.has(r.id!)); seen.add(r.id!); }
  const last = bag.order[19];
  const r = drawFromBag(bag, ids);
  assert.notEqual(r.id, last);
  assert.equal(drawFromBag(undefined, []).id, null);
});

t('streak + stage + occasions + series', () => {
  let p = { totalDone: 0, streak: 0, bestStreak: 0 } as any;
  p = touchStreak(p, '2026-11-29'); p = touchStreak(p, '2026-11-30'); p = touchStreak(p, '2026-12-01');
  assert.equal(p.streak, 3);
  assert.equal(liveStreak(p, '2026-12-02'), 3);
  assert.equal(liveStreak(p, '2026-12-03'), 0);
  assert.equal(stageOf(0).index, 0);
  assert.equal(stageOf(30).title, 'نهال');
  const o = nextOccurrence({ id: '1', title: 'تولد مامان', kind: 'birthday', jm: 9, jd: 14, remindDays: [3] }, '2026-12-01');
  assert.equal(o.days, 4);
  const past = nextOccurrence({ id: '2', title: 'x', kind: 'other', jm: 9, jd: 1, remindDays: [] }, '2026-12-01');
  assert.ok(past.days > 300);
  const s: Series = { id: 's', title: 'زبان', time: '16:30', duration: 60, category: 'personal', rule: 'weekly', weekday: 3, startDate: '2026-12-01', alarmLead: 10, active: true };
  assert.equal(seriesOccursOn(s, '2026-12-08'), true);
  assert.equal(seriesOccursOn(s, '2026-12-09'), false);
  const made = materializeSeries([s], [], '2026-12-01', 14);
  assert.equal(made.length, 2);
  assert.equal(materializeSeries([s], made, '2026-12-01', 14).length, 0);
});

t('quick add parser', () => {
  assert.deepEqual(parseQuick('جلسه فردا ساعت ۱۰ به مدت ۱ ساعت'), { title: 'جلسه', dayOffset: 1, time: '10:00', duration: 60 });
  assert.deepEqual(parseQuick('خرید نان پس‌فردا ساعت 4:30 عصر'), { title: 'خرید نان', dayOffset: 2, time: '16:30' });
  assert.deepEqual(parseQuick('ورزش برای ۳۰ دقیقه'), { title: 'ورزش', duration: 30 });
  assert.deepEqual(parseQuick('کلاس زبان'), { title: 'کلاس زبان' });
  const ics = buildIcs([{ uid: 'r', title: 'x', date: '2026-12-01', time: '10:00', alarms: [], rrule: 'FREQ=WEEKLY' }], new Date(), 'Asia/Tehran');
  assert.ok(ics.includes('RRULE:FREQ=WEEKLY'));
  assert.ok(ics.includes('DTSTART;TZID=Asia/Tehran:20261201T100000'), 'repeating keeps wall-clock time in the phone zone');
  assert.ok(ics.includes('BEGIN:VTIMEZONE') && ics.includes('TZID:Asia/Tehran'));
});

t('version helpers + release.json', () => {
  assert.equal(compareVersions('2.10.0', '2.9.3'), 1);
  assert.equal(compareVersions('2.1.0', '2.1.0'), 0);
  assert.equal(compareVersions('2.0.9', '2.1'), -1);
  const rel = [
    { version: '2.3.0', date: '', dataRisk: false, notes: [] },
    { version: '2.2.0', date: '', dataRisk: true, notes: [] },
    { version: '2.1.0', date: '', dataRisk: false, notes: [] },
  ];
  const p = pendingReleases('2.1.0', rel);
  assert.deepEqual(p.releases.map((r) => r.version), ['2.3.0', '2.2.0']);
  assert.equal(p.dataRisk, true);
  assert.equal(pendingReleases('2.2.0', rel).dataRisk, false);
  assert.equal(RELEASES[0].version, APP_VERSION);
  assert.ok(/^\d+\.\d+\.\d+$/.test(APP_VERSION));
});

t('quotes.json: 2000 unique, targets per category', () => {
  const q = JSON.parse(readFileSync(new URL('../public/data/quotes.json', import.meta.url), 'utf8'));
  assert.equal(q.quotes.length, 2000);
  assert.equal(new Set(q.quotes.map((x: any) => x.text)).size, 2000);
  assert.equal(new Set(q.quotes.map((x: any) => x.id)).size, 2000);
  assert.equal(q.categories.length, 16);
  const want: Record<string, number> = { tasky_women: 200, tasky_men: 200, pms: 200, menstruation: 100 };
  for (const [c, nWant] of Object.entries(want)) assert.equal(q.quotes.filter((x: any) => x.cat === c).length, nWant, c);
  for (const c of q.categories) assert.ok(q.quotes.some((x: any) => x.cat === c.id), c.id);
});

t('occasions 1405-1408: curated and complete', () => {
  for (const y of [1405, 1406, 1407, 1408]) {
    const f = JSON.parse(readFileSync(new URL('../public/data/occasions/' + y + '.json', import.meta.url), 'utf8'));
    assert.equal(f.year, y);
    const all = Object.values(f.days).flat() as [string, number][];
    const titles = all.map((e) => e[0]).join('|');
    assert.ok(f.days['01-01'].some((e: any) => e[0].includes('نوروز') && e[1] === 1), y + ' nowruz');
    assert.ok(titles.includes('روز مادر'), y + ' mother');
    assert.ok(titles.includes('روز پدر'), y + ' father');
    assert.ok(titles.includes('روز معلم'), y + ' teacher');
    assert.ok(titles.includes('شب یلدا'), y + ' yalda');
    assert.ok(titles.includes('عید سعید فطر'), y + ' eid');
    assert.ok(!titles.includes('معلولان') && !titles.includes('حقوق بشر') && !titles.includes('روز جهانی ایدز'), y + ' no awareness days');
    const intl = all.filter((e) => e[0].includes('جهانی') && !e[0].includes('کارگر') && !e[0].includes('زن'));
    assert.equal(intl.length, 0, y + ' international: ' + intl.map((e) => e[0]).join(', '));
    assert.ok(all.length >= 60 && all.length <= 90, y + ' size ' + all.length);
  }
});

t('pdf writer produces a valid structure', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const pdf = buildPdf([{ jpeg, width: 10, height: 14 }, { jpeg, width: 10, height: 14 }]);
  const text = new TextDecoder('latin1').decode(pdf);
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
  assert.ok(text.includes('/Count 2'));
  const startxref = +text.slice(text.lastIndexOf('startxref') + 9).trim().split(/\s/)[0];
  assert.ok(text.slice(startxref).startsWith('xref'));
  const entries = text.slice(startxref).split('\n').slice(3).filter((l) => / n $/.test(l));
  entries.forEach((e, i) => assert.ok(text.slice(+e.slice(0, 10)).startsWith(i + 1 + ' 0 obj'), 'offset of obj ' + (i + 1)));
});

t('backups: hash, snapshots, export reminder', () => {
  assert.equal(stableStringify({ b: 1, a: [1, { d: 2, c: 3 }] }), stableStringify({ a: [1, { c: 3, d: 2 }], b: 1 }));
  assert.equal(hashString('tasky'), hashString('tasky'));
  assert.notEqual(hashString('tasky'), hashString('tasky!'));
  const now = new Date('2026-12-10T10:00:00Z');
  assert.equal(autoSnapshot([], {}, 'h1', '2.1.0', now, 0, undefined), null, 'off');
  const first = autoSnapshot([], { x: 1 }, 'h1', '2.1.0', now, 3, undefined)!;
  assert.equal(first.length, 1);
  assert.equal(autoSnapshot(first, {}, 'h2', '2.1.0', now, 3, '2026-12-09T10:00:00Z'), null, 'not due yet');
  assert.equal(autoSnapshot(first, {}, 'h1', '2.1.0', now, 3, '2026-12-01T10:00:00Z'), null, 'unchanged data');
  let list = first;
  for (let i = 0; i < 8; i++) list = autoSnapshot(list, {}, 'h' + (i + 5), '2.1.0', now, 3, undefined, true)!;
  assert.equal(list.length, KEEP_SNAPSHOTS);
  assert.equal(list[0].hash, 'h12');
  assert.equal(exportDue(3, '2026-12-09T10:00:00Z', 'old', 'new', now), false, 'interval not reached');
  assert.equal(exportDue(3, '2026-12-01T10:00:00Z', 'old', 'new', now), true);
  assert.equal(exportDue(3, '2026-12-01T10:00:00Z', 'same', 'same', now), false, 'nothing changed');
  assert.equal(exportDue(0, undefined, undefined, 'x', now), false, 'off');
});

t('bottom nav visible on every screen after onboarding', () => {
  for (const u of ['/today', '/calendar', '/dashboard', '/profile', '/period', '/period/reports', '/period/report', '/period/checkin', '/period/calendar'])
    assert.equal(showNavFor(u, true), true, u);
  assert.equal(showNavFor('/welcome', true), false);
  assert.equal(modeForUrl('/today'), 'tasky');
  assert.equal(modeForUrl('/period/reports'), 'period');
  assert.equal(modeForUrl('/profile'), null);
  assert.equal(showNavFor('/today', false), false);
});

t('possessive suffix and age from birth date', () => {
  assert.equal(yourWord('درختچه'), 'درختچه\u200cات');
  assert.equal(yourWord('جوانه'), 'جوانه\u200cات');
  assert.equal(yourWord('درخت'), 'درختت');
  assert.equal(yourWord('نهال'), 'نهالت');
  const today = { jy: 1405, jm: 9, jd: 11 };
  assert.equal(ageOf({ birth: { jy: 1380, jm: 9, jd: 11 } }, today), 25, 'birthday today');
  assert.equal(ageOf({ birth: { jy: 1380, jm: 9, jd: 12 } }, today), 24, 'birthday tomorrow');
  assert.equal(ageOf({ birth: { jy: 1380, jm: 11, jd: 2 } }, today), 24);
  assert.equal(ageOf({ age: 31 }, today), 31, 'legacy age');
  assert.equal(ageOf(null, today), null);
});

t('partner lines: names filled in, nothing hardcoded', () => {
  assert.equal(PARTNER_LINES.length, 25);
  assert.equal(new Set(PARTNER_LINES.map((l) => l.id)).size, 25);
  for (const ph of ['menstruation', 'pms', 'luteal', 'follicular', 'ovulation'] as const) assert.ok(partnerLinesFor(ph).length >= 3, ph);
  for (const l of PARTNER_LINES) {
    assert.ok(l.text.includes('{p}'), l.id + ' uses partner name');
    assert.ok(!/احمد|سارا/.test(l.text), l.id + ' no hardcoded names');
  }
  assert.equal(renderPartnerLine('{n} جان، {p} کنارت است.', '  علی ', 'مریم'), 'مریم جان، علی کنارت است.');
  assert.ok(partnerChance('pms') > partnerChance('follicular'));
});

t('story stats and tiers', () => {
  const today = '2026-12-02';
  const mk = (date: string, time: string, done: boolean) => ({ date, time, duration: 30, done });
  const now = new Date(2026, 11, 2, 14, 0);
  const tasks = [mk(today, '08:00', true), mk(today, '10:00', true), mk(today, '12:00', false), mk(today, '18:00', false), mk('2026-11-30', '09:00', true)];
  const d = storyStats(tasks, 'day', today, now);
  assert.deepEqual([d.total, d.done, d.left, d.expected, d.pct], [4, 2, 2, 3, 50]);
  assert.equal(d.tier, 'ok');
  const w = storyStats(tasks, 'week', today, now);
  assert.equal(w.total, 5);
  assert.equal(w.days.length, 7);
  assert.equal(weekKeys(today)[0], '2026-11-28', 'week starts Saturday');
  assert.equal(storyTier(0, 0, 0), 'ok');
  assert.equal(storyTier(5, 5, 2), 'ahead', 'all done');
  assert.equal(storyTier(6, 3, 2), 'ahead', 'more than due');
  assert.equal(storyTier(6, 1, 4), 'behind');
  assert.equal(storyTier(6, 2, 4), 'ok');
  assert.ok(storyLine('behind', 'week', 0).startsWith('این هفته'));
  assert.ok(storyLine('ok', 'day', 1).startsWith('امروز'));
  for (const k of Object.keys(STORY_LINES) as (keyof typeof STORY_LINES)[]) assert.equal(STORY_LINES[k].length, 4);
});

t('share tasks: build + parse keep settings, map categories, validate', () => {
  const custom = { id: 'c-1', title: 'ورزش', color: '#FB923C' };
  const tasks = [
    { id: 'a', title: 'دویدن', date: '2026-12-04', time: '07:00', duration: 10, category: 'c-1', done: false, alarmLead: 5, createdAt: '', note: 'پارک' },
    { id: 'b', title: 'کلاس', date: '2026-12-05', time: '18:00', duration: 60, category: 'study', done: false, alarmLead: 10, createdAt: '', seriesId: 's1' },
  ];
  const series = [{ id: 's1', title: 'کلاس', time: '18:00', duration: 60, category: 'study', rule: 'weekly' as const, weekday: 0, startDate: '2026-12-05', alarmLead: 10, active: true }];
  const f = buildTaskShare(tasks, series, [...CATEGORIES, custom], ' مینا ');
  assert.equal(f.kind, 'tasks');
  assert.equal(f.from, 'مینا');
  assert.deepEqual(f.categories, [custom]);
  assert.deepEqual(f.tasks[0], { title: 'دویدن', date: '2026-12-04', time: '07:00', duration: 10, category: 'c-1', alarmLead: 5, note: 'پارک' });
  assert.deepEqual(f.tasks[1].repeat, { rule: 'weekly', weekday: 0 });
  // receiver already has «ورزش» under another id → reused; unknown category → personal
  const mine = [...CATEGORIES, { id: 'c-9', title: 'ورزش', color: '#000' }];
  let created = 0;
  const r = parseTaskShare(JSON.parse(JSON.stringify(f)), mine, (title, color) => (created++, { id: 'c-new', title, color }));
  assert.equal(created, 0);
  assert.equal(r.items[0].category, 'c-9');
  assert.equal(r.items[0].note, 'پارک');
  assert.deepEqual(r.items[1].repeat, { rule: 'weekly', weekday: 0 });
  const r2 = parseTaskShare(JSON.parse(JSON.stringify(f)), CATEGORIES, (title, color) => (created++, { id: 'c-new', title, color }));
  assert.equal(created, 1);
  assert.equal(r2.items[0].category, 'c-new');
  const bad = { ...f, tasks: [{ ...f.tasks[0], time: '25:00' }, { ...f.tasks[0], category: 'zzz', duration: -3, alarmLead: 'x' }] };
  const r3 = parseTaskShare(bad, CATEGORIES, (title, color) => ({ id: 'c-new', title, color }));
  assert.equal(r3.items.length, 1, 'invalid time dropped');
  assert.equal(r3.items[0].duration, 30);
  assert.equal(r3.items[0].alarmLead, 10);
  assert.throws(() => parseTaskShare({ app: 'tasky', schema: 1, data: {} }, CATEGORIES, () => custom), TaskShareError);
  assert.throws(() => parseTaskShare({ hello: 1 }, CATEGORIES, () => custom), TaskShareError);
});

(async () => {
  // personal letter: sealed with a throwaway profile (the real one's details never enter the repo)
  assert.equal(normalizeName(' مريم\u200c '), 'مریم');
  assert.equal(normalizeName('Mina'), 'mina');
  const content = { label: 'x', paras: ['سلام'], highlight: 0 } as unknown as LetterContent;
  const key = await deriveKeyHex(letterSeed('مریم', { jy: 1370, jm: 5, jd: 9 }, 'female'));
  const blob = await sealLetter(content, key);
  assert.deepEqual(await openLetter(key, blob), content);
  assert.ok(await tryUnlock('مريم ', { jy: 1370, jm: 5, jd: 9 }, 'female', blob), 'spelling variants open it');
  assert.equal(await tryUnlock('مریم', { jy: 1370, jm: 5, jd: 10 }, 'female', blob), null, 'other birthday');
  assert.equal(await tryUnlock('مریم', { jy: 1370, jm: 5, jd: 9 }, 'male', blob), null, 'other gender');
  assert.equal(await tryUnlock('مینا', { jy: 1370, jm: 5, jd: 9 }, 'female', blob), null, 'other name');
  assert.equal(await tryUnlock('مریم', undefined, 'female', blob), null, 'no birth date');
  const shipped = readFileSync(new URL('../src/app/core/letter.data.ts', import.meta.url), 'utf8');
  assert.ok(/"ct": "[A-Za-z0-9+/=]{200,}"/.test(shipped), 'shipped letter is ciphertext');
  assert.ok(!/[\u0600-\u06FF]/.test(shipped), 'no Persian plaintext in letter.data.ts');
  const bin = await sealBinary(new Uint8Array([1, 2, 3, 250]), key);
  assert.deepEqual(new Uint8Array((await openBinary(key, bin.slice().buffer))!), new Uint8Array([1, 2, 3, 250]));
  assert.equal(await openBinary('00'.repeat(32), bin.slice().buffer), null, 'wrong key cannot play the music');
  const music = readFileSync(new URL('../public/data/letter-music.bin', import.meta.url));
  assert.ok(music.length > 100000, 'music shipped');
  assert.ok(!(music[0] === 0x49 && music[1] === 0x44 && music[2] === 0x33) && !(music[0] === 0xff && (music[1] & 0xe0) === 0xe0), 'music is sealed, not a playable mp3');
  assert.ok(readFileSync(new URL('./postbuild.py', import.meta.url), 'utf8').includes("'data/letter-music.bin'"), 'music is not precached for everyone');
  n++;
  console.log('ok personal letter crypto + sealed music');
  console.log(`\n${n} test groups passed`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
