// Shared helpers for the Google Health API (server side only).
import crypto from 'node:crypto';

export const SCOPE = 'https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly';

export const sameSecret = (a, b) => {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
};

export const baseUrl = req => process.env.PUBLIC_URL || `https://${req.headers['x-forwarded-host'] || req.headers.host}`;

const sign = ts => crypto.createHmac('sha256', process.env.APP_PASSCODE).update('gh:' + ts).digest('hex').slice(0, 32);
export const makeState = () => { const ts = Date.now().toString(); return ts + '.' + sign(ts); };
export const checkState = state => {
  const [ts, sig] = String(state || '').split('.');
  return !!ts && sameSecret(sig, sign(ts)) && Date.now() - Number(ts) < 10 * 60 * 1000;
};

export function missingConfig() {
  return ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'APP_PASSCODE'].filter(k => !process.env[k]);
}
