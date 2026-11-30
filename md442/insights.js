// Counting for the public pages and the app (Vercel Web Analytics): no cookie, nothing stored in the browser.
//
// Page views: one per page load. The address is sent without its hash and without any query string except the utm_ tags.
// The address of the page you came from is passed on without any query string or hash. Not counted inside the installed
// app (phone or desktop), which is the console in use and not a visit to the website.
//
// Downloads: a click on a download link, or the app being installed from the browser, sends "Download" with what it was
// (free-pack, mac, windows, android, app, plugin-mac, plugin-windows, restore, other). It counts the click, not whether
// the file finished downloading.
//
// Screen time: "Session" once per visit to the website and once per opening of the app, and "Time" with how long the
// page was actually on screen, in rounded seconds, each time it leaves the screen. Time on site is every "Time" marked
// site divided by the sessions marked site; the same for app. No visitor id of our own is made or kept: a visit is
// recognised by arriving from somewhere other than this website, not by anything saved in the browser.
//
// Nothing at all is sent with Do Not Track or Global Privacy Control on, inside a frame, offline, on a local copy, or
// from the Android app (which runs from its own copy on the phone, not from this website).
(function () {
  try {
    if (window.__mdInsights) return; window.__mdInsights = 1;
    var n = navigator, d = document, mm = function (q) { try { return matchMedia(q).matches; } catch (_) { return false; } };
    if (n.doNotTrack === '1' || window.doNotTrack === '1' || n.msDoNotTrack === '1' || n.globalPrivacyControl === true) return;
    if (window.top !== window.self) return;
    if (!/^https?:$/.test(location.protocol) || /^(localhost|127\.|\[::1\]|0\.0\.0\.0)|\.local$/.test(location.hostname)) return;
    if (n.onLine === false) return;
    if (/MD442-Android/.test(n.userAgent)) return;
    // The installed app: its own window on a desktop, or opened from a phone's home screen.
    var installed = /[?&]app=1(&|$)/.test(location.search) || n.standalone === true ||
      mm('(display-mode: standalone)') || mm('(display-mode: fullscreen)') || mm('(display-mode: window-controls-overlay)');
    var APP = /^\/md(442|187|888)\/app\//;
    var areaOf = function (path, inApp) { return inApp || APP.test(path) ? 'app' : 'site'; };
    var area = areaOf(location.pathname, installed);

    var UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'], sent = false;
    var clean = function (url) {
      var u = new URL(url, location.href), q = new URLSearchParams(), i, v;
      for (i = 0; i < UTM.length; i++) { v = u.searchParams.get(UTM[i]); if (v) q.set(UTM[i], v.slice(0, 120)); }
      var qs = q.toString();
      return u.origin + u.pathname + (qs ? '?' + qs : '');
    };
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    window.va('beforeSend', function (ev) {
      try {
        if (!ev) return null;
        if (ev.type === 'event') { ev.url = clean(ev.url); return ev; }
        // One view per page load (the console changes its own address as you switch machine: that is not a new visit),
        // and none from the installed app.
        if (ev.type !== 'pageview' || sent || installed) return null;
        sent = true; ev.url = clean(ev.url);
        return ev;
      } catch (_) { return null; }
    });
    var cameFrom = d.referrer;
    try {   // the counting script also reports the page you came from: give it that address without its query string or hash
      var rf = d.referrer, ru;
      if (rf && /[?#]/.test(rf)) { ru = new URL(rf); rf = ru.origin + ru.pathname; Object.defineProperty(d, 'referrer', { configurable: true, get: function () { return rf; } }); }
    } catch (_) {}
    var track = function (name, data) { try { window.va('event', { name: name, data: data }); } catch (_) {} };

    // DOWNLOADS
    var kindOf = function (href) {
      var u; try { u = new URL(href, location.href); } catch (_) { return null; }
      var p = u.pathname.toLowerCase(), ours = u.origin === location.origin, gh = u.hostname === 'github.com' && /\/releases\//.test(p);
      if (ours && /^\/free-pack\/.+\.zip$/.test(p)) return 'free-pack';
      if (ours && p === '/api/md442.apk') return 'android';
      if (ours && /^\/md\d+\/restore\/.+\.zip$/.test(p)) return 'restore';
      if (gh && /\/md442-mac\.dmg$/.test(p)) return 'mac';
      if (gh && /\/md442-windows\.exe$/.test(p)) return 'windows';
      if (gh && /\/md442-plugin-mac\.(pkg|zip)$/.test(p)) return 'plugin-mac';
      if (gh && /\/md442-plugin-windows\.(exe|zip)$/.test(p)) return 'plugin-windows';
      if (gh || (ours && /\.(zip|dmg|exe|pkg|msi|apk|pdf|patch|gz|wav)$/.test(p) && !/^\/md\d+\/samples\//.test(p))) return 'other';
      return null;
    };
    var onClick = function (e) {
      try {
        if (e.type === 'auxclick' && e.button !== 1) return;   // a middle click opens the link too; a right click only opens a menu
        var a = e.target && e.target.closest ? e.target.closest('a[href]') : null, k = a && kindOf(a.href);
        if (k) track('Download', { kind: k });
      } catch (_) {}
    };
    d.addEventListener('click', onClick, true);
    d.addEventListener('auxclick', onClick, true);
    window.addEventListener('appinstalled', function () { track('Download', { kind: 'app' }); });

    // SCREEN TIME
    // A session starts on arriving from somewhere else: another website, a typed address or a home-screen icon (no page
    // before it), or the other half of this one (website to app, app to website). Moving between pages of the same half,
    // reloading, and coming back with the Back button carry on the session already counted.
    var nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {}, navType = nav.type || 'navigate';
    var fromArea = null, launch = false;
    try {
      if (cameFrom) {
        var cf = new URL(cameFrom);
        // The installed app opens on /md442/?app=1, which on a phone hands straight over to the phone console: that
        // hand-over is the app being opened, not a page before it. Nor is the old firmware address, which only forwards.
        launch = cf.origin === location.origin && /[?&]app=1(&|$)/.test(cf.search);
        if (cf.origin === location.origin && !launch && !/^\/md\d+\/firmware\//.test(cf.pathname)) fromArea = areaOf(cf.pathname, false);
      }
    } catch (_) {}
    // The page that is about to hand over to the phone console (the same test as the top of md442/index.html) leaves the count to it.
    var handingOver = installed && !APP.test(location.pathname) && mm('(max-width: 760px), (pointer: coarse) and (max-width: 1024px)');
    var starts = navType === 'navigate' && !handingOver && (installed ? !fromArea : fromArea !== area);
    // Rounded so the report stays a short list of values: to 5 s under a minute, 30 s under ten minutes, 5 min under an
    // hour, 15 min beyond, and never more than 4 hours for one stretch on screen.
    var bucket = function (s) {
      var step = s < 60 ? 5 : s < 600 ? 30 : s < 3600 ? 300 : 900;
      return Math.min(14400, Math.max(5, Math.round(s / step) * step));
    };
    // since: when the current stretch on screen began (0 while off screen). seen: the last moment the page was known to
    // be running. hiddenAt: when it last left the screen.
    var since = 0, seen = 0, hiddenAt = 0, AWAY = 30 * 60 * 1000;
    // Timers stop while a computer sleeps: a gap of over 90 s between ticks is sleep, not screen time, so it is taken out.
    var tick = function () { var t = Date.now(); if (since && t - seen > 90000) since += t - seen; seen = t; };
    var show = function () {
      if (d.visibilityState !== 'visible' || since) return;
      // Counted when the page is first actually on screen (a tab opened in the background and never looked at is not a
      // visit), and again when it comes back after more than half an hour away: the app left open for days is opened afresh.
      if (starts || (hiddenAt && Date.now() - hiddenAt > AWAY)) { starts = false; track('Session', { area: area }); }
      since = seen = Date.now();
    };
    var flush = function () {
      if (!since) return;
      tick();
      var s = (seen - since) / 1000; since = 0; hiddenAt = Date.now();
      if (s >= 2) track('Time', { area: area, sec: bucket(s) });
    };
    setInterval(tick, 30000);
    d.addEventListener('visibilitychange', function () { if (d.visibilityState === 'visible') show(); else flush(); });
    window.addEventListener('pagehide', flush);
    window.addEventListener('pageshow', function (e) { if (e.persisted) show(); });
    show();

    var s = d.createElement('script');
    s.defer = true; s.src = '/_vercel/insights/script.js';
    s.onerror = function () {};   // not switched on, or blocked by the browser: the page carries on without it
    (d.head || d.documentElement).appendChild(s);
  } catch (_) {}
})();
