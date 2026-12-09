import { addDays, diffDays, weekdayMon0 } from './dates';

export const activePlan = s => s.plans.find(p => p.id === s.activePlanId) || null;

export const workedOn = (s, k) => {
  const l = s.logs[k];
  if (!l) return false;
  return Object.values(l.sets).some(a => a.some(x => x.done));
};

/** Split cycle position on `key` (key >= anchor). Training days advance only once worked; rest-marked days pause the cycle. */
export function splitIdxUntil(s, plan, key) {
  const n = plan.days.length;
  if (!n) return 0;
  const anchor = s.splitAnchor || { index: 0, date: key };
  let idx = anchor.index, d = anchor.date, guard = 0;
  while (d < key && guard++ < 3000) {
    if (!s.restMarks[d]) {
      const day = plan.days[idx % n];
      if (day.rest || workedOn(s, d)) idx++;
    }
    d = addDays(d, 1);
  }
  return idx % n;
}

/** What the active plan says for a date. kind: none | finished | rest | train */
export function dayInfo(s, key, today) {
  const plan = activePlan(s);
  if (!plan || !plan.days.length) return { kind: 'none' };
  const start = s.activeStart || today;
  if (key < start) return { kind: 'none', plan };
  let index;
  if (plan.type === 'weekly') index = weekdayMon0(key);
  else if (plan.type === 'fixed') {
    // rest-marked days pause the program
    const paused = Object.keys(s.restMarks).filter(k => k >= start && k < key).length;
    index = diffDays(start, key) - paused;
    if (index >= plan.days.length) return { kind: 'finished', plan };
  } else if (key <= today) index = splitIdxUntil(s, plan, key);
  else {
    // projection: assume each upcoming day is done as planned
    index = splitIdxUntil(s, plan, today);
    let d = today;
    const n = plan.days.length;
    while (d < key) { if (!s.restMarks[d]) index = (index + 1) % n; d = addDays(d, 1); }
  }
  const day = plan.days[index];
  const restMarked = !!s.restMarks[key];
  return {
    kind: restMarked || day.rest ? 'rest' : 'train',
    restMarked, day, index, plan,
    dayNo: diffDays(start, key) + 1
  };
}

/** Badge text: "Monday" · "Day 7 of 30" · "Pull · 2 of 3" */
export function badgeText(info) {
  if (!info?.day) return '';
  const n = info.plan.days.length;
  if (info.plan.type === 'weekly') return info.day.label;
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

export function streak(s, today) {
  const plan = activePlan(s);
  const ok = k => {
    if (workedOn(s, k)) return true;
    if (s.restMarks[k]) return true;
    if (plan && plan.type !== 'split') return dayInfo(s, k, today).kind === 'rest';
    return false;
  };
  let d = workedOn(s, today) ? today : addDays(today, -1);
  let n = 0;
  while (n < 3650 && ok(d)) { n++; d = addDays(d, -1); }
  return n;
}

/** Sessions for one exercise, oldest first: { date, top, sets:[{set,w,r}] } */
export function exerciseHistory(s, name) {
  const out = [];
  for (const [date, l] of Object.entries(s.logs)) {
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
  for (const [date, l] of Object.entries(s.logs)) {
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
    // a set counts only when both KG and REPS are filled in
    const nDone = sets.filter(x => String(x.w ?? '').trim() !== '' && String(x.r ?? '').trim() !== '').length;
    return { e, i, need, nDone, done: need > 0 && nDone >= need, sets };
  });
  const current = rows.find(r => !r.done) || null;
  return { rows, doneCount: rows.filter(r => r.done).length, current, meta: { plan: info.plan.name, label: info.day.label } };
}
