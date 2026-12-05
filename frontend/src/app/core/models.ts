import { DateKey } from './jalali';

export type Gender = 'female' | 'male';
export type AppMode = 'tasky' | 'period';

/** Built-in ids ('work', 'home', …) or a custom category id ('c-…'). */
export type CategoryId = string;

export interface Category {
  id: CategoryId;
  title: string;
  color: string;
}

export const CATEGORIES: Category[] = [
  { id: 'work', title: 'کار', color: '#60A5FA' },
  { id: 'home', title: 'خانه', color: '#A3E635' },
  { id: 'health', title: 'سلامت', color: '#F472B6' },
  { id: 'personal', title: 'شخصی', color: '#C084FC' },
  { id: 'study', title: 'مطالعه', color: '#FBBF24' },
  { id: 'family', title: 'خانواده', color: '#2DD4BF' },
];

/** Colors offered for custom categories. */
export const CATEGORY_COLORS = ['#FB923C', '#F87171', '#34D399', '#38BDF8', '#A78BFA', '#F472B6', '#FACC15', '#94A3B8'];

export const UNKNOWN_CATEGORY: Category = { id: '', title: 'بدون دسته', color: '#94A3B8' };

export type RepeatRule = 'none' | 'daily' | 'weekdays' | 'weekly';

export interface Task {
  id: string;
  title: string;
  date: DateKey;
  time: string; // "HH:MM"
  duration: number; // minutes
  category: CategoryId;
  done: boolean;
  doneAt?: string;
  alarmLead: number; // minutes before start; -1 = no alarm
  seriesId?: string;
  note?: string;
  createdAt: string;
  /** When it was last sent to the phone's calendar (bell turns inactive). Cleared when date/time change. */
  calAddedAt?: string;
  /** Imported from a task file someone shared (their name). */
  from?: string;
}

export type UnscheduledTask = Pick<Task, 'id' | 'title' | 'done'>;

export interface Series {
  id: string;
  title: string;
  time: string;
  duration: number;
  category: CategoryId;
  rule: RepeatRule;
  weekday?: number; // 0 = Saturday, for weekly
  startDate: DateKey;
  alarmLead: number;
  active: boolean;
  /** The repeating event was sent to the phone's calendar. */
  calAddedAt?: string;
}

export type OccasionKind = 'birthday' | 'anniversary' | 'other';

export interface PersonalOccasion {
  id: string;
  title: string;
  kind: OccasionKind;
  jm: number;
  jd: number;
  year?: number; // Jalali year of birth / wedding (optional)
  remindDays: number[]; // e.g. [7, 3, 1]
}

export interface JalaliDate {
  jy: number;
  jm: number;
  jd: number;
}

export interface Profile {
  name: string;
  /** Legacy (≤ 2.1): age typed at onboarding. Newer profiles store `birth` instead. */
  age?: number;
  /** Date of birth (Jalali). */
  birth?: JalaliDate;
  /** Optional name of the user's partner / loved one, used in some encouragement messages. */
  partner?: string;
  gender: Gender;
  createdAt: string;
  onboarded: boolean;
}

export interface Settings {
  mode: AppMode;
  defaultAlarmLead: number;
  addToCalendarDefault: boolean;
  pin?: { salt: string; hash: string };
  lockAfterSec: number;
  lastBackupAt?: string;
  backupReminderDays: number;
  notifyInApp: boolean;
  installHintDismissed?: boolean;
  /** Automatic backup interval in days (0 = off). */
  autoBackupDays: number;
  lastSnapshotAt?: string;
  lastSnapshotHash?: string;
  lastExportHash?: string;
  backupFailedAt?: string;
  /** Personal letter unlocked on this profile (key = derived AES key, hex). */
  letter?: { k: string; seenAt: string };
  /** Saving files: the one-time "Tasky folder" guide was dismissed. */
  folderGuideDismissed?: boolean;
  /** Categories the user made (pencil chip in the add-task sheet). */
  customCats?: Category[];
}

export const DEFAULT_SETTINGS: Settings = {
  mode: 'tasky',
  defaultAlarmLead: 10,
  addToCalendarDefault: true,
  lockAfterSec: 60,
  backupReminderDays: 14,
  notifyInApp: true,
  autoBackupDays: 3,
};

export interface MonthSummary {
  key: string; // Jalali "1405-09"
  planned: number;
  done: number;
  minutesByCat: Partial<Record<CategoryId, number>>;
}

export interface Progress {
  totalDone: number; // lifetime, survives the 30-day purge
  streak: number;
  bestStreak: number;
  lastActiveDay?: DateKey;
}

// ---------- Period mode ----------

export type Phase = 'menstruation' | 'follicular' | 'ovulation' | 'luteal' | 'pms';

export const PHASE_INFO: Record<Phase, { title: string; color: string; soft: string; ink: string }> = {
  menstruation: { title: 'قاعدگی', color: '#E11D48', soft: '#FFE4EA', ink: '#9F1239' },
  follicular: { title: 'فاز فولیکولار', color: '#FDBA8C', soft: '#FFF1E6', ink: '#C2410C' },
  ovulation: { title: 'باروری / تخمک‌گذاری', color: '#F59E0B', soft: '#FEF3C7', ink: '#92400E' },
  luteal: { title: 'فاز لوتئال', color: '#F3B4C4', soft: '#FDF0F3', ink: '#9D174D' },
  pms: { title: 'PMS', color: '#A78BFA', soft: '#EDE9FE', ink: '#5B21B6' },
};

export interface Cycle {
  start: DateKey;
  end?: DateKey; // last bleeding day
}

export type Flow = 0 | 1 | 2 | 3; // none, light, medium, heavy

export interface DayLog {
  date: DateKey;
  mood?: number; // 0..4
  flow?: Flow;
  symptoms: string[];
  energy?: number; // 0..100
  note?: string;
  savedAt: string;
}

export interface PeriodSettings {
  cycleLength: number;
  periodLength: number;
  medications?: string;
  conditions?: string;
}

export const SYMPTOMS = [
  'گرفتگی شکم', 'سردرد', 'نفخ', 'کمردرد', 'جوش پوستی', 'خستگی',
  'حساسیت سینه', 'هوس شیرینی', 'بی‌خوابی', 'تغییر خلق', 'حالت تهوع', 'انرژی بالا',
];

export const MOODS = ['خیلی بد', 'بد', 'معمولی', 'خوب', 'عالی'];
export const FLOWS = ['هیچ', 'کم', 'متوسط', 'زیاد'];

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
