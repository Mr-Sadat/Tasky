/* Checks real user scrolling (mouse wheel + touch swipe) on Today and the Period dashboard.
 * Usage: BASE=http://localhost:8766/Tasky/ node e2e/scroll-check.cjs   (exit 1 on failure) */
const { chromium, devices } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8766/Tasky/';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'fa-IR', timezoneId: 'Asia/Tehran' });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });
  // Seed a profile with many tasks so pages are taller than the screen.
  await page.evaluate(async () => {
    const db = await new Promise((r) => { const q = indexedDB.open('tasky', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => r(q.result); });
    const put = (k, v) => new Promise((r) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = r; });
    const d = new Date(); const today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    await put('profile', { name: 'سارا', age: 28, gender: 'female', createdAt: new Date().toISOString(), onboarded: true });
    await put('tasks', Array.from({ length: 14 }, (_, i) => ({ id: 't' + i, title: 'کار ' + i, date: today, time: String(7 + i).padStart(2, '0') + ':00', duration: 30, category: 'work', done: false, alarmLead: -1, createdAt: '' })));
    await put('cycles', [{ start: '2026-10-26', end: '2026-10-30' }, { start: '2026-11-24', end: '2026-11-28' }]);
  });
  let fails = 0;
  const cdp = await ctx.newCDPSession(page);
  // Real touch events (Input.synthesizeScrollGesture does not scroll in headless Chromium).
  const swipe = async (x0, y0, x1, y1) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
    for (let i = 1; i <= 12; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * i) / 12, y: y0 + ((y1 - y0) * i) / 12 }] });
      await page.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(600);
  };
  for (const route of ['#/today', '#/period', '#/profile']) {
    await page.goto(BASE + route, { waitUntil: 'networkidle' });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(700);
    const dims = await page.evaluate(() => ({ url: location.hash, sh: document.documentElement.scrollHeight, ih: innerHeight }));
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.mouse.move(195, 500);
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(400);
    const wheelY = await page.evaluate(() => window.scrollY);
    await page.evaluate(() => window.scrollTo(0, 0));
    await swipe(30, 560, 30, 160);
    const touchY = await page.evaluate(() => window.scrollY);
    await swipe(330, 300, 60, 300);
    const x = await page.evaluate(() => window.scrollX);
    const ok = wheelY > 100 && touchY > 100 && x === 0;
    if (!ok) fails++;
    console.log((ok ? 'PASS ' : 'FAIL ') + route + ' wheel=' + wheelY + ' touch=' + touchY + ' horizontal=' + x + ' page=' + JSON.stringify(dims));
  }
  await browser.close();
  process.exit(fails ? 1 : 0);
})();
