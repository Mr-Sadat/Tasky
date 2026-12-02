"""Builds public/data/quotes.json from scripts/quotes/*.txt.

Each category has one or more files named <category>.txt / <category>-<anything>.txt.
The first line of <category>.txt is a header:  # <Persian title> | <mode>
Every other non-empty line is one quote. Lines starting with # are comments.

Checks (the build fails on any of them):
  * every category reaches its target count (TARGETS)
  * no exact duplicates after normalisation, across all categories
  * no near-duplicates (same words in a different order, or >= 85% word overlap)

All quotes are original to Tasky, or traditional Persian proverbs (public domain).
Usage:  python3 scripts/build-quotes.py
"""
import glob, json, os, re, sys

TARGETS = {
    'tasky_women': 200, 'tasky_men': 200, 'pms': 200, 'menstruation': 100,
    'morning': 150, 'task_done': 150, 'replan': 100, 'focus': 100, 'evening_review': 100, 'streak': 100,
    'follicular': 120, 'ovulation': 100, 'luteal': 100, 'occasions': 100, 'seasonal': 100, 'proverbs': 80,
}
ORDER = list(TARGETS)

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'quotes')
OUT = os.path.join(HERE, '..', 'public', 'data', 'quotes.json')


def norm(t: str) -> str:
    t = t.replace('‌', ' ').replace('ي', 'ی').replace('ك', 'ک')
    t = re.sub(r'[«»"\'.,،!؟?؛:;…\-–—()]', ' ', t)
    return re.sub(r'\s+', ' ', t).strip()


def words(t: str) -> set:
    return {w for w in norm(t).split() if len(w) > 1}


def load():
    cats = {}
    for cid in ORDER:
        files = sorted(glob.glob(os.path.join(SRC, cid + '.txt')) + glob.glob(os.path.join(SRC, cid + '-*.txt')))
        title, mode, items = cid, 'both', []
        for path in files:
            for i, line in enumerate(open(path, encoding='utf-8')):
                line = line.strip()
                if not line:
                    continue
                if line.startswith('#'):
                    if i == 0 and path.endswith(cid + '.txt') and '|' in line:
                        title, mode = [x.strip() for x in line[1:].split('|')]
                    continue
                items.append(line)
        cats[cid] = (title, mode, items)
    return cats


def check(cats) -> list:
    errors = []
    seen = {}
    sigs = []
    for cid, (_, _, items) in cats.items():
        if len(items) < TARGETS[cid]:
            errors.append(f'{cid}: {len(items)} / {TARGETS[cid]}')
        for q in items:
            n = norm(q)
            if n in seen:
                errors.append(f'duplicate: «{q}» ({cid} / {seen[n]})')
                continue
            seen[n] = cid
            sigs.append((words(q), q, cid))
    # near-duplicates (O(n^2) on ~2000 items is fine)
    for i in range(len(sigs)):
        a, qa, ca = sigs[i]
        if len(a) < 4:
            continue
        for j in range(i + 1, len(sigs)):
            b, qb, cb = sigs[j]
            if len(b) < 4:
                continue
            inter = len(a & b)
            if inter / max(len(a), len(b)) >= 0.85:
                errors.append(f'near-duplicate: «{qa}» ({ca}) ~ «{qb}» ({cb})')
    return errors


def main():
    cats = load()
    errors = check(cats)
    for e in errors:
        print('ERROR', e)
    out_cats, quotes = [], []
    for cid in ORDER:
        title, mode, items = cats[cid]
        out_cats.append({'id': cid, 'title': title, 'mode': mode})
        for i, t in enumerate(items[: TARGETS[cid]], 1):
            quotes.append({'id': f'{cid}-{i:04d}', 'cat': cid, 'text': t})
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump({'version': 2, 'categories': out_cats, 'quotes': quotes}, f, ensure_ascii=False, separators=(',', ':'))
    for cid in ORDER:
        print(f'{cid:16} {len(cats[cid][2]):4} / {TARGETS[cid]}')
    print(len(quotes), 'quotes ->', os.path.normpath(OUT))
    sys.exit(1 if errors else 0)


if __name__ == '__main__':
    main()
