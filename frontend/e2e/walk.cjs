/* End-to-end walkthrough of a BUILT Tasky (e.g. the pages-build snapshot) at iPhone size.
 * Usage:  BASE=http://localhost:8766/Tasky/ SITE=/path/to/served/Tasky OUT=/tmp/shots node e2e/walk.cjs
 * Needs: playwright (chromium). Exits 1 if any check fails.
 */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE || 'http://localhost:8766/Tasky/';
const SITE = process.env.SITE; // served folder, used to simulate a new release
const OUT = process.env.OUT || '/tmp/tasky-shots';
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok: !!ok, extra }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  — ' + extra : '')); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'fa-IR', timezoneId: 'Asia/Tehran', acceptDownloads: true });
  // Like an iPhone: no folder picker (Safari has none), so saving goes through share/download.
  await ctx.addInitScript(() => { try { delete Window.prototype.showDirectoryPicker; delete window.showDirectoryPicker; } catch {} });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const shot = async (n) => { await page.waitForTimeout(600); await page.screenshot({ path: path.join(OUT, n + '.png') }); };
  const nav = (name) => page.locator('nav').getByRole('link', { name, exact: true });
  const noHScroll = async (where) => {
    const r = await page.evaluate(() => { window.scrollTo(200, window.scrollY); return { sx: window.scrollX, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }; });
    check('no horizontal page movement: ' + where, r.sx === 0 && r.sw <= r.cw + 1, JSON.stringify(r));
  };
  const confirmYes = async (label) => { await page.getByRole('alertdialog').getByRole('button', { name: label }).click(); };

  // ---------- Welcome & onboarding ----------
  await page.goto(BASE, { waitUntil: 'networkidle' });
  const VER = process.env.VER || '۲.۲.۰';
  check('welcome shows version ' + VER, await page.getByText('نسخه‌ی ' + VER).isVisible());
  await shot('01-welcome');
  check('welcome: new general welcome text', await page.getByText('به تسکی خوش آمدی').isVisible() && await page.getByText('همراهی کوچک و آرام').isVisible());
  await page.getByRole('button', { name: 'شروع کنیم' }).click();
  await page.fill('#nm', 'مینا');
  check('onboarding: no age field, birth date selects instead', (await page.locator('#ag').count()) === 0 && (await page.locator('#ob-birth-d').count()) === 1);
  await page.getByRole('radio', { name: /زن/ }).click();
  check('onboarding: continue needs a birth date', await page.getByRole('button', { name: 'ادامه' }).isDisabled());
  await page.selectOption('#ob-birth-d', '14');
  await page.selectOption('#ob-birth-m', '6');
  await page.selectOption('#ob-birth-y', '1376');
  await page.fill('#pt', 'رضا');
  await shot('01b-about');
  const fs16 = await page.$eval('#nm', (e) => getComputedStyle(e).fontSize);
  check('inputs are 16px (no iOS focus zoom)', fs16 === '16px', fs16);
  const vp = await page.$eval('meta[name=viewport]', (e) => e.content);
  check('viewport blocks zoom', vp.includes('maximum-scale=1'), vp);
  await page.getByRole('button', { name: 'ادامه' }).click();
  await page.waitForTimeout(400);
  check('onboarding: no personal letter for other profiles', (await page.locator('.lt-root').count()) === 0);
  await page.getByRole('button', { name: '۷ روز پیش' }).click();
  await page.getByRole('button', { name: 'ادامه' }).click();
  await page.getByRole('button', { name: 'ادامه' }).click();
  await page.getByRole('button', { name: 'بزن بریم' }).click();
  await page.waitForTimeout(500);

  // ---------- Today: add, edit, delete ----------
  const add = async (title) => {
    await page.getByRole('button', { name: 'افزودن کار', exact: true }).click();
    await page.fill('#tt', title);
    const sw = page.getByRole('switch', { name: 'افزودن به تقویم گوشی' });
    if ((await sw.getAttribute('aria-checked')) === 'true') await sw.click();
    await page.getByRole('button', { name: 'ذخیره کار' }).click();
    await page.waitForTimeout(300);
  };
  await add('جلسه تیم امروز ساعت ۹ به مدت ۱ ساعت');
  await add('کلاس زبان امروز ساعت ۲۰');
  await add('خرید میوه امروز ساعت ۲۲');
  await add('تست حذف امروز ساعت ۲۳');
  await page.getByRole('button', { name: 'انجام شد' }).first().click();
  await page.waitForTimeout(400);
  await shot('02-today');
  check('today: edit/delete buttons on each task', (await page.getByRole('button', { name: /^ویرایش / }).count()) === 4);
  await page.getByRole('button', { name: 'ویرایش کلاس زبان' }).click();
  await page.fill('#tt', 'کلاس زبان انگلیسی');
  await page.getByRole('button', { name: 'ذخیره تغییرات' }).click();
  await page.waitForTimeout(300);
  check('today: edit keeps time and changes title', await page.getByText('کلاس زبان انگلیسی').isVisible() && (await page.getByText('۲۰:۰۰').count()) > 0);
  await page.getByRole('button', { name: 'حذف تست حذف' }).click();
  await shot('03-confirm-delete');
  await confirmYes('حذف');
  await page.waitForTimeout(300);
  check('today: delete removes task', (await page.getByText('تست حذف').count()) === 0);
  check('today: progress updates (1 of 3)', await page.getByText('۱ از ۳ کار امروز انجام شد').isVisible());
  check('today: no "another quote" button', (await page.getByRole('button', { name: /جمله‌ی دیگه/ }).count()) === 0);
  await noHScroll('today');

  // ---------- Calendar: delete from day list ----------
  await nav('تقویم').click();
  await page.waitForTimeout(400);
  await shot('04-calendar');
  check('calendar: delete icon per task', (await page.getByRole('button', { name: /^حذف / }).count()) === 3);
  await page.getByRole('button', { name: 'حذف خرید میوه' }).click();
  await confirmYes('حذف');
  await page.waitForTimeout(300);
  check('calendar: list updates after delete', (await page.getByText('خرید میوه').count()) === 0);
  await noHScroll('calendar');

  await nav('داشبورد').click();
  await page.waitForTimeout(400);
  check('dashboard reflects deletion (1 of 2)', await page.getByText('از ۲').first().isVisible());
  await shot('05-dashboard');

  // ---------- Profile: Tasky mode content ----------
  await nav('پروفایل').click();
  await page.waitForTimeout(500);
  const body = async () => page.locator('.screen').innerText();
  let t = await body();
  check('profile (tasky): personal occasions + alarms shown', t.includes('مناسبت‌های شخصی') && t.includes('هشدار کارها'));
  check('profile (tasky): no cycle settings', !t.includes('تنظیمات چرخه') && !t.includes('طول معمول چرخه'));
  check('profile: version + build shown', new RegExp('نسخه‌ی ' + VER.replace(/\./g, '\\.') + ' \\([0-9a-f]{7}\\)').test(t), (t.match(/نسخه‌ی[^\n]*\)/) || [''])[0]);
  check('profile: no "another quote" button', !t.includes('یه جمله‌ی دیگه'));
  check('auto backup: first internal snapshot exists', t.includes('آخرین پشتیبان داخلی') && t.includes('نسخه‌های داخلی'));
  await shot('06-profile-tasky');

  // Backup file content: no PIN, has data
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'ذخیره در پوشه‌ی Tasky' }).click()]);
  const backupPath = path.join(OUT, dl.suggestedFilename());
  await dl.saveAs(backupPath);
  const bk = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
  check('backup file name', /^Tasky-backup-14\d\d-\d\d-\d\d\.json$/.test(dl.suggestedFilename()), dl.suggestedFilename());
  check('backup contains tasks and no PIN', bk.app === 'tasky' && bk.version === (process.env.VERSION_ASCII || '2.2.0') && bk.data.tasks.length === 2 && !bk.data.settings.pin);
  await page.waitForTimeout(400);
  t = await body();
  check('profile shows last successful backup date', t.includes('آخرین فایل پشتیبان'));
  check('profile: my info with birth date, age and partner', t.includes('اطلاعات من') && t.includes('متولد ۱۴ شهریور ۱۳۷۶') && t.includes('عزیزت: رضا'), (t.match(/متولد[^\n]*/) || [''])[0]);
  check('backup has birth date and partner, no age', bk.data.profile.birth.jy === 1376 && bk.data.profile.partner === 'رضا' && bk.data.profile.age === undefined);
  check('profile: no personal letter entry for other profiles', !t.includes('نامه‌ی'));

  // iPhone-style save: share sheet with the one-time "Tasky" folder guide
  await page.evaluate(() => {
    window.__shared = [];
    navigator.canShare = () => true;
    navigator.share = async (d) => { window.__shared.push(d.files.map((f) => f.name)); };
  });
  await page.getByRole('button', { name: 'ذخیره در پوشه‌ی Tasky' }).click();
  await page.getByRole('dialog', { name: /پوشه‌ی «.?Tasky.?»/ }).waitFor({ timeout: 5000 });
  await shot('06b-folder-guide');
  const guideText = await page.getByRole('dialog', { name: /پوشه‌ی «.?Tasky.?»/ }).innerText();
  check('folder guide: explains Save to Files + Tasky folder', guideText.includes('ذخیره در فایل‌ها') && guideText.includes('Tasky'));
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'فهمیدم، ذخیره کن' }).click();
  await page.waitForTimeout(400);
  let shared = await page.evaluate(() => window.__shared);
  check('folder guide: share sheet opens with the backup file', shared.length === 1 && /^Tasky-backup-/.test(shared[0][0]), JSON.stringify(shared));
  await page.getByRole('button', { name: 'ذخیره در پوشه‌ی Tasky' }).click();
  await page.waitForTimeout(400);
  shared = await page.evaluate(() => window.__shared);
  check('folder guide: not shown again after "don\'t show again"', shared.length === 2 && (await page.getByRole('dialog', { name: /پوشه‌ی «.?Tasky.?»/ }).count()) === 0);

  // Share my progress
  await nav('امروز').click();
  await page.waitForTimeout(400);
  await page.getByRole('link', { name: /اشتراک پیشرفت من/ }).click();
  await page.locator('img.story-img').waitFor({ timeout: 10000 });
  await page.waitForTimeout(500);
  await shot('06c-share-day');
  const story = await page.evaluate(async () => {
    const img = document.querySelector('img.story-img');
    return { w: img.naturalWidth, h: img.naturalHeight, src: img.src.slice(0, 5) };
  });
  check('share: story image 1080×1920 generated', story.w === 1080 && story.h === 1920 && story.src === 'blob:', JSON.stringify(story));
  await page.getByRole('tab', { name: 'این هفته' }).click();
  await page.waitForTimeout(900);
  await shot('06d-share-week');
  await page.getByRole('button', { name: 'اشتراک‌گذاری' }).click();
  await page.waitForTimeout(400);
  shared = await page.evaluate(() => window.__shared);
  check('share: story goes to the share sheet as a PNG', shared.length === 3 && /^Tasky-story-14\d\d-\d\d-\d\d\.png$/.test(shared[2][0]), JSON.stringify(shared[2]));
  await page.evaluate(() => { delete navigator.canShare; delete navigator.share; });
  await nav('پروفایل').click();
  await page.waitForTimeout(400);

  // ---------- Period data + dashboard ----------
  await page.evaluate(async () => {
    const db = await new Promise((r) => { const q = indexedDB.open('tasky', 1); q.onsuccess = () => r(q.result); });
    const put = (k, v) => new Promise((r) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = r; });
    const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const add = (k, n) => { const [y, m, dd] = k.split('-').map(Number); return key(new Date(y, m - 1, dd + n)); };
    const starts = ['2026-06-03', '2026-07-01', '2026-07-31', '2026-08-27', '2026-09-27', '2026-10-26', '2026-11-24'];
    await put('cycles', starts.map((s) => ({ start: s, end: add(s, 4) })));
    const logs = {};
    const sy = [['گرفتگی شکم', 'خستگی'], ['سردرد'], ['نفخ', 'تغییر خلق', 'هوس شیرینی'], ['انرژی بالا']];
    starts.forEach((s) => [0, 1, 6, 7, 8, 9, 24, 26].forEach((o, j) => { const k = add(s, o); logs[k] = { date: k, mood: j % 5, flow: o < 2 ? 2 : 0, symptoms: sy[j % 4], energy: 50, savedAt: '' }; }));
    await put('logs', logs);
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'پریود', exact: true }).click();
  await page.waitForTimeout(700);
  t = await body();
  check('period dashboard: key numbers', t.includes('پریود بعدی') && t.includes('پنجره‌ی باروری') && t.includes('میانگین چرخه') && t.includes('نظم چرخه'));
  check('period dashboard: timeline, 7 days, symptoms, lengths', t.includes('مسیر این چرخه') && t.includes('۷ روز اخیر') && t.includes('علائم این چرخه') && t.includes('طول چرخه‌های اخیر'));
  await shot('07-period-dashboard');
  await page.evaluate(() => window.scrollTo(0, 750));
  await shot('08-period-dashboard-2');
  await page.evaluate(() => window.scrollTo(0, 1500));
  await shot('09-period-dashboard-3');
  await page.evaluate(() => window.scrollTo(0, 0));
  await noHScroll('period dashboard');

  // ---------- Reports: nav visible ----------
  await nav('گزارش‌ها').click();
  await page.waitForTimeout(500);
  check('reports: bottom nav visible', await page.locator('nav.nav').isVisible());
  await shot('10-reports');
  await page.getByRole('link', { name: /گزارش برای پزشک/ }).click();
  await page.waitForTimeout(500);
  check('doctor report: bottom nav visible', await page.locator('nav.nav').isVisible());

  // ---------- PDF ----------
  await page.getByRole('button', { name: /ساخت PDF/ }).click();
  await page.getByText('PDF آماده‌ست').waitFor({ timeout: 20000 });
  await shot('11-pdf-ready');
  const [pdfDl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /ذخیره \/ ارسال/ }).click()]);
  const pdfPath = path.join(OUT, pdfDl.suggestedFilename());
  await pdfDl.saveAs(pdfPath);
  const head = fs.readFileSync(pdfPath).subarray(0, 8).toString();
  check('PDF generated and downloadable', head.startsWith('%PDF-1.4') && fs.statSync(pdfPath).size > 20000, pdfDl.suggestedFilename() + ' ' + fs.statSync(pdfPath).size + ' bytes');

  // ---------- Profile: Period mode content ----------
  await nav('پروفایل').click();
  await page.waitForTimeout(500);
  t = await body();
  check('profile (period): cycle settings shown', t.includes('تنظیمات چرخه'));
  check('profile (period): no personal occasions / task alarms', !t.includes('مناسبت‌های شخصی') && !t.includes('هشدار کارها'));
  check('profile (period): shared security + backup', t.includes('امنیت') && t.includes('پشتیبان‌گیری'));
  await shot('12-profile-period');
  await noHScroll('profile');

  // ---------- Check-in keeps nav ----------
  await page.goto(BASE + '#/period/checkin');
  await page.waitForTimeout(500);
  check('check-in: bottom nav visible', await page.locator('nav.nav').isVisible());

  // ---------- Update notice with data-risk gate ----------
  if (SITE) {
    const swPath = path.join(SITE, 'sw.js');
    const vPath = path.join(SITE, 'version.json');
    const swOrig = fs.readFileSync(swPath, 'utf8');
    const vOrig = fs.readFileSync(vPath, 'utf8');
    try {
      const v = JSON.parse(vOrig);
      v.version = '2.3.0';
      v.build = 'abcdef1';
      v.releases = [{ version: '2.3.0', date: '1405-09-20', dataRisk: true, notes: ['تست تغییر ساختار اطلاعات'] }, ...v.releases];
      fs.writeFileSync(vPath, JSON.stringify(v));
      fs.writeFileSync(swPath, swOrig.replace(/tasky-[0-9.]+-[0-9a-f]+/, 'tasky-2.3.0-abcdef1'));
      await page.goto(BASE + '#/today');
      await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r?.update(); });
      await page.getByText('نسخه‌ی ۲.۳.۰ آماده‌ست').waitFor({ timeout: 20000 });
      check('update: banner announces new version', true);
      await page.getByRole('button', { name: 'جزئیات' }).click();
      await shot('13-update-sheet');
      const upd = page.getByRole('dialog', { name: 'به‌روزرسانی تسکی' }).getByRole('button', { name: 'به‌روزرسانی', exact: true });
      check('update: shows changelog', await page.getByText('تست تغییر ساختار اطلاعات').isVisible());
      check('update: blocked until backup (data risk)', await upd.isDisabled());
      const [d2] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'ساخت پشتیبان' }).click()]);
      await d2.path();
      await page.waitForTimeout(300);
      check('update: enabled after successful backup', await upd.isEnabled());
      await Promise.all([page.waitForEvent('load', { timeout: 15000 }), upd.click()]);
      await page.waitForTimeout(1500);
      const active = await page.evaluate(async () => (await caches.keys()).join(','));
      check('update: new build activated after tap', active.includes('tasky-2.3.0-abcdef1'), active);
    } finally {
      fs.writeFileSync(swPath, swOrig);
      fs.writeFileSync(vPath, vOrig);
    }
  }

  // ---------- Forgot PIN ----------
  await page.goto(BASE + '#/profile');
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'تنظیم رمز ۴ رقمی' }).click();
  for (const k of '1234') await page.getByRole('button', { name: k, exact: true }).first().click();
  await page.waitForTimeout(500);
  for (const k of '1234') await page.getByRole('button', { name: k, exact: true }).first().click();
  await page.waitForTimeout(600);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  check('PIN: app locks on launch', await page.getByText('رمز تسکی رو وارد کن').isVisible());
  await page.getByRole('button', { name: 'رمز رو فراموش کردی؟' }).click();
  await shot('14-forgot-pin');
  const reset = page.getByRole('button', { name: 'بازنشانی و شروع دوباره' });
  check('forgot PIN: reset blocked before backup', await reset.isDisabled());
  const [d3] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'ساخت فایل پشتیبان' }).click()]);
  const fpPath = path.join(OUT, 'forgot-' + d3.suggestedFilename());
  await d3.saveAs(fpPath);
  const fp = JSON.parse(fs.readFileSync(fpPath, 'utf8'));
  check('forgot PIN: backup has data but no PIN', fp.data.tasks.length === 2 && !fp.data.settings.pin && Object.keys(fp.data.logs).length > 10);
  await page.getByRole('checkbox').check();
  await Promise.all([page.waitForEvent('load'), reset.click()]);
  await page.waitForTimeout(800);
  check('forgot PIN: reset returns to welcome', await page.getByRole('button', { name: 'شروع' }).isVisible());
  await page.locator('input[type=file]').setInputFiles(fpPath);
  await page.waitForEvent('load');
  await page.waitForTimeout(1200);
  check('forgot PIN: restored without lock', (await page.getByText('رمز تسکی رو وارد کن').count()) === 0);
  await page.locator('.screen').first().waitFor();
  const restoredText = await page.locator('.screen').first().innerText();   check('forgot PIN: restore lands on home, not welcome', !page.url().includes('welcome'), page.url());
  check('forgot PIN: data restored', restoredText.includes('مینا'));
  await page.goto(BASE + '#/today');
  await page.waitForTimeout(600);
  check('forgot PIN: tasks restored', await page.getByText('کلاس زبان انگلیسی').isVisible());
  check('mode follows screen (tasky nav on Today)', await nav('امروز').isVisible() && (await page.getByRole('button', { name: 'تسکی', exact: true }).getAttribute('aria-pressed')) === 'true');
  await shot('15-restored');

  // ---------- Data files ----------
  const occ = await page.evaluate(async () => (await (await fetch('data/occasions/1407.json')).json()).year);
  check('1407 occasions file served', occ === 1407);

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  const failed = results.filter((r) => !r.ok);
  console.log('\n' + (results.length - failed.length) + '/' + results.length + ' checks passed');
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error('E2E crashed:', e.message.split('\n')[0]); process.exit(2); });
