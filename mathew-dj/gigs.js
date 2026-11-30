/* Upcoming gigs: show each row in index.html marked data-gig-end until that moment passes, then hide it.
   data-gig-end is a full date and time with its offset (Koh Phangan is +07:00), so the check is the same in every visitor's time zone.
   The visibility rules live in a <style> tag in <head>, so they hold even if the page framework redraws the rows.
   The check runs on load and every minute, so a page left open drops a gig as soon as it has ended. */
(() => {
  'use strict';
  const style = document.createElement('style');
  style.id = 'gig-visibility';
  document.head.appendChild(style);
  const css = s => s.replace(/["\\]/g, '\\$&');
  function update() {
    const now = Date.now();
    const rows = [...document.querySelectorAll('[data-gig-end]')];
    const live = rows.map(r => r.getAttribute('data-gig-end')).filter(end => {
      const t = Date.parse(end);
      return Number.isFinite(t) && t > now;
    });
    const rule = [...new Set(live)].map(end => `[data-gig-end="${css(end)}"]{display:flex!important}`).join('\n');
    if (style.textContent !== rule) style.textContent = rule;
  }
  update();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', update);
  window.addEventListener('load', update);
  setInterval(update, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
})();
