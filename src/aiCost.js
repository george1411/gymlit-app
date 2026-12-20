// Tracks roughly how much AI credit is left, so the app can warn before it runs out.
// The user types their Anthropic Console balance in Settings; every AI call subtracts
// its cost, worked out from the token counts the server sends back.
import { useData } from './store';
import { todayKey, addDays } from './dates';

// Claude Haiku 5.5, USD per million tokens (prompts up to 100K tokens)
const PRICE = { input: 0.10, cacheWrite: 0.125, cacheRead: 0.01, output: 0.50 };

export const costOf = u => !u ? 0 :
  ((u.input || 0) * PRICE.input + (u.cacheWrite || 0) * PRICE.cacheWrite + (u.cacheRead || 0) * PRICE.cacheRead + (u.output || 0) * PRICE.output) / 1e6;

/** Call after every AI request with the server's `usage`. */
export function recordAiUsage(usage) {
  const usd = costOf(usage);
  if (!usd) return;
  const d = todayKey(), from = addDays(d, -13);
  useData.setState(s => {
    const log = Object.fromEntries(Object.entries(s.aiSpendLog || {}).filter(([k]) => k >= from));
    log[d] = (log[d] || 0) + usd;
    return { aiSpent: (s.aiSpent || 0) + usd, aiSpendLog: log };
  });
}

/** { left, perDay, daysLeft, low } — null when no balance was entered. */
export function aiCredit(s) {
  if (s.aiBalance == null) return null;
  const left = Math.max(0, s.aiBalance - (s.aiSpent || 0));
  const log = s.aiSpendLog || {};
  const days = Object.keys(log);
  // average over the days since the first recorded use (up to 14), so one busy day doesn't skew it
  const first = days.sort()[0];
  const span = first ? Math.min(14, Math.max(3, Math.round((new Date(todayKey()) - new Date(first)) / 864e5) + 1)) : 0;
  const perDay = span ? days.reduce((a, k) => a + log[k], 0) / span : 0;
  const daysLeft = perDay > 0 ? left / perDay : Infinity;
  return { left, perDay, daysLeft, low: daysLeft < 3 || (perDay === 0 && left < 0.01) };
}

export const fmtUsd = n => '$' + (n < 0.1 ? n.toFixed(3) : n.toFixed(2));
