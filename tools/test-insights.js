// Browser test for md442/insights.js (page views, downloads, screen time). Needs Playwright: node tools/test-insights.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), O = 'http://md.example';
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
(async () => {
  const b = await chromium.launch();
  const mk = async (opts = {}) => {
    const ctx = await b.newContext(opts);
    await ctx.route('**/*', r => {
      const u = new URL(r.request().url());
      if (u.origin !== O) return r.fulfill({ status: 204, body: '' });
      if (u.pathname.startsWith('/_vercel/')) return r.fulfill({ status: 404, body: 'nf' });
      if (/\.(zip|apk)$/.test(u.pathname) || u.pathname === '/api/md442.apk') return r.fulfill({ status: 200, contentType: 'application/octet-stream', headers: { 'content-disposition': 'attachment' }, body: 'x' });
      let p = u.pathname.replace(/^\/md(187|888)\//, '/md442/'); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, p);
      if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: 'nf' });
      r.fulfill({ status: 200, contentType: types[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    });
    return ctx;
  };
  const q = p => p.evaluate(() => (window.vaq || []).map(a => [a[0], a[0] === 'beforeSend' ? 'fn' : a[1]]));
  const ev = async (p, name) => (await q(p)).filter(a => a[0] === 'event' && a[1].name === name).map(a => a[1].data);
  const bs = (p, e) => p.evaluate(e => { const f = window.vaq.find(a => a[0] === 'beforeSend')[1]; return f(e); }, e);

  // 1. site entry: session site, download kinds, beforeSend
  let ctx = await mk(), p = await ctx.newPage();
  await p.goto(O + '/md442/download/?utm_source=ig&secret=1#x');
  ok(JSON.stringify(await ev(p, 'Session')) === '[{"area":"site"}]', 'entry page counts one site session');
  const r1 = await bs(p, { type: 'pageview', url: O + '/md442/download/?utm_source=ig&secret=1#x' });
  ok(r1 && r1.url === O + '/md442/download/?utm_source=ig', 'pageview url keeps only utm: ' + (r1 && r1.url));
  ok((await bs(p, { type: 'pageview', url: O + '/md442/download/' })) === null, 'second pageview dropped');
  const r2 = await bs(p, { type: 'event', url: O + '/md442/download/?secret=1', payload: { name: 'Download', data: { kind: 'mac' } } });
  ok(r2 && r2.url === O + '/md442/download/' && r2.payload.data.kind === 'mac', 'event passes with clean url');
  await p.evaluate(() => document.addEventListener('click', e => { if (e.target.closest('a')) e.preventDefault(); }));
  for (const sel of ['a[href$="md442-mac.dmg"]', 'a[href$="md442-windows.exe"]', 'a[href="/api/md442.apk"]', 'a[href$="md442-plugin-mac.pkg"]', 'a[href$="md442-plugin-windows.zip"]', 'a[href$="md442-restore.zip"]', 'a[href$="md442-controls.pdf"]', 'a[href="/md442/install.html"]'])
    await p.locator(sel).first().evaluate(a => a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
  await p.evaluate(() => { const a = document.querySelector('a[href$="md442-mac.dmg"]'); a.dispatchEvent(new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 2 })); a.dispatchEvent(new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 })); });
  const kinds = (await ev(p, 'Download')).map(d => d.kind).join(',');
  ok(kinds === 'mac,windows,android,plugin-mac,plugin-windows,restore,other,mac', 'download kinds: ' + kinds);
  await p.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  ok((await ev(p, 'Download')).pop().kind === 'app', 'app install counted');
  // time: 6s visible then hidden
  await p.waitForTimeout(6200);
  await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  let t = await ev(p, 'Time');
  ok(t.length === 1 && t[0].area === 'site' && (t[0].sec === 5 || t[0].sec === 10), 'time on hide: ' + JSON.stringify(t));
  await p.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  ok((await ev(p, 'Time')).length === 1, 'pagehide after hide does not double count');
  // 2. same-site navigation: no new session; site -> app: app session
  await p.evaluate(() => { delete document.visibilityState; });
  await p.goto(O + '/free-pack/', { referer: O + '/md442/download/' });
  ok((await ev(p, 'Session')).length === 0, 'second site page: no new session');
  await p.evaluate(() => document.getElementById('dl').addEventListener('click', e => e.preventDefault()));
  await p.click('#dl');
  ok(JSON.stringify(await ev(p, 'Download')) === '[{"kind":"free-pack"}]', 'free pack download counted');
  await p.goto(O + '/md442/app/', { referer: O + '/md442/' });
  ok(JSON.stringify(await ev(p, 'Session')) === '[{"area":"app"}]', 'site to app: one app session');
  await p.reload();
  ok((await ev(p, 'Session')).length === 0, 'reload: no new session');
  await ctx.close();
  // 3. installed app (?app=1): no pageview, app session, time marked app
  ctx = await mk(); p = await ctx.newPage();
  await p.goto(O + '/md442/?app=1');
  ok(JSON.stringify(await ev(p, 'Session')) === '[{"area":"app"}]', 'installed app: app session');
  ok((await bs(p, { type: 'pageview', url: O + '/md442/?app=1' })) === null, 'installed app: no pageview');
  await ctx.close();
  // 3b. phone app launch: /md442/?app=1 hands over to /md442/app/ and the opening is counted there, once
  ctx = await mk({ viewport: { width: 390, height: 800 } }); p = await ctx.newPage();
  await p.goto(O + '/md442/?app=1'); await p.waitForURL('**/md442/app/'); await p.waitForLoadState('load');
  ok(JSON.stringify(await ev(p, 'Session')) === '[{"area":"app"}]', 'phone app launch through the hand-over: one app session');
  // back after more than half an hour away: a new session; a short absence: none
  await p.waitForTimeout(2300);
  await p.evaluate(() => { window.__v = 'hidden'; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => window.__v }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.evaluate(() => { window.__v = 'visible'; document.dispatchEvent(new Event('visibilitychange')); });
  ok((await ev(p, 'Session')).length === 1, 'back after a moment: same session');
  await p.evaluate(() => { window.__v = 'hidden'; document.dispatchEvent(new Event('visibilitychange')); const now = Date.now; Date.now = () => now() + 31 * 60 * 1000; window.__v = 'visible'; document.dispatchEvent(new Event('visibilitychange')); });
  ok((await ev(p, 'Session')).length === 2, 'back after 31 minutes away: a new session');
  await ctx.close();
  // 3c. opened in a background tab: no session until it is looked at
  ctx = await mk(); await ctx.addInitScript(() => { window.__v = 'hidden'; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => window.__v }); });
  p = await ctx.newPage(); await p.goto(O + '/md442/download/');
  ok((await ev(p, 'Session')).length === 0, 'background tab: not a session yet');
  await p.evaluate(() => { window.__v = 'visible'; document.dispatchEvent(new Event('visibilitychange')); });
  ok((await ev(p, 'Session')).length === 1, 'background tab looked at: a session');
  // sleep: 10 minutes pass with timers stopped, then the page is hidden: not counted as screen time
  await p.evaluate(() => { const now = Date.now; Date.now = () => now() + 10 * 60 * 1000; window.__v = 'hidden'; document.dispatchEvent(new Event('visibilitychange')); });
  ok((await ev(p, 'Time')).every(t => t.sec < 60), 'sleep is not screen time: ' + JSON.stringify(await ev(p, 'Time')));
  await ctx.close();
  // 3d. arriving through the old firmware address is still a visit
  ctx = await mk(); p = await ctx.newPage(); await p.goto(O + '/md442/download/', { referer: O + '/md442/firmware/' });
  ok((await ev(p, 'Session')).length === 1, 'through the firmware forward: a session');
  await ctx.close();
  // 4. DNT / GPC / Android: nothing
  for (const [label, init] of [['GPC', () => Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true })], ['DNT', () => Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' })]]) {
    ctx = await mk(); await ctx.addInitScript(init); p = await ctx.newPage(); await p.goto(O + '/md442/download/');
    ok((await p.evaluate(() => typeof window.va + (window.vaq ? window.vaq.length : 0))) === 'undefined0', label + ': nothing set up');
    await ctx.close();
  }
  ctx = await mk({ userAgent: 'Mozilla/5.0 MD442-Android/2.5' }); p = await ctx.newPage(); await p.goto(O + '/md442/app/');
  ok((await p.evaluate(() => typeof window.va)) === 'undefined', 'Android app: nothing set up');
  await ctx.close();
  // 5. buckets
  const src = fs.readFileSync(ROOT + '/md442/insights.js', 'utf8'); const m = src.match(/var bucket = function \(s\) \{[\s\S]*?\n    \};/)[0];
  const bucket = new Function(m + ' return bucket;')();
  const vals = new Set(); for (let s = 2; s < 30000; s++) vals.add(bucket(s));
  ok(vals.size <= 100 && bucket(2) === 5 && bucket(47) === 45 && bucket(95) === 90 && bucket(1000) === 900 && bucket(99999) === 14400, 'buckets: ' + vals.size + ' values');
  await b.close(); console.log(fail ? fail + ' FAILED' : 'ALL PASSED'); process.exit(fail ? 1 : 0);
})();
