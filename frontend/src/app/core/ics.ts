/** Builds iCalendar (.ics) files so the phone's own Calendar app rings the alarm. */
import { DateKey, addDays, dateAt } from './jalali';

export interface IcsEvent {
  uid: string;
  title: string;
  date: DateKey;
  time?: string; // "HH:MM"; omitted = all-day
  duration?: number; // minutes
  description?: string;
  alarms: number[]; // minutes before start (0 = at start)
  allDayAlarmHour?: string; // for all-day events, e.g. "09:00" on that day
  rrule?: string; // e.g. "FREQ=WEEKLY"
}

const pad = (n: number) => (n < 10 ? '0' : '') + n;

function stamp(d: Date): string {
  return (
    d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' +
    pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + 'Z'
  );
}

/** Wall-clock time in the phone's zone (used with TZID for repeating events). */
function local(d: Date): string {
  return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + 'T' + pad(d.getHours()) + pad(d.getMinutes()) + '00';
}

/** The phone's IANA time zone, e.g. "Asia/Tehran". */
export function deviceZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function offsetText(mins: number): string {
  const sign = mins >= 0 ? '+' : '-';
  const a = Math.abs(mins);
  return sign + pad(Math.floor(a / 60)) + pad(a % 60);
}

/** Minimal VTIMEZONE (current offset) so the TZID is valid; calendars that know the zone use their own rules. */
function vtimezone(tz: string, at: Date): string[] {
  const off = offsetText(-at.getTimezoneOffset());
  return ['BEGIN:VTIMEZONE', 'TZID:' + tz, 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:' + off, 'TZOFFSETTO:' + off, 'END:STANDARD', 'END:VTIMEZONE'];
}

function dateOnly(k: DateKey): string {
  return k.replace(/-/g, '');
}

export function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

/** RFC 5545 line folding at 75 octets, never splitting a UTF-8 character. */
export function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74;
    if (bytes + b > limit) {
      out.push(cur);
      cur = '';
      bytes = 0;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

/**
 * Times are never "floating": Google Calendar (and some others) read a floating time as GMT,
 * which shifted events by the phone's offset (e.g. 3:30 in Tehran). One-off events are written
 * in UTC (exact instant); repeating events use the phone's TZID so they keep their wall-clock time.
 */
export function buildIcs(events: IcsEvent[], now = new Date(), tz = deviceZone()): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tasky//FA//',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];
  const repeating = events.find((e) => e.time && e.rrule);
  if (repeating) lines.push(...vtimezone(tz, dateAt(repeating.date, repeating.time!)));
  for (const e of events) {
    lines.push('BEGIN:VEVENT');
    lines.push('UID:' + e.uid + '@tasky.app');
    lines.push('DTSTAMP:' + stamp(now));
    if (e.time) {
      const start = dateAt(e.date, e.time);
      const end = new Date(start.getTime() + (e.duration || 30) * 60000);
      if (e.rrule) {
        lines.push('DTSTART;TZID=' + tz + ':' + local(start));
        lines.push('DTEND;TZID=' + tz + ':' + local(end));
      } else {
        lines.push('DTSTART:' + stamp(start));
        lines.push('DTEND:' + stamp(end));
      }
    } else {
      lines.push('DTSTART;VALUE=DATE:' + dateOnly(e.date));
      lines.push('DTEND;VALUE=DATE:' + dateOnly(addDays(e.date, 1)));
    }
    if (e.rrule) lines.push('RRULE:' + e.rrule);
    lines.push('SUMMARY:' + escapeText(e.title));
    if (e.description) lines.push('DESCRIPTION:' + escapeText(e.description));
    for (const a of e.alarms) {
      lines.push('BEGIN:VALARM');
      lines.push('ACTION:DISPLAY');
      lines.push('DESCRIPTION:' + escapeText(e.title));
      if (e.time) {
        lines.push('TRIGGER:' + (a <= 0 ? '-PT0M' : '-PT' + a + 'M'));
      } else {
        // All-day: alarm `a` days before at the given hour.
        const [h, m] = (e.allDayAlarmHour || '09:00').split(':').map(Number);
        const mins = h * 60 + m - a * 1440;
        lines.push('TRIGGER:' + (mins >= 0 ? 'PT' + mins + 'M' : '-PT' + -mins + 'M'));
      }
      lines.push('END:VALARM');
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
