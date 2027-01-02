import { addDays, diffDays, weekdayMon0 } from './dates';

export const activePlan = s => s.plans.find(p => p.id === s.activePlanId) || null;

// ---------- month plans: one day per calendar date (Day 1 = the 1st) ----------
export const ymOf = key => key.slice(0, 7);
export const daysInMonth = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
export const emptyMonth = ym => Array.from({ length: daysInMonth(ym) }, (_, i) => ({ label: 'Day ' + (i + 1), rest: false, ex: [] }));
export const addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
/** Plans where each day is a fixed date: a skip only changes today, nothing shifts. */
export const isCalendarPlan = p => p?.type === 'weekly' || p?.type === 'month';
/** A plan's days; for a month plan, the days of month `ym` (null if that month isn't planned). */
export const planDays = (plan, ym) => (plan.type === 'month' ? plan.months?.[ym] || null : plan.days);

/**
 * Every logged workout by date, for history and stats: the plan workout of each day (s.logs) plus finished
 * free workouts you left for a plan workout (s.extraLogs: date → [{ label, sets }]). Same-day sets are joined.
 */
const histMemo = new WeakMap();
export function histLogs(s) {
  const ex = s.extraLogs || {};
  if (!Object.keys(ex).length) return s.logs;
  const m = histMemo.get(s.logs); if (m && m.ex === ex) return m.out;
  const out = { ...s.logs };
  for (const [d, list] of Object.entries(ex)) for (const w of list) {
    const base = out[d] || { label: w.label, name: w.name, sets: {} };
    const sets = { ...base.sets };
    for (const [n, a] of Object.entries(w.sets)) sets[n] = (sets[n] || []).concat(a);
    out[d] = { ...base, sets };
  }
  histMemo.set(s.logs, { ex, out });
  return out;
}
/** Trained at all on day k (plan workout or a finished free workout) — for the streak and calendar. */
export const trainedOn = (s, k) => workedOn(s, k) || !!(s.extraLogs?.[k]?.length);

export const workedOn = (s, k) => {
  const l = s.logs[k];
  if (!l) return false;
  return Object.values(l.sets).some(a => a.some(x => x.done));
};

/** A cycle plan's fixed rest weekday (plan.restDays: 0 = Mon … 6 = Sun). The cycle waits on it. */
export const cycleRest = (plan, d) => plan?.type === 'split' && !!plan.restDays?.length && plan.restDays.includes(weekdayMon0(d));

/** Days that pause the plan: marked as rest, or used for a free workout (an extra day). */
export const pausedOn = (s, d) => !!(s.restMarks[d] || s.freeDays?.[d]);

/** Split cycle position on `key` (key >= anchor). Training days advance only once worked; rest-marked and free days pause the cycle. */
export function splitIdxUntil(s, plan, key) {
  const n = plan.days.length;
  if (!n) return 0;
  const anchor = s.splitAnchor || { index: 0, date: key };
  let idx = anchor.index, d = anchor.date, guard = 0;
  while (d < key && guard++ < 3000) {
    if (!pausedOn(s, d) && !(cycleRest(plan, d) && !workedOn(s, d))) {
      const day = plan.days[idx % n];
      if (day.rest || workedOn(s, d)) idx++;
    }
    d = addDays(d, 1);
  }
  return idx % n;
}

/** The plan's own position for a date, before any swap. Returns an index, or -1 when a program has finished. */
function naturalIndex(s, plan, key, today) {
  const start = s.activeStart || today;
  if (plan.type === 'weekly') return weekdayMon0(key);
  if (plan.type === 'month') return parseInt(key.slice(8, 10), 10) - 1;
  if (plan.type === 'fixed') {
    // rest-marked days pause the program
    const paused = new Set([...Object.keys(s.restMarks), ...Object.keys(s.freeDays || {})].filter(k => k >= start && k < key)).size;
    const index = diffDays(start, key) - paused;
    return index >= plan.days.length ? -1 : index;
  }
  if (key <= today) return splitIdxUntil(s, plan, key);
  // projection: assume each upcoming day is done as planned
  let index = splitIdxUntil(s, plan, today), d = today;
  const n = plan.days.length;
  while (d < key) { if (!pausedOn(s, d) && !cycleRest(plan, d)) index = (index + 1) % n; d = addDays(d, 1); }
  return index;
}

/** What the active plan says for a date. kind: none | finished | rest | train */
export function dayInfo(s, key, today) {
  const plan = activePlan(s);
  if (!plan) {
    // no plan: a workout started today is a free workout
    const free = s.freeDays?.[key];
    return free ? { kind: 'train', free: true, plan: null, index: -1, day: { label: free.name || 'Freestyle', rest: false, ex: free.ex } } : { kind: 'none' };
  }
  const days = planDays(plan, ymOf(key));
  if (plan.type !== 'month' && !days.length) return { kind: 'none' };
  const start = s.activeStart || today;
  if (key < start && plan.type !== 'month') return { kind: 'none', plan };
  // a free workout: an extra day built from scratch; the plan waits until tomorrow
  const free = s.freeDays?.[key];
  if (free) return { kind: 'train', free: true, plan, index: -1, day: { label: free.name || 'Freestyle', rest: false, ex: free.ex }, dayNo: diffDays(start, key) + 1 };
  if (!days) return { kind: 'none', plan, noMonth: ymOf(key) };
  const nat = naturalIndex(s, plan, key, today);
  if (nat < 0) return { kind: 'finished', plan };
  // weekly plans: a skip only changes today
  const sw = s.swap && s.swap.plan === plan.id && s.swap.date === key ? s.swap : null;
  const index = sw && sw.index != null ? sw.index : nat;
  const day = days[index];
  const restMarked = !!s.restMarks[key];
  // a cycle's rest weekday: nothing planned, the cycle waits (unless you trained anyway)
  if (cycleRest(plan, key) && !sw && !workedOn(s, key)) {
    return { kind: 'rest', restMarked, offDay: true, day: { label: 'Rest', rest: true, ex: [] }, next: day, index, plan, skipped: false, nDays: days.length, dayNo: diffDays(start, key) + 1 };
  }
  return {
    kind: restMarked || day.rest ? 'rest' : 'train',
    restMarked, day, index, plan, skipped: !!sw, nDays: days.length,
    dayNo: plan.type === 'month' ? index + 1 : diffDays(start, key) + 1
  };
}

/** Anything typed into a set today? Then today's workout is locked in. */
export const startedToday = (s, today) =>
  Object.values(s.logs[today]?.sets || {}).some(a => a.some(x => x.done || ['w', 'r', 't', 't2', 'm'].some(k => String(x[k] ?? '').trim())));

/**
 * "Do a later workout today": jump ahead to it, and the plan carries on from there.
 *   Cycle:   the cycle position jumps (Push → Legs today, then Push, Pull, Legs…). The ones in between are skipped.
 *   Program: the program jumps ahead the same number of days.
 *   Weekly:  only today changes; the rest of the week stays as it is.
 * Returns what would happen, for the button's explanation, or null if it can't.
 */
export function planSkip(s, today, target) {
  const plan = activePlan(s);
  if (!plan || target <= today) return null;
  if (plan.type === 'month' && ymOf(target) !== ymOf(today)) return null;
  const from = naturalIndex(s, plan, today, today), to = naturalIndex(s, plan, target, today);
  if (from < 0 || to < 0 || from === to) return null;
  if (isCalendarPlan(plan)) return { plan, from, to, skipped: [], next: null };
  const n = plan.days.length;
  const steps = plan.type === 'split' ? (to - from + n) % n : to - from;
  const skipped = [];
  for (let k = 0; k < steps; k++) { const d = plan.days[(from + k) % n]; if (!d.rest) skipped.push(d.label); }
  const nextDay = plan.type === 'split' ? plan.days[(to + 1) % n] : plan.days[to + 1];
  return { plan, from, to, steps, skipped, next: nextDay?.label || null };
}

/** One line explaining a skip, e.g. "Skips Push & Pull. After Legs: Push." */
export function skipText(sk, todayLabel) {
  if (!sk) return '';
  if (sk.plan.type === 'weekly') return `Just for today — ${todayLabel} is skipped and the rest of the week stays the same.`;
  if (sk.plan.type === 'month') return `Just for today — ${todayLabel} is skipped and the rest of the month stays the same.`;
  const list = sk.skipped.length <= 2 ? sk.skipped.join(' & ') : `${sk.skipped.length} workouts`;
  return `Skips ${list || 'nothing'}.` + (sk.next ? ` Then the plan continues: ${sk.next} next.` : '');
}

/** Badge text: "Monday" · "Day 7 of 30" · "Pull · 2 of 3" */
export function badgeText(info) {
  if (!info?.day) return '';
  if (info.free) return info.plan ? 'Extra day' : '';
  if (info.offDay) return 'Rest day';
  if (info.plan.type === 'weekly') return info.day.label;
  if (info.plan.type === 'month') return `Day ${info.index + 1} of ${info.nDays}`;
  const n = info.plan.days.length;
  if (info.plan.type === 'fixed') return `Day ${info.index + 1} of ${n}`;
  return `${info.day.label} · ${info.index + 1} of ${n}`;
}

export const dayTitle = label => (/day/i.test(label) ? label : label + ' Day');

export function upcoming(s, today, count = 3) {
  const out = [];
  for (let i = 1; i <= 30 && out.length < count; i++) {
    const k = addDays(today, i);
    const info = dayInfo(s, k, today);
    if (info.kind === 'train') out.push({ key: k, ...info });
    if (info.kind === 'none' || info.kind === 'finished') break;
  }
  return out;
}

/** Past planned rest days of the plan in use now (last 90 days), so a later plan change doesn't erase them from the streak. */
export function keptRestDays(s, today) {
  const plan = activePlan(s);
  if (!plan || (plan.type === 'split' && !plan.restDays?.length)) return s.restKept || {};
  const out = { ...(s.restKept || {}) };
  for (let i = 0; i <= 90; i++) {            // today too: a rest day you switch away from still counts
    const k = addDays(today, -i);
    if (k < (s.activeStart || k)) break;
    if (!out[k] && dayInfo(s, k, today).kind === 'rest') out[k] = true;
  }
  return out;
}

export function streak(s, today) {
  const plan = activePlan(s);
  const ok = k => {
    if (trainedOn(s, k)) return true;
    if (s.restMarks[k]) return true;
    if (s.restKept?.[k]) return true;   // a planned rest day under the plan in use back then
    if (plan && (plan.type !== 'split' || plan.restDays?.length)) return dayInfo(s, k, today).kind === 'rest';
    return false;
  };
  let d = trainedOn(s, today) ? today : addDays(today, -1);
  let n = 0;
  while (n < 3650 && ok(d)) { n++; d = addDays(d, -1); }
  return n;
}

/** Sessions for one exercise, oldest first: { date, top, sets:[{set,w,r}] } */
export function exerciseHistory(s, name) {
  const out = [];
  for (const [date, l] of Object.entries(histLogs(s))) {
    const sets = l.sets[name];
    if (!sets) continue;
    const done = sets.map((x, i) => ({ ...x, set: i + 1 })).filter(x => x.done);
    if (!done.length) continue;
    out.push({ date, top: Math.max(...done.map(x => parseFloat(x.w) || 0)), sets: done });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function allLoggedExercises(s, sinceKey) {
  const names = new Set();
  for (const [date, l] of Object.entries(histLogs(s))) {
    if (date < sinceKey) continue;
    for (const [name, sets] of Object.entries(l.sets)) if (sets.some(x => x.done)) names.add(name);
  }
  return [...names];
}

export const sumMeals = items => items.reduce((a, m) => ({
  kcal: a.kcal + (+m.kcal || 0), protein: a.protein + (+m.protein || 0),
  carbs: a.carbs + (+m.carbs || 0), fat: a.fat + (+m.fat || 0)
}), { kcal: 0, protein: 0, carbs: 0, fat: 0 });

// Mifflin-St Jeor
export const ACT = { sedentary: 1.2, light: 1.375, moderate: 1.55, very: 1.725 };
export function calcGoals(g) {
  const w = parseFloat(g.weight) || 71, h = parseFloat(g.height) || 178, a = parseFloat(g.age) || 25;
  const bmr = Math.round(10 * w + 6.25 * h - 5 * a + (g.sex === 'male' ? 5 : -161));
  const tdee = Math.round(bmr * ACT[g.activity]);
  const kcal = tdee + (g.aim === 'lose' ? -500 : g.aim === 'gain' ? 400 : 0);
  const protein = Math.round(w * 2.0);
  const fat = Math.round(kcal * 0.25 / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { bmr, tdee, kcal, protein, carbs, fat };
}

export const fmt = n => Math.round(n).toLocaleString('en-US');
export const fmtKg = n => (Math.round(n * 10) / 10).toString();

/** Today's exercise rows for the active plan, incl. exercises logged today but since removed from the plan. */
export function todayRows(s, today, info) {
  const log = s.logs[today];
  const planNames = new Set(info.day.ex.map(e => e.name));
  const extras = Object.entries(log?.sets || {})
    .filter(([n, a]) => !planNames.has(n) && a.some(x => x.done))
    .map(([name, a]) => ({ name, sets: String(a.length), reps: '', kg: '', extra: true }));
  const rows = [...info.day.ex, ...extras].map((e, i) => {
    const sets = log?.sets[e.name] || [];
    const need = e.extra ? sets.length : (parseInt(e.sets, 10) || 3);
    // a set counts once it's ticked (✓)
    const nDone = sets.filter(x => x.done).length;
    const skipped = !e.extra && !!s.skips?.[today]?.includes(e.name);
    return { e, i, need, nDone, done: !skipped && need > 0 && nDone >= need, skipped, sets };
  });
  const live = rows.filter(r => !r.skipped);   // skipped today: out of the count
  const current = live.find(r => !r.done) || null;
  return { rows, live, doneCount: live.filter(r => r.done).length, current, meta: { plan: info.plan?.name || 'Freestyle', label: info.day.label } };
}

/**
 * Recent workouts to repeat with one tap (no-plan users): the last `n` days with done sets, newest first.
 * Each gets a name from its two main muscle groups ("Chest + Triceps") and its exercises with their set counts.
 */
export function recentWorkouts(s, today, n, nameOf) {
  const out = [], seen = new Set();
  const H = histLogs(s);
  for (const date of Object.keys(H).filter(d => d < today).sort().reverse()) {
    const ex = Object.entries(H[date].sets)
      .map(([name, sets]) => ({ name, sets: String(sets.filter(x => x.done).length) }))
      .filter(e => +e.sets > 0);
    if (!ex.length) continue;
    const sig = ex.map(e => e.name).sort().join('|');
    if (seen.has(sig)) continue;           // the same workout twice: show it once
    seen.add(sig);
    out.push({ date, name: H[date].name || nameOf(ex), own: H[date].name || null, ex });
    if (out.length >= n) break;
  }
  return out;
}
