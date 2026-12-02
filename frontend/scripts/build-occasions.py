"""Builds public/data/occasions/<year>.json from the time.ir dataset.

Source: https://github.com/hasan-ahani/shamsi-holidays (MIT), scraped from time.ir.
Usage:  python3 scripts/build-occasions.py /path/to/shamsi-holidays/holidays 1405 1406 1407 1408

Curation: keep every official holiday, plus family, cultural, religious and professional
days that ordinary users want to remember. International awareness days and most
political anniversaries are dropped so the calendar stays uncluttered.
"""
import json, os, re, sys

KEEP = [
    # family & social
    'روز مادر', 'روز پدر', 'روز دختر', 'روز جوان', 'روز ملی کودک', 'روز عشق',
    # professions
    'روز معلم', 'کارگر', 'روز پرستار', 'روز پزشک', 'روز داروساز', 'روز دندانپزشک', 'روز مهندس',
    'روز حسابدار', 'روز دانشجو', 'روز دانش آموز', 'روز خبرنگار', 'روز آتش نشانی', 'روز دامپزشکی',
    'روز وکیل', 'روز ملی روانشناس', 'روز علوم آزمایشگاهی', 'روز سینما', 'روز ارتباطات',
    # literature & culture
    'سعدی', 'فردوسی', 'خیام', 'حافظ', 'مولوی', 'عطار', 'پروین اعتصامی', 'روز شعر و ادب پارسی',
    'شب یلدا', 'جشن مهرگان', 'جشن سده', 'جشن تیرگان', 'سیزده به در', 'روز کتاب', 'روز درختکاری',
    'روز موسیقی ایرانی', 'روز ملی خلیج فارس',
    # religious (non-holiday but widely observed)
    'ولادت امام رضا', 'شب قدر', 'روز عرفه', 'ولادت سالار شهیدان', 'ولادت حضرت معصومه',
    'ولادت حضرت زینب',
    # women
    'روزجهانی زنان',
]
DROP = ['زادروز فردوسی', 'جهانی نوروز', 'روز جهانی', 'هفته', 'ارتش', 'بسیج', 'سپاه', 'نیروی', 'پاسدار', 'جانباز']
ALLOW_INTERNATIONAL = ['کارگر', 'روزجهانی زنان']

RENAME = [
    (r'\s*علیه السلام', ' (ع)'),
    (r'\s*سلام الله علیها', ' (س)'),
    (r'\s*عجل الله تعالی فرجه', ' (عج)'),
    (r'\s*\(ره\)', ''),
    (r'جشن نوروز/جشن سال نو', 'جشن نوروز، آغاز سال نو'),
    (r'عیدنوروز', 'تعطیلات نوروز'),
    (r'\s*و روز پاسدار', ''),
    (r'روزجهانی کارگر', 'روز جهانی کارگر'),
    (r'روزجهانی زنان', 'روز جهانی زن'),
    (r'ولادت حضرت فاطمه زهرا \(س\) و روز مادر', 'ولادت حضرت فاطمه (س)، روز مادر و روز زن'),
    (r'مهر روز،جشن مهرگان', 'جشن مهرگان'),
    (r'جشن سده، گرامیداشتِ کشف آتش به دستِ هوشنگ شاه', 'جشن سده'),
    (r'جشن تیرگان،.*', 'جشن تیرگان'),
    (r'جشن شب یلدا، شب چلّه', 'شب یلدا'),
    (r'جشن سپندارمذگان و روز عشق', 'جشن سپندارمذگان، روز عشق'),
    (r'روزبزرگداشت', 'روز بزرگداشت'),
    (r'روز علوم آزمایشگاهی،.*', 'روز علوم آزمایشگاهی'),
    (r'روز بزرگداشت اختر چرخ ادب، پروین اعتصامی', 'روز بزرگداشت پروین اعتصامی'),
    (r'سالروز استقلال کانون وکلای دادگستری و روز وکیل مدافع', 'روز وکیل'),
    (r' و بهورز', ''),
    (r'جشن چهلم نوروز؛ روز ملی خلیج فارس', 'روز ملی خلیج فارس'),
    (r'روز بزرگداشت محمدبن زکریای رازی و روز داروساز', 'روز داروساز (بزرگداشت رازی)'),
    (r'روز بزرگداشت ابوعلی سینا و روز پزشک', 'روز پزشک (بزرگداشت ابن‌سینا)'),
    (r'روز بزرگداشت خواجه نصیر الدین طوسی و روز مهندس', 'روز مهندس (بزرگداشت خواجه نصیر)'),
    (r'بزرگداشت صفی‌الدین اُرمَوی و روز موسیقی ایرانی', 'روز موسیقی ایرانی'),
    (r'رحلت رسول اکرم؛شهادت', 'رحلت رسول اکرم و شهادت'),
    (r'\s+', ' '),
]

# Added by hand (not in the dataset): (month, day, title)
EXTRA = [(6, 4, 'روز کارمند')]


def clean(t: str) -> str:
    t = re.sub(r'\s*\[[^\]]*\]\s*$', '', t).strip()
    for a, b in RENAME:
        t = re.sub(a, b, t)
    return t.strip(' ،؛')


def keep(title: str, holiday: bool, month: int) -> bool:
    if holiday:
        return True
    if any(d in title for d in DROP) and not any(a in title for a in ALLOW_INTERNATIONAL):
        return False
    if 'سپندارمذگان' in title and month != 12:
        return False  # the dataset lists it twice; 5 Esfand is the official date
    return any(k in title for k in KEEP)


def build(src: str, year: int, out_dir: str) -> dict:
    data = json.load(open(os.path.join(src, f'{year}.json'), encoding='utf-8'))
    days = {}
    for x in data:
        mmdd = x['date'][5:]
        m = int(mmdd[:2])
        evs = []
        for e in x['events']:
            raw = e['description']
            h = bool(e['is_holiday'])
            if not keep(clean(raw), h, m) and not keep(raw, h, m):
                continue
            t = clean(raw)
            if t and [t, int(h)] not in evs:
                evs.append([t, int(h)])
        if evs:
            days[mmdd] = evs
    for m, d, t in EXTRA:
        k = f'{m:02d}-{d:02d}'
        days.setdefault(k, [])
        if not any(e[0] == t for e in days[k]):
            days[k].append([t, 0])
    # Chaharshanbe Suri (last Tuesday of Esfand) is computed in the app, since this dataset has no weekdays.
    out = {'year': year, 'source': 'time.ir (via github.com/hasan-ahani/shamsi-holidays, MIT), curated', 'days': dict(sorted(days.items()))}
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, f'{year}.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    return out


if __name__ == '__main__':
    src = sys.argv[1]
    here = os.path.dirname(os.path.abspath(__file__))
    out_dir = os.path.join(here, '..', 'public', 'data', 'occasions')
    for y in map(int, sys.argv[2:]):
        o = build(src, y, out_dir)
        n = sum(len(v) for v in o['days'].values())
        h = sum(1 for v in o['days'].values() for e in v if e[1])
        print(y, 'days', len(o['days']), 'events', n, 'holidays', h)
