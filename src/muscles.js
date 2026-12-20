import { MUSCLE } from './data';
import { useData } from './store';

// Ordered keyword rules: first match wins (specific before general).
const RULES = [
  [/rear delt|reverse fl(y|ye)|face pull/i, 'Rear delts'],
  [/lateral raise|side raise|lateral fl(y|ye)/i, 'Side delts'],
  [/shoulder press|overhead press|military|arnold|front raise|upright row/i, 'Shoulders'],
  [/incline.*(press|fl(y|ye)|bench)/i, 'Upper chest'],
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
    const { muscles } = await r.json();
    const clean = {};
    for (const n of todo) if (typeof muscles?.[n] === 'string' && muscles[n].trim()) clean[n] = muscles[n].trim().slice(0, 24);
    // never overwrite something the user picked in the meantime
    useData.setState(st => ({ customMuscles: { ...clean, ...st.customMuscles } }));
  } catch { /* offline or AI unavailable: keyword guess stays */ }
}

export function allExerciseNames(s) {
  const out = [];
  s.plans.forEach(p => p.days.forEach(d => d.ex.forEach(e => out.push(e.name))));
  Object.values(s.logs).forEach(l => Object.keys(l.sets).forEach(n => out.push(n)));
  s.savedWorkouts.forEach(w => w.ex.forEach(e => out.push(e.name)));
  return out;
}

export function musclesOf(s, ex) {
  const m = [...new Set(ex.map(e => muscleOf(s, e.name)).filter(Boolean))].slice(0, 3);
  if (!m.length) return ex.length + ' exercises';
  if (m.length === 1) return m[0];
  return m.slice(0, -1).join(', ') + ' & ' + m[m.length - 1].toLowerCase();
}

export const GROUP = {
  Back: 'Back', Lats: 'Back', Traps: 'Back',
  Chest: 'Chest', 'Upper chest': 'Chest',
  Shoulders: 'Shoulders', 'Side delts': 'Shoulders', 'Rear delts': 'Shoulders',
  Biceps: 'Biceps', Triceps: 'Triceps', Forearms: 'Forearms',
  Quads: 'Legs', Hamstrings: 'Legs', Glutes: 'Legs', Calves: 'Legs', Legs: 'Legs',
  Core: 'Core'
};

/** Done sets per muscle group from Monday of this week to today. */
export function weeklyMuscleSets(s, fromKey, toKey) {
  const out = { Back: 0, Biceps: 0, Triceps: 0, Chest: 0, Shoulders: 0, Legs: 0, Forearms: 0, Core: 0 };
  for (const [date, l] of Object.entries(s.logs)) {
    if (date < fromKey || date > toKey) continue;
    for (const [name, sets] of Object.entries(l.sets)) {
      const g = GROUP[muscleOf(s, name)];
      if (g) out[g] += sets.filter(x => x.done).length;
    }
  }
  return Object.entries(out).filter(([g, n]) => (g !== 'Core' && g !== 'Forearms') || n > 0).sort((a, b) => b[1] - a[1]);
}

/** Up to 3 distinct muscles for a list of exercises, e.g. ['Chest', 'Shoulders', 'Triceps']. */
export function muscleList(s, ex, max = 3) {
  return [...new Set(ex.map(e => muscleOf(s, e.name)).filter(Boolean))].slice(0, max);
}

export const MUSCLE_GROUPS = ['Biceps', 'Triceps', 'Back', 'Chest', 'Shoulders', 'Legs', 'Forearms', 'Core'];
/** Weekly sets goal for one muscle group (its own number, or the shared one). */
export const goalFor = (s, g) => s.muscleGoals?.[g] || s.muscleGoal || 10;
