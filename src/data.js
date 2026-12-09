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
  ['Plank', 'Core']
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
  {
    id: 'shred', name: '30-Day Shred', type: 'fixed',
    days: Array.from({ length: 30 }, (_, i) => ({ label: 'Day ' + (i + 1), rest: (i + 1) % 4 === 0, ex: [] }))
  }
];

export const TYPE_LABEL = { weekly: 'WEEKLY', fixed: '30 DAYS', split: 'SPLIT' };
export const planMeta = p => p.type === 'weekly'
  ? '7 days · ' + p.days.filter(d => !d.rest).length + ' training'
  : p.type === 'fixed' ? p.days.length + ' days, day by day'
  : p.days.length + '-day rotating cycle';
