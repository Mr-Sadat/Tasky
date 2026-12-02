/** Pure menstrual-cycle maths. No Angular here so it can be unit tested with plain Node. */
import { DateKey, addDays, diffDays } from './jalali';
import { Cycle, DayLog, Phase, PeriodSettings } from './models';

export const KEEP_COMPLETED_CYCLES = 6;

export interface CycleStats {
  avgCycle: number;
  avgPeriod: number;
  minCycle: number | null;
  maxCycle: number | null;
  lengths: { start: DateKey; length: number; period: number }[]; // completed cycles, newest first
  basedOn: number; // number of completed cycles used
}

export function sortCycles(cycles: Cycle[]): Cycle[] {
  return [...cycles].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
}

export function periodLengthOf(c: Cycle, fallback: number): number {
  return c.end ? diffDays(c.start, c.end) + 1 : fallback;
}

export function computeStats(cyclesIn: Cycle[], s: PeriodSettings): CycleStats {
  const cycles = sortCycles(cyclesIn);
  const lengths: CycleStats['lengths'] = [];
  for (let i = cycles.length - 2; i >= 0 && lengths.length < KEEP_COMPLETED_CYCLES; i--) {
    const len = diffDays(cycles[i].start, cycles[i + 1].start);
    lengths.push({ start: cycles[i].start, length: len, period: periodLengthOf(cycles[i], s.periodLength) });
  }
  // Ignore implausible gaps (e.g. a forgotten month) when averaging.
  const usable = lengths.filter((l) => l.length >= 15 && l.length <= 60);
  const avgCycle = usable.length ? Math.round(usable.reduce((a, l) => a + l.length, 0) / usable.length) : s.cycleLength;
  const withEnd = cycles.filter((c) => !!c.end).slice(-KEEP_COMPLETED_CYCLES);
  const avgPeriod = withEnd.length
    ? Math.round(withEnd.reduce((a, c) => a + periodLengthOf(c, s.periodLength), 0) / withEnd.length)
    : s.periodLength;
  return {
    avgCycle,
    avgPeriod,
    minCycle: usable.length ? Math.min(...usable.map((l) => l.length)) : null,
    maxCycle: usable.length ? Math.max(...usable.map((l) => l.length)) : null,
    lengths,
    basedOn: usable.length,
  };
}

export interface CycleNow {
  hasData: boolean;
  start: DateKey | null;
  day: number; // 1-based cycle day
  length: number; // expected length of this cycle
  phase: Phase;
  nextStart: DateKey | null;
  daysToNext: number;
  ovulation: DateKey | null;
  fertileStart: DateKey | null;
  fertileEnd: DateKey | null;
  pmsStart: DateKey | null;
  lateBy: number; // days past expected start (0 if not late)
  inPeriod: boolean;
}

/** Phase of a day given the cycle start, cycle length and period length. */
export function phaseForDay(day: number, length: number, periodLen: number): Phase {
  const ov = length - 13; // ovulation day (1-based) = next start - 14 days
  if (day <= periodLen) return 'menstruation';
  if (day >= ov - 5 && day <= ov + 1) return 'ovulation';
  if (day > length - 5) return 'pms';
  if (day < ov - 5) return 'follicular';
  return 'luteal';
}

export function cycleNow(cyclesIn: Cycle[], s: PeriodSettings, today: DateKey): CycleNow {
  const cycles = sortCycles(cyclesIn).filter((c) => c.start <= today);
  const stats = computeStats(cyclesIn, s);
  const last = cycles[cycles.length - 1];
  if (!last) {
    return {
      hasData: false, start: null, day: 0, length: stats.avgCycle, phase: 'follicular', nextStart: null,
      daysToNext: 0, ovulation: null, fertileStart: null, fertileEnd: null, pmsStart: null, lateBy: 0, inPeriod: false,
    };
  }
  const length = stats.avgCycle;
  const periodLen = periodLengthOf(last, stats.avgPeriod);
  const day = diffDays(last.start, today) + 1;
  const nextStart = addDays(last.start, length);
  const ovulation = addDays(nextStart, -14);
  const inPeriod = last.end ? today <= last.end : day <= periodLen;
  let phase = phaseForDay(Math.min(day, length), length, periodLen);
  if (last.end && today > last.end && phase === 'menstruation') phase = 'follicular';
  if (!last.end && day <= periodLen) phase = 'menstruation';
  const lateBy = Math.max(0, diffDays(nextStart, today) + 0);
  return {
    hasData: true,
    start: last.start,
    day,
    length,
    phase: lateBy > 0 ? 'pms' : phase,
    nextStart,
    daysToNext: Math.max(0, diffDays(today, nextStart)),
    ovulation,
    fertileStart: addDays(ovulation, -5),
    fertileEnd: addDays(ovulation, 1),
    pmsStart: addDays(nextStart, -5),
    lateBy,
    inPeriod,
  };
}

export type DayKind = 'period' | 'predicted-period' | 'fertile' | 'ovulation' | 'pms' | 'none';

/** What to paint on a calendar day: recorded periods first, then predictions from the latest cycle. */
export function dayKind(cyclesIn: Cycle[], s: PeriodSettings, date: DateKey, today: DateKey): DayKind {
  const cycles = sortCycles(cyclesIn);
  const stats = computeStats(cyclesIn, s);
  for (const c of cycles) {
    const end = c.end ?? addDays(c.start, (c === cycles[cycles.length - 1] ? stats.avgPeriod : s.periodLength) - 1);
    if (date >= c.start && date <= end) return 'period';
  }
  const last = cycles[cycles.length - 1];
  if (!last) return 'none';
  // Locate the predicted cycle that contains `date` (current or a future one).
  let start = last.start;
  if (date < start) {
    // Past day inside a recorded cycle: show fertile/PMS estimates relative to its real next start.
    const idx = cycles.findIndex((c, i) => date >= c.start && (i === cycles.length - 1 || date < cycles[i + 1].start));
    if (idx < 0) return 'none';
    const len = idx < cycles.length - 1 ? diffDays(cycles[idx].start, cycles[idx + 1].start) : stats.avgCycle;
    return kindInCycle(diffDays(cycles[idx].start, date) + 1, len, stats.avgPeriod, false);
  }
  let guard = 0;
  while (diffDays(start, date) >= stats.avgCycle && guard++ < 24) start = addDays(start, stats.avgCycle);
  const predicted = start !== last.start;
  const day = diffDays(start, date) + 1;
  if (predicted && day <= stats.avgPeriod && date >= today) return 'predicted-period';
  return kindInCycle(day, stats.avgCycle, stats.avgPeriod, true);
}

function kindInCycle(day: number, length: number, periodLen: number, _future: boolean): DayKind {
  const ov = length - 13;
  if (day === ov) return 'ovulation';
  if (day >= ov - 5 && day <= ov + 1) return 'fertile';
  if (day > length - 5 && day <= length) return 'pms';
  if (day <= periodLen) return 'none';
  return 'none';
}

/** Keeps the current cycle plus the last 6 completed ones, and logs from that range only. */
export function applyRetention(cyclesIn: Cycle[], logs: Record<string, DayLog>): {
  cycles: Cycle[];
  logs: Record<string, DayLog>;
} {
  const cycles = sortCycles(cyclesIn).slice(-(KEEP_COMPLETED_CYCLES + 1));
  const oldest = cycles[0]?.start;
  const kept: Record<string, DayLog> = {};
  for (const k of Object.keys(logs)) {
    if (!oldest || k >= oldest) kept[k] = logs[k];
  }
  return { cycles, logs: kept };
}

/** Symptom frequency per phase across the kept history (for the report heatmap). */
export function symptomHeat(
  cyclesIn: Cycle[],
  logs: Record<string, DayLog>,
  s: PeriodSettings,
): { symptom: string; total: number; byPhase: Record<Phase, number> }[] {
  const cycles = sortCycles(cyclesIn);
  const stats = computeStats(cyclesIn, s);
  const map = new Map<string, { total: number; byPhase: Record<Phase, number> }>();
  for (const k of Object.keys(logs)) {
    const log = logs[k];
    const idx = cycles.findIndex((c, i) => k >= c.start && (i === cycles.length - 1 || k < cycles[i + 1].start));
    if (idx < 0) continue;
    const len = idx < cycles.length - 1 ? diffDays(cycles[idx].start, cycles[idx + 1].start) : stats.avgCycle;
    const ph = phaseForDay(diffDays(cycles[idx].start, k) + 1, len, periodLengthOf(cycles[idx], stats.avgPeriod));
    for (const sym of log.symptoms) {
      if (!map.has(sym)) map.set(sym, { total: 0, byPhase: { menstruation: 0, follicular: 0, ovulation: 0, luteal: 0, pms: 0 } });
      const e = map.get(sym)!;
      e.total++;
      e.byPhase[ph]++;
    }
  }
  return [...map.entries()]
    .map(([symptom, v]) => ({ symptom, ...v }))
    .sort((a, b) => b.total - a.total);
}
