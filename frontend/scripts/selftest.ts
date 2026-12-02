// Plain-Node tests for the pure core logic.  Run:  npx tsx scripts/selftest.ts
import assert from 'node:assert/strict';
import {
  toJalali, toGregorian, jalaliMonthLength, isLeapJalali, addDays, diffDays, persianWeekday,
  formatLong, keyOfJalali, fa, toAsciiDigits,
} from '../src/app/core/jalali';
import { cycleNow, computeStats, applyRetention, dayKind, phaseForDay } from '../src/app/core/cycle';
import { buildIcs, fold } from '../src/app/core/ics';
import { parseQuick, purgeTasks, drawFromBag, touchStreak, liveStreak, stageOf, nextOccurrence, seriesOccursOn, materializeSeries } from '../src/app/core/logic';
import { Task, Series } from '../src/app/core/models';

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
  assert.ok(ics.includes('DTSTART:20261201T163000'));
  assert.ok(ics.includes('DTEND:20261201T173000'));
  assert.ok(ics.includes('TRIGGER:-PT10M'));
  assert.ok(ics.includes('TRIGGER:PT0M'));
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
  const ics = buildIcs([{ uid: 'r', title: 'x', date: '2026-12-01', time: '10:00', alarms: [], rrule: 'FREQ=WEEKLY' }]);
  assert.ok(ics.includes('RRULE:FREQ=WEEKLY'));
});

console.log(`\n${n} test groups passed`);
