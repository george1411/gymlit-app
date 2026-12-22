// How each exercise is logged: kg × reps (the default), reps only, timed, kg + time or cardio,
// optionally "per side". Known exercises get the right type automatically; the user can change it
// in the day editor (stored in s.exTypes[name], like custom muscles).

export const EX_TYPES = [
  ['kgreps', 'KG × REPS', 'Weights · most exercises'],
  ['reps', 'REPS ONLY', 'Push-ups, pull-ups, dips'],
  ['time', 'TIMED', 'Plank, wall sit, dead hang'],
  ['kgtime', 'KG + TIME', "Farmer's hold, weighted plank"],
  ['cardio', 'CARDIO', 'Run, bike, jump rope']
];
export const TYPE_NAME = Object.fromEntries(EX_TYPES.map(t => [t[0], t[1]]));

const has = (n, re) => re.test(n);
/** Best guess for an exercise the user hasn't set: most are kg × reps. */
export function defaultType(name) {
  const n = String(name || '').toLowerCase();
  const weighted = has(n, /dumbbell|barbell|weighted|kettlebell|cable|machine|db\b|kb\b/);
  let type = 'kgreps';
  if (has(n, /\b(run|running|jog|jogging|bike|cycling|jump rope|skipping|elliptical|treadmill|walk|walking|stair)\b/)) type = 'cardio';
  else if (has(n, /farmer|suitcase hold|carry/) ) type = 'kgtime';
  else if (has(n, /plank|wall sit|dead ?hang|hollow|l-sit|hold\b|isometric|bridge hold/)) type = weighted ? 'kgtime' : 'time';
  else if (!weighted && has(n, /push-?ups?|pull-?ups?|chin-?ups?|\bdips?\b|crunch|sit-?ups?|burpee|leg raise|mountain climber|inverted row|pike/)) type = 'reps';
  const side = type !== 'cardio' && has(n, /one-?arm|single-?arm|single-?leg|one-?leg|bulgarian|lunge|step-?up|pistol|split squat|concentration|side plank|unilateral|kickstand/);
  return { type, side };
}
export const typeOf = (s, name) => ({ ...defaultType(name), ...(s.exTypes?.[name] || {}) });

/** The boxes a set has, in order. */
export function fieldsOf({ type, side }) {
  const T = (key, label) => ({ key, label, time: true, mode: 'text' });
  if (type === 'reps') return [{ key: 'r', label: side ? 'REPS / SIDE' : 'REPS', mode: 'numeric' }];
  if (type === 'time') return side ? [T('t', 'LEFT'), T('t2', 'RIGHT')] : [T('t', 'TIME')];
  if (type === 'kgtime') return [{ key: 'w', label: 'KG', mode: 'decimal' }, ...(side ? [T('t', 'LEFT'), T('t2', 'RIGHT')] : [T('t', 'TIME')])];
  if (type === 'cardio') return [{ key: 'm', label: 'MIN', mode: 'decimal' }];
  return [{ key: 'w', label: 'KG', mode: 'decimal' }, { key: 'r', label: side ? 'REPS / SIDE' : 'REPS', mode: 'numeric' }];
}

/** "0:45", "45", "1:02" → seconds */
export function parseTime(v) {
  const s = String(v ?? '').trim();
  if (!s) return 0;
  if (s.includes(':')) { const [m, sec] = s.split(':'); return (parseInt(m, 10) || 0) * 60 + (parseInt(sec, 10) || 0); }
  return parseInt(s, 10) || 0;
}
export const fmtTime = sec => Math.floor(sec / 60) + ':' + String(Math.max(0, Math.round(sec % 60))).padStart(2, '0');

const val = x => String(x ?? '').trim();
export const setFilled = (ty, x) => fieldsOf(ty).every(f => val(x?.[f.key]) !== '');

/** A logged set as short text, e.g. "26 × 9", "25", "0:48", "24 · 0:40", "5 min" */
export function fmtSet(ty, x) {
  if (!x) return '–';
  const F = fieldsOf(ty);
  const v = F.map(f => val(x[f.key]));
  if (v.every(a => !a)) {
    // logged before the type changed: show whatever it has
    return val(x.w) && val(x.r) ? `${val(x.w)} × ${val(x.r)}` : val(x.r) || val(x.t) || (val(x.m) ? val(x.m) + ' min' : '–');
  }
  if (ty.type === 'kgreps') return `${v[0] || '–'} × ${v[1] || '–'}`;
  if (ty.type === 'cardio') return `${v[0]} min`;
  return v.filter(Boolean).join(' · ');
}

/** The done sets from the last day (before today) this exercise was logged, or null. */
export function lastSets(s, name, today) {
  let best = null;
  for (const [date, l] of Object.entries(s.logs)) {
    if (date >= today) continue;
    const sets = (l.sets[name] || []).filter(x => x.done);
    if (sets.length && (!best || date > best.date)) best = { date, sets };
  }
  return best ? best.sets : null;
}

/** Share of body weight a reps-only exercise moves (for the "kg lifted" total). */
export const bodyShare = name => /pull-?up|chin-?up|\bdips?\b|muscle-?up/i.test(name) ? 1 : 0.65;
