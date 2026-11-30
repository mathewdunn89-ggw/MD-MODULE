// Page-view counting for the public pages (Vercel Web Analytics): no cookie, nothing stored in the browser.
// One view per page load. The address is sent without its hash and without any query string except the utm_ tags.
// The address of the page you came from is passed on without any query string or hash.
// Skipped with Do Not Track or Global Privacy Control on, inside a frame, offline, on a local copy, and inside the
// installed app (phone, desktop or Android), which is the console in use and not a visit to the website.
(function () {
  try {
    if (window.__mdInsights) return; window.__mdInsights = 1;
    var n = navigator, mm = function (q) { try { return matchMedia(q).matches; } catch (_) { return false; } };
    if (n.doNotTrack === '1' || window.doNotTrack === '1' || n.msDoNotTrack === '1' || n.globalPrivacyControl === true) return;
    if (window.top !== window.self) return;
    if (!/^https?:$/.test(location.protocol) || /^(localhost|127\.|\[::1\]|0\.0\.0\.0)|\.local$/.test(location.hostname)) return;
    if (n.onLine === false) return;
    if (/MD442-Android/.test(n.userAgent) || /[?&]app=1(&|$)/.test(location.search) || n.standalone === true) return;
    if (mm('(display-mode: standalone)') || mm('(display-mode: fullscreen)') || mm('(display-mode: window-controls-overlay)')) return;
    var UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'], sent = false;
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    window.va('beforeSend', function (ev) {
      try {
        if (!ev || ev.type !== 'pageview' || sent) return null;   // the console changes its own address as you switch machine: that is not a new visit
        var u = new URL(ev.url, location.href), q = new URLSearchParams(), i, v;
        for (i = 0; i < UTM.length; i++) { v = u.searchParams.get(UTM[i]); if (v) q.set(UTM[i], v.slice(0, 120)); }
        var qs = q.toString();
        sent = true; ev.url = u.origin + u.pathname + (qs ? '?' + qs : '');
        return ev;
      } catch (_) { return null; }
    });
    try {   // the counting script also reports the page you came from: give it that address without its query string or hash
      var rf = document.referrer, ru;
      if (rf && /[?#]/.test(rf)) { ru = new URL(rf); rf = ru.origin + ru.pathname; Object.defineProperty(document, 'referrer', { configurable: true, get: function () { return rf; } }); }
    } catch (_) {}
    var s = document.createElement('script');
    s.defer = true; s.src = '/_vercel/insights/script.js';
    s.onerror = function () {};   // not switched on, or blocked by the browser: the page carries on without it
    (document.head || document.documentElement).appendChild(s);
  } catch (_) {}
})();
