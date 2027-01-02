import { MUSCLE } from './data';
import { histLogs } from './logic';
import { useData } from './store';
import { recordAiUsage } from './aiCost';

// Ordered keyword rules: first match wins (specific before general).
const RULES = [
  [/rear delt|reverse fl(y|ye)|face pull/i, 'Rear delts'],
  [/lateral raise|side raise|lateral fl(y|ye)/i, 'Side delts'],
  [/shoulder press|overhead press|military|arnold|front raise|upright row/i, 'Shoulders'],
  [/incline.*(press|fl(y|ye)|bench)/i, 'Upper chest'],
  [/decline.*(press|fl(y|ye)|bench|push)/i, 'Lower chest'],
  [/leg curl|hamstring curl|romanian|\brdl\b|stiff.?leg|good morning|nordic/i, 'Hamstrings'],
  [/tricep|skull|kickback|pushdown|push-down|overhead.*extension|close.?grip|\bdips?\b/i, 'Triceps'],
  [/hammer|bicep|curl/i, 'Biceps'],
  [/bench|chest|push.?up|press-?up|fl(y|ye)s?\b|pec/i, 'Chest'],
  [/pull.?down|pull.?up|chin.?up|pullover|\blats?\b/i, 'Lats'],
  [/shrug/i, 'Traps'],
  [/row|deadlift|back extension|superman/i, 'Back'],
  [/hip thrust|glute|bridge|kickback|abduct/i, 'Glutes'],
  [/calf|calves/i, 'Calves'],
  [/squat|lunge|leg press|leg extension|step.?up|split/i, 'Quads'],
  [/wrist|forearm|farmer/i, 'Forearms'],
  [/plank|crunch|\babs?\b|sit.?up|twist|core|leg raise|hollow|v.?up/i, 'Core'],
  [/run|bike|cycling|rope|burpee|cardio|row(ing)? machine/i, 'Cardio']
];

export const guessMuscle = name => {
  for (const [re, m] of RULES) if (re.test(name)) return m;
  return '';
};

/** Known muscle for an exercise: library → your choice/AI → keyword guess. */
// your own choice wins, then the built-in library, then a keyword guess
export const muscleOf = (s, name) => s.customMuscles?.[name] || MUSCLE[name] || guessMuscle(name);

const tried = new Set();

/** Ask the AI (once per exercise) for any custom exercise names we don't know yet. */
export async function resolveMuscles(names) {
  const s = useData.getState();
  const todo = [...new Set(names)].filter(n => n && !MUSCLE[n] && !s.customMuscles?.[n] && !tried.has(n));
  if (!todo.length || !s.aiKey || !navigator.onLine) return;
  todo.forEach(n => tried.add(n));
  try {
    const r = await fetch('/api/muscles', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-app-key': s.aiKey },
      body: JSON.stringify({ names: todo.slice(0, 40) })
    });
    if (!r.ok) return;
    const { muscles, usage } = await r.json();
    recordAiUsage(usage);
    const clean = {};
    for (const n of todo) if (typeof muscles?.[n] === 'string' && muscles[n].trim()) clean[n] = muscles[n].trim().slice(0, 24);
    // never overwrite something the user picked in the meantime
    useData.setState(st => ({ customMuscles: { ...clean, ...st.customMuscles } }));
  } catch { /* offline or AI unavailable: keyword guess stays */ }
}

export function allExerciseNames(s) {
  const out = [];
  s.plans.forEach(p => (p.type === 'month' ? Object.values(p.months || {}).flat() : p.days).forEach(d => d.ex.forEach(e => out.push(e.name))));
  Object.values(histLogs(s)).forEach(l => Object.keys(l.sets).forEach(n => out.push(n)));
  s.savedWorkouts.forEach(w => w.ex.forEach(e => out.push(e.name)));
  return out;
}

export function musclesOf(s, ex) {
  const m = [...new Set(ex.map(e => muscleOf(s, e.name)).filter(Boolean))].slice(0, 3);
  if (!m.length) return ex.length + ' exercises';
  if (m.length === 1) return m[0];
  return m.slice(0, -1).join(', ') + ' & ' + m[m.length - 1].toLowerCase();
}

// Each exercise muscle → the single muscle we track, and its group.
export const PART = {
  Biceps: 'Biceps', Triceps: 'Triceps', Forearms: 'Forearms',
  Lats: 'Lats', Back: 'Upper back', Traps: 'Traps',
  // flat presses, flyes and push-ups work mostly the lower (sternal) chest; incline presses the upper chest
  Chest: 'Lower chest', 'Lower chest': 'Lower chest', 'Upper chest': 'Upper chest',
  Shoulders: 'Front delts', 'Side delts': 'Side delts', 'Rear delts': 'Rear delts',
  Quads: 'Quads', Legs: 'Quads', Hamstrings: 'Hamstrings', Glutes: 'Glutes', Calves: 'Calves',
  Core: 'Core'
};
export const GROUPS = [
  ['Arms', ['Biceps', 'Triceps', 'Forearms']],
  ['Back', ['Lats', 'Upper back', 'Traps']],
  ['Chest', ['Upper chest', 'Lower chest']],
  ['Shoulders', ['Front delts', 'Side delts', 'Rear delts']],
  ['Legs', ['Quads', 'Hamstrings', 'Glutes', 'Calves']],
  ['Core', ['Core']]
];
export const PARTS = GROUPS.flatMap(([, p]) => p);
export const groupOfPart = Object.fromEntries(GROUPS.flatMap(([g, ps]) => ps.map(p => [p, g])));
/** Group of an exercise muscle, e.g. 'Lats' → 'Back' (used by the AI summary). */
export const GROUP = Object.fromEntries(Object.entries(PART).map(([m, p]) => [m, groupOfPart[p]]));

// Muscles that usually get enough work from other exercises: no goal unless you set one.
const OPTIONAL = new Set(['Forearms', 'Traps', 'Front delts', 'Core']);

/** Weekly sets goal for one muscle (0 = not tracked). */
export const goalFor = (s, part) => {
  const v = s.muscleGoals?.[part];
  if (v != null) return v;
  return OPTIONAL.has(part) ? 0 : (s.muscleGoal || 10);
};

/** Done sets per muscle from fromKey to toKey: { Biceps: 6, ... } */
export function partSets(s, fromKey, toKey) {
  const out = Object.fromEntries(PARTS.map(p => [p, 0]));
  for (const [date, l] of Object.entries(histLogs(s))) {
    if (date < fromKey || date > toKey) continue;
    for (const [name, sets] of Object.entries(l.sets)) {
      const p = PART[muscleOf(s, name)];
      if (p) out[p] += sets.filter(x => x.done).length;
    }
  }
  return out;
}

/** Groups for the Home widget: [{ group, sets, goal, parts: [{ part, sets, goal }] }] */
export function weeklyGroups(s, fromKey, toKey) {
  const ps = partSets(s, fromKey, toKey);
  return GROUPS.map(([group, parts]) => {
    const list = parts.map(part => ({ part, sets: ps[part], goal: goalFor(s, part) }));
    return { group, sets: list.reduce((a, x) => a + x.sets, 0), goal: list.reduce((a, x) => a + x.goal, 0), parts: list };
  }).filter(g => g.group !== 'Core' || g.sets > 0 || g.goal > 0);
}

/** Done sets per group (kept for the AI summary). */
export function weeklyMuscleSets(s, fromKey, toKey) {
  return weeklyGroups(s, fromKey, toKey).map(g => [g.group, g.sets]);
}

/** Up to 3 distinct muscles for a list of exercises, e.g. ['Chest', 'Shoulders', 'Triceps']. */
export function muscleList(s, ex, max = 3) {
  return [...new Set(ex.map(e => muscleOf(s, e.name)).filter(Boolean))].slice(0, max);
}

/** "Chest + Triceps": the two muscle groups with the most sets (arms named by muscle). */
export function workoutName(s, ex) {
  const c = {};
  for (const e of ex) {
    const p = PART[muscleOf(s, e.name)];
    const g = p ? (groupOfPart[p] === 'Arms' ? p : groupOfPart[p]) : null;
    if (g) c[g] = (c[g] || 0) + (+e.sets || 1);
  }
  const sorted = Object.entries(c).sort((a, b) => b[1] - a[1]);
  const total = sorted.reduce((t, [, n]) => t + n, 0);
  // 3+ groups and no clear main pair → it's a full-body session
  if (sorted.length >= 3 && (sorted[0][1] + sorted[1][1]) / total < 0.7) return 'Full body';
  const top = sorted.slice(0, 2).map(([g]) => g);
  return top.length ? top.join(' + ') : 'Workout';
}
