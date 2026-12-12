// Who is calling? Two passcodes are accepted:
//   APP_PASSCODE  – the owner. AI calls use ANTHROPIC_API_KEY.
//   BETA_PASSCODE – one beta tester (optional). AI calls use BETA_ANTHROPIC_API_KEY,
//                   a key from a separate Anthropic workspace with its own monthly spend limit.
import crypto from 'node:crypto';

const same = (a, b) => {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
};

/** 'owner' | 'beta' | null */
export function whoIs(passcode) {
  if (same(passcode, process.env.APP_PASSCODE)) return 'owner';
  if (process.env.BETA_PASSCODE && same(passcode, process.env.BETA_PASSCODE)) return 'beta';
  return null;
}

/** The Anthropic key for this user — never falls back to the owner's key for the tester. */
export const anthropicKey = who => who === 'owner' ? process.env.ANTHROPIC_API_KEY : who === 'beta' ? process.env.BETA_ANTHROPIC_API_KEY : null;

/** Checks the x-app-key header; sends the error itself and returns null when the call isn't allowed. */
export function aiCaller(req, res) {
  if (!process.env.APP_PASSCODE) { res.status(500).json({ error: 'Server is missing APP_PASSCODE.' }); return null; }
  const who = whoIs(req.headers['x-app-key']);
  if (!who) { res.status(401).json({ error: 'Wrong passcode' }); return null; }
  const key = anthropicKey(who);
  if (!key) { res.status(500).json({ error: who === 'beta' ? 'AI is not set up for the beta yet (BETA_ANTHROPIC_API_KEY missing).' : 'Server is missing ANTHROPIC_API_KEY.' }); return null; }
  return { who, key };
}
