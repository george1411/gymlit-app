import { emptyMonth } from './logic';
import { todayKey } from './dates';
// Builds a starter plan from the first-run setup answers.
const ex = (name, sets = '3', reps = '12') => ({ name, sets, reps, kg: '' });

const KIT = {
  dumbbells: {
    chest: 'Dumbbell Bench Press', incline: 'Incline Dumbbell Press', press: 'Seated Dumbbell Shoulder Press', lateral: 'Lateral Raise',
    tri1: 'Overhead Dumbbell Tricep Extension', tri2: 'Dumbbell Skull Crusher',
    row1: 'One-Arm Dumbbell Row', row2: 'Chest-Supported Row', vpull: 'Dumbbell Pullover', rear: 'Rear Delt Fly',
    bi1: 'Dumbbell Bicep Curl', bi2: 'Hammer Curl',
    squat: 'Goblet Squat', single: 'Bulgarian Split Squat', hinge: 'Dumbbell Romanian Deadlift', glute: 'Dumbbell Hip Thrust', calf: 'Dumbbell Calf Raise', core: 'Plank'
  },
  home: {
    chest: 'Dumbbell Bench Press', incline: 'Incline Dumbbell Press', press: 'Seated Dumbbell Shoulder Press', lateral: 'Lateral Raise',
    tri1: 'Overhead Dumbbell Tricep Extension', tri2: 'Dumbbell Skull Crusher',
    row1: 'One-Arm Dumbbell Row', row2: 'Chest-Supported Row', vpull: 'Pull-Up', rear: 'Rear Delt Fly',
    bi1: 'Dumbbell Bicep Curl', bi2: 'Hammer Curl',
    squat: 'Goblet Squat', single: 'Bulgarian Split Squat', hinge: 'Dumbbell Romanian Deadlift', glute: 'Dumbbell Hip Thrust', calf: 'Dumbbell Calf Raise', core: 'Plank'
  },
  gym: {
    chest: 'Barbell Bench Press', incline: 'Incline Dumbbell Press', press: 'Seated Dumbbell Shoulder Press', lateral: 'Lateral Raise',
    tri1: 'Cable Tricep Pushdown', tri2: 'Overhead Dumbbell Tricep Extension',
    row1: 'Barbell Row', row2: 'Seated Cable Row', vpull: 'Lat Pulldown', rear: 'Face Pull',
    bi1: 'Barbell Curl', bi2: 'Hammer Curl',
    squat: 'Barbell Back Squat', single: 'Leg Press', hinge: 'Romanian Deadlift', glute: 'Hip Thrust', calf: 'Standing Calf Raise', core: 'Plank'
  }
};

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const week = map => WEEK.map(label => map[label] ? { label, rest: false, ex: map[label] } : { label, rest: true, ex: [] });

export const STYLES = [
  { id: 'ppl', name: 'Push / Pull / Legs', how: '3 workouts that repeat in order — Push, then Pull, then Legs. Train whenever you can; a missed day never skips one.', tag: 'CYCLE · ANY DAYS' },
  { id: 'ul', name: 'Upper / Lower', how: '4 fixed days a week: upper body Mon & Thu, legs Tue & Fri. The same days every week.', tag: '4 DAYS · MON TUE THU FRI' },
  { id: 'fb', name: 'Full body', how: '3 fixed days a week, whole body each time. Great if you\'re starting out or short on time.', tag: '3 DAYS · MON WED FRI' },
  { id: 'month', name: 'Month plan', how: 'Pick exact dates on a calendar. Good if your weeks change, like shifts or classes.', tag: 'MONTH · YOUR OWN DATES' },
  { id: 'own', name: 'Freestyle', how: "Build each workout as you go, like a gym notebook. You can make a plan later in Train › Plans.", tag: 'ANY DAY' }
];

export const EQUIPMENT = [
  { id: 'dumbbells', name: 'Dumbbells only', how: 'At home with a pair of dumbbells' },
  { id: 'home', name: 'Home gym', how: 'Dumbbells, a bench and a pull-up bar' },
  { id: 'gym', name: 'Full gym', how: 'Barbells, cables and machines' }
];

export function starterPlan(style, kit) {
  const k = KIT[kit] || KIT.dumbbells;
  const id = style + '-' + Date.now().toString(36);
  if (style === 'ppl') return {
    id, name: 'Push Pull Legs', type: 'split', days: [
      { label: 'Push', rest: false, ex: [ex(k.chest), ex(k.incline), ex(k.press), ex(k.lateral), ex(k.tri1), ex(k.tri2)] },
      { label: 'Pull', rest: false, ex: [ex(k.row1), ex(k.vpull), ex(k.row2), ex(k.rear), ex(k.bi1), ex(k.bi2)] },
      { label: 'Legs', rest: false, ex: [ex(k.squat), ex(k.single), ex(k.hinge), ex(k.glute), ex(k.calf, '4', '15'), ex(k.core, '3', '60s')] }
    ]
  };
  if (style === 'ul') {
    const upA = [ex(k.chest), ex(k.row1), ex(k.press), ex(k.vpull), ex(k.bi1), ex(k.tri1)];
    const loA = [ex(k.squat), ex(k.hinge), ex(k.single), ex(k.calf, '4', '15'), ex(k.core, '3', '60s')];
    const upB = [ex(k.incline), ex(k.row2), ex(k.lateral), ex(k.rear), ex(k.bi2), ex(k.tri2)];
    const loB = [ex(k.hinge), ex(k.single), ex(k.glute), ex(k.calf, '4', '15'), ex(k.core, '3', '60s')];
    return { id, name: 'Upper / Lower', type: 'weekly', days: week({ Monday: upA, Tuesday: loA, Thursday: upB, Friday: loB }) };
  }
  if (style === 'fb') {
    const A = [ex(k.squat), ex(k.chest), ex(k.row1), ex(k.press), ex(k.bi1), ex(k.core, '3', '60s')];
    const B = [ex(k.hinge), ex(k.incline), ex(k.vpull), ex(k.lateral), ex(k.tri1), ex(k.calf, '4', '15')];
    return { id, name: 'Full Body', type: 'weekly', days: week({ Monday: A, Wednesday: B, Friday: A.map(e => ({ ...e })) }) };
  }
  if (style === 'month') {
    const ym = todayKey().slice(0, 7);
    return { id, name: 'My Month', type: 'month', months: { [ym]: emptyMonth(ym) } };
  }
  return null;
}
