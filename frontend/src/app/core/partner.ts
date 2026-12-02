/**
 * Encouragement lines that use the user's partner / loved one's name.
 * {p} = partner's name, {n} = the user's own name. Nothing personal is hardcoded:
 * every user sees the names they entered, and users without a partner name never see these.
 */
import { Phase } from './models';

export interface PartnerLine {
  id: string;
  phase: Phase;
  text: string;
}

const L = (phase: Phase, prefix: string, lines: string[]): PartnerLine[] =>
  lines.map((text, i) => ({ id: `${prefix}${i + 1}`, phase, text }));

export const PARTNER_LINES: PartnerLine[] = [
  ...L('menstruation', 'pm', [
    '{n} جان، {p} می‌خواهد بدانی امروز لازم نیست قوی باشی. استراحت کن؛ او همین‌جا کنارت است.',
    'امروز آرام‌تر پیش برو. {p} گفته برایش مهم نیست چقدر کار کردی؛ مهم این است که حالت خوب باشد.',
    '{p} خیلی دوستت دارد، {n}. حتی روزهایی که خسته‌ای، برای او دوست‌داشتنی‌ترین آدم دنیا هستی.',
    'یک لیوان دمنوش گرم، یک پتوی نرم، و این جمله از طرف {p}: «تو برای من همیشه عزیزی.»',
    '{n} جان، بدنت این روزها کار سختی انجام می‌دهد. {p} به تو افتخار می‌کند، حتی وقتی فقط استراحت می‌کنی.',
    'اگر امروز کارها عقب افتاد، اشکالی ندارد. {p} می‌گوید تو از هر فهرست کاری مهم‌تری.',
    '{p} امروز به تو فکر می‌کند و آرزو می‌کند دردت زودتر آرام شود. مراقب خودت باش، {n}.',
    'لازم نیست حالت خوب به نظر برسد. {p} تو را در همه‌ی حال‌هایت دوست دارد.',
  ]),
  ...L('pms', 'pp', [
    'اگر این روزها زودتر دلت می‌گیرد یا حوصله نداری، طبیعی است. {p} صبور است و کنارت می‌ماند.',
    '{n} جان، {p} می‌گوید تو برایش همیشه فوق‌العاده‌ای، حتی روزهایی که خودت این را حس نمی‌کنی.',
    'حال‌هایت هرچه باشد، از ارزش تو چیزی کم نمی‌کند. {p} این را بهتر از هر کسی می‌داند.',
    'امروز با خودت مهربان باش؛ همان‌طور که {p} با تو مهربان است.',
    'اگر بی‌دلیل اشکت درآمد، اشکالی ندارد. {p} می‌خواهد بدانی می‌توانی به او تکیه کنی.',
    '{p} گفته: «لازم نیست چیزی را توضیح بدهی؛ فقط بگو چه چیزی حالت را بهتر می‌کند.»',
    'کمی شکلات، کمی سکوت، و یک یادآوری: {p} تو را همان‌طور که هستی دوست دارد، {n}.',
    '{n} جان، این چند روز می‌گذرد. چیزی که نمی‌گذرد، دوست داشتنِ {p} است.',
  ]),
  ...L('luteal', 'pl', [
    'انرژی‌ات کمتر شده؟ عیبی ندارد. {p} می‌گوید آهسته رفتن هم رفتن است.',
    'امروز یک کار را کم کن و یک لحظه را برای خودت نگه دار. {p} از این تصمیم خوشحال می‌شود.',
    '{n} جان، {p} قدر همه‌ی تلاش‌های بی‌صدایت را می‌داند.',
  ]),
  ...L('follicular', 'pf', [
    'انرژی تازه‌ات را حس می‌کنی؟ {p} از دیدن شوق تو لذت می‌برد، {n}.',
    'امروز روز خوبی برای شروع است. {p} پشتت است؛ قدم اول را بردار.',
    '{p} می‌گوید وقتی تو می‌درخشی، دنیای او هم روشن‌تر می‌شود.',
  ]),
  ...L('ovulation', 'po', [
    '{n}، امروز همان‌قدر زیبایی که {p} همیشه می‌گوید.',
    'حال خوبت را جشن بگیر؛ {p} هم کنار تو لبخند می‌زند.',
    'امروز به خودت افتخار کن؛ {p} هر روز به تو افتخار می‌کند.',
  ]),
];

/** Share of quote slots that use a partner line, by phase (gentler days get more). */
export function partnerChance(phase: Phase): number {
  return phase === 'menstruation' || phase === 'pms' ? 0.5 : 0.34;
}

export function partnerLinesFor(phase: Phase): PartnerLine[] {
  return PARTNER_LINES.filter((l) => l.phase === phase);
}

/** Fills the names in. Extra spaces and ZWNJ around names are trimmed. */
export function renderPartnerLine(text: string, partner: string, name: string): string {
  const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
  return text.replaceAll('{p}', clean(partner)).replaceAll('{n}', clean(name));
}
