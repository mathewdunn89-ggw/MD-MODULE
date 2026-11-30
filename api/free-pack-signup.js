// Optional email signup on /free-pack/. Validates the address and the consent tick, then forwards the signup
// as JSON to SIGNUP_WEBHOOK_URL (a Google Apps Script, Zapier, Make or mailing-list webhook, set in Vercel's env).
// SIGNUP_WEBHOOK_SECRET is sent with each signup so only this site can write (tools/free-pack-signup.gs checks it).
// Without the URL env var it answers 503, so the page says it didn't go through rather than dropping the address.
const RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
module.exports = async (req, res) => {
  const send = (code, body) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)); };
  if (req.method !== 'POST') return send(405, { error: 'POST only.' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (_) { b = null; } }
  if (!b || typeof b !== 'object') return send(400, { error: 'Send your email address.' });
  const email = String(b.email || '').trim().toLowerCase().slice(0, 254);
  if (!RE.test(email)) return send(400, { error: 'That email address doesn\'t look right.' });
  if (b.consent !== true) return send(400, { error: 'Tick the box to agree to the emails first.' });
  const hook = process.env.SIGNUP_WEBHOOK_URL;
  if (!hook) return send(503, { error: 'Sign-up isn\'t open yet. The download still works.' });
  const tag = k => String(b[k] || '').slice(0, 100);
  const row = { secret: process.env.SIGNUP_WEBHOOK_SECRET || '', email, consent: true, consent_text: 'occasional emails about new sample packs and machines; unsubscribe any time; not shared or sold',
    pack: tag('pack') || 'vol1', utm_source: tag('utm_source'), utm_medium: tag('utm_medium'), utm_campaign: tag('utm_campaign'), utm_content: tag('utm_content'),
    at: new Date().toISOString() };
  try {
    const r = await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(row) });
    if (!r.ok) throw new Error('webhook ' + r.status);
    const j = await r.json().catch(() => ({}));
    if (j.ok === false) throw new Error('webhook refused');
    return send(200, { ok: true });
  } catch (e) { return send(502, { error: 'That didn\'t go through. Try again in a minute.' }); }
};
