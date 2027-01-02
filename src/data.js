// Exercise library (dumbbell-focused, plus a few extras). [name, muscle]
export const LIB = [
  ['Dumbbell Bench Press', 'Chest'],
  ['Incline Dumbbell Press', 'Upper chest'],
  ['Dumbbell Fly', 'Chest'],
  ['Seated Dumbbell Shoulder Press', 'Shoulders'],
  ['Arnold Press', 'Shoulders'],
  ['Lateral Raise', 'Side delts'],
  ['Rear Delt Fly', 'Rear delts'],
  ['One-Arm Dumbbell Row', 'Back'],
  ['Chest-Supported Row', 'Back'],
  ['Dumbbell Pullover', 'Lats'],
  ['Dumbbell Shrug', 'Traps'],
  ['Dumbbell Bicep Curl', 'Biceps'],
  ['Hammer Curl', 'Biceps'],
  ['Incline Dumbbell Curl', 'Biceps'],
  ['Overhead Dumbbell Tricep Extension', 'Triceps'],
  ['Dumbbell Skull Crusher', 'Triceps'],
  ['Dumbbell Kickback', 'Triceps'],
  ['Goblet Squat', 'Quads'],
  ['Bulgarian Split Squat', 'Quads'],
  ['Dumbbell Walking Lunge', 'Legs'],
  ['Dumbbell Romanian Deadlift', 'Hamstrings'],
  ['Dumbbell Hip Thrust', 'Glutes'],
  ['Dumbbell Calf Raise', 'Calves'],
  ['Push-Up', 'Chest'],
  ['Plank', 'Core'],
  ['Pull-Up', 'Lats'],
  ['Barbell Bench Press', 'Chest'],
  ['Barbell Back Squat', 'Quads'],
  ['Barbell Row', 'Back'],
  ['Romanian Deadlift', 'Hamstrings'],
  ['Lat Pulldown', 'Lats'],
  ['Seated Cable Row', 'Back'],
  ['Leg Press', 'Quads'],
  ['Leg Curl', 'Hamstrings'],
  ['Hip Thrust', 'Glutes'],
  ['Standing Calf Raise', 'Calves'],
  ['Cable Tricep Pushdown', 'Triceps'],
  ['Barbell Curl', 'Biceps'],
  ['Face Pull', 'Rear delts']
];
export const MUSCLE = Object.fromEntries(LIB);

const ex = (name, sets = '3', reps = '12', kg = '') => ({ name, sets, reps, kg });

export const seedPlans = () => [
  {
    id: 'ppl', name: 'Push Pull Legs', type: 'split', days: [
      { label: 'Push', rest: false, ex: [
        ex('Dumbbell Bench Press'), ex('Incline Dumbbell Press'), ex('Seated Dumbbell Shoulder Press'),
        ex('Lateral Raise'), ex('Overhead Dumbbell Tricep Extension'), ex('Dumbbell Skull Crusher')] },
      { label: 'Pull', rest: false, ex: [
        ex('One-Arm Dumbbell Row', '3', '12', '23.5'), ex('Dumbbell Pullover', '3', '12', '23.5'),
        ex('Chest-Supported Row', '3', '12', '22.5'), ex('Rear Delt Fly', '3', '12', '12'),
        ex('Dumbbell Bicep Curl', '3', '12', '17.5'), ex('Hammer Curl', '3', '12', '17.5')] },
      { label: 'Legs', rest: false, ex: [
        ex('Goblet Squat'), ex('Bulgarian Split Squat'), ex('Dumbbell Romanian Deadlift'),
        ex('Dumbbell Walking Lunge'), ex('Dumbbell Calf Raise', '4', '15'), ex('Plank', '3', '60s')] }
    ]
  },
  {
    id: 'ul', name: 'Upper / Lower', type: 'weekly', days: [
      { label: 'Monday', rest: false, ex: [ex('Dumbbell Bench Press'), ex('One-Arm Dumbbell Row'), ex('Seated Dumbbell Shoulder Press'), ex('Dumbbell Bicep Curl')] },
      { label: 'Tuesday', rest: false, ex: [ex('Goblet Squat'), ex('Dumbbell Romanian Deadlift'), ex('Dumbbell Calf Raise', '4', '15')] },
      { label: 'Wednesday', rest: true, ex: [] },
      { label: 'Thursday', rest: false, ex: [ex('Incline Dumbbell Press'), ex('Chest-Supported Row'), ex('Lateral Raise'), ex('Overhead Dumbbell Tricep Extension')] },
      { label: 'Friday', rest: false, ex: [ex('Bulgarian Split Squat'), ex('Dumbbell Hip Thrust'), ex('Plank', '3', '60s')] },
      { label: 'Saturday', rest: true, ex: [] },
      { label: 'Sunday', rest: true, ex: [] }
    ]
  },
  (() => {
    const d = new Date(), ym = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    const n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return { id: 'shred', name: 'My Month', type: 'month', months: { [ym]: Array.from({ length: n }, (_, i) => ({ label: 'Day ' + (i + 1), rest: (i + 1) % 4 === 0, ex: [] })) } };
  })()
];

export const TYPE_LABEL = { weekly: 'WEEKLY', fixed: 'PROGRAM', split: 'CYCLE', month: 'MONTH' };
export const TYPE_NAME = { weekly: 'Same days every week', fixed: 'Program', split: 'Cycle', month: 'Month' };
export const TYPE_HELP = {
  weekly: 'Each weekday has its own workout, and it repeats every week. Resting today just skips today.',
  fixed: 'Goes day by day from Day 1 to the last day, starting the day you begin. Resting today pauses it — tomorrow picks up where you left off.',
  month: 'Every day of a calendar month, with its date. A missed day stays missed; nothing moves.',
  split: 'Workouts go in order (e.g. Push → Pull → Legs). The next one only comes up after you log a workout, so skipped days never mess up the order.'
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = ym => MONTHS[parseInt(ym.slice(5, 7), 10) - 1] + ' ' + ym.slice(0, 4);
export const planMeta = p => p.type === 'month'
  ? (() => { const ks = Object.keys(p.months || {}).sort(); if (!ks.length) return 'Month plan'; const a = ks[0], z = ks[ks.length - 1]; const n = ks.reduce((t, k) => t + p.months[k].filter(d => !d.rest && d.ex.length).length, 0); const span = a === z ? monthName(a) : a.slice(0, 4) === z.slice(0, 4) ? monthName(a).split(' ')[0].slice(0, 3) + '–' + monthName(z).split(' ')[0].slice(0, 3) + ' ' + z.slice(0, 4) : monthName(a) + ' – ' + monthName(z); return span + ' · ' + n + ' workouts'; })()
  : p.type === 'weekly'
  ? 'Same days every week · ' + p.days.filter(d => !d.rest).length + ' workouts a week'
  : p.type === 'fixed' ? p.days.length + '-day program'
  : p.days.length + '-workout cycle';
