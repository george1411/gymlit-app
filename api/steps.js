// Returns daily step totals from the Google Health API: { steps: { 'YYYY-MM-DD': 1234 } }
// Body: { refresh_token, start: 'YYYY-MM-DD', end: 'YYYY-MM-DD' (inclusive) }. Header: x-app-key.
import { sameSecret, missingConfig } from '../lib/google.js';

const civil = (y, m, d) => ({ date: { year: y, month: m, day: d }, time: { hours: 0, minutes: 0, seconds: 0, nanos: 0 } });
const parse = k => k.split('-').map(Number);
const nextDay = k => { const [y, m, d] = parse(k); const t = new Date(Date.UTC(y, m - 1, d + 1)); return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]; };
const key = d => `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const missing = missingConfig();
  if (missing.length) return res.status(500).json({ error: 'Server is missing ' + missing.join(', ') });
  if (!sameSecret(req.headers['x-app-key'], process.env.APP_PASSCODE)) return res.status(401).json({ error: 'Wrong passcode' });
  const { refresh_token, start, end } = req.body || {};
  if (!refresh_token || !/^\d{4}-\d{2}-\d{2}$/.test(start || '') || !/^\d{4}-\d{2}-\d{2}$/.test(end || '')) return res.status(400).json({ error: 'Bad request' });

  try {
    const tr = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ refresh_token, client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, grant_type: 'refresh_token' })
    });
    const tok = await tr.json();
    if (!tr.ok || !tok.access_token) return res.status(401).json({ error: 'reconnect', detail: tok.error || 'token refresh failed' });

    const [sy, sm, sd] = parse(start);
    const [ey, em, ed] = nextDay(end);
    const r = await fetch('https://health.googleapis.com/v4/users/me/dataTypes/steps/dataPoints:dailyRollUp', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + tok.access_token, accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({ range: { start: civil(sy, sm, sd), end: civil(ey, em, ed) }, windowSizeDays: 1, pageSize: 90 })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) { console.error('dailyRollUp', r.status, data); return res.status(502).json({ error: data?.error?.message || 'Google Health API error ' + r.status }); }
    const steps = {};
    for (const p of data.rollupDataPoints || []) {
      if (p.steps && p.civilStartTime?.date) steps[key(p.civilStartTime.date)] = Number(p.steps.countSum) || 0;
    }
    return res.status(200).json({ steps });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'Could not reach Google' });
  }
}
