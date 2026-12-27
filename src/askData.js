// Builds a compact text summary of the user's data for "Ask GymLit".
// Only sent when the user asks a question. Muscle groups come from the app itself,
// so the AI's numbers match what Home shows.
import { muscleOf, GROUP, PART, weeklyGroups } from './muscles';
import { addDays, fromKey, weekStart, DOW_LONG } from './dates';
import { activePlan, sumMeals, dayInfo, planDays, ymOf, histLogs } from './logic';
import { typeOf, fmtSet, TYPE_NAME } from './exTypes';

const dow = k => DOW_LONG[fromKey(k).getDay()].slice(0, 3);
const r0 = n => Math.round(+n || 0);
const MAX = 60000; // characters

export function buildAskContext(s, today) {
  const L = [];
  const wk = weekStart(today);
  L.push(`TODAY: ${today} (${DOW_LONG[fromKey(today).getDay()]}). Weeks start on Monday; this week started ${wk}.`);
  if (s.name) L.push(`USER NAME: ${s.name}`);
  L.push(`GOALS: ${r0(s.goals.kcal)} kcal, protein ${r0(s.goals.protein)} g, carbs ${r0(s.goals.carbs)} g, fat ${r0(s.goals.fat)} g per day; weekly set goals are listed per muscle below; body weight goal ${s.weightGoal} kg; ${s.stepGoal} steps; ${s.waterGoal} glasses of water.`);

  const info = dayInfo(s, today, today);
  L.push(`TODAY'S PLAN: ${info.kind === 'train' ? info.day?.label : info.kind}`);

  const p = activePlan(s);
  if (p) {
    L.push(`\nACTIVE PLAN "${p.name}" (${p.type}${p.type === 'month' ? ', this month; day n = date n' : ''}):`);
    (planDays(p, ymOf(today)) || []).forEach((d, i) => L.push(`  ${i + 1}. ${d.label}: ${d.ex.map(e => `${e.name} ${e.sets} sets`).join(', ') || 'no exercises'}`));
  }

  // weekly sets per group and per muscle, same numbers as the Home widget (sets/goal; goal 0 = not tracked)
  const wkLine = (from, to) => weeklyGroups(s, from, to).map(g => `${g.group} ${g.sets}/${g.goal} (${g.parts.map(p => `${p.part} ${p.sets}/${p.goal}`).join(', ')})`).join('; ');
  L.push(`\nDONE SETS PER MUSCLE (as shown in the app, done/goal): this week ${wkLine(wk, today)}.\nLast week: ${wkLine(addDays(wk, -7), addDays(wk, -1))}.`);

  // workouts, newest first; only sets marked done
  L.push('\nWORKOUT LOG (newest first; date, workout, then each exercise [muscle/group, how it is logged]: done sets; kg × reps, reps only, times as m:ss, cardio in minutes):');
  const from = addDays(today, -120);
  const H = histLogs(s);
  Object.keys(H).filter(d => d >= from && d <= today).sort().reverse().forEach(d => {
    const l = H[d];
    const ex = Object.entries(l.sets).map(([name, sets]) => {
      const done = sets.filter(x => x.done);
      if (!done.length) return null;
      const m = muscleOf(s, name) || '?';
      const ty = typeOf(s, name);
      return `  ${name} [${PART[m] || m}/${GROUP[m] || '-'}, ${TYPE_NAME[ty.type]}${ty.side ? ' per side' : ''}]: ${done.map(x => fmtSet(ty, x)).join(', ')}`;
    }).filter(Boolean);
    if (ex.length) L.push(`${d} ${dow(d)} · ${l.label || 'Workout'}${s.freeDays?.[d] ? ' (freestyle workout)' : ''}\n${ex.join('\n')}`);
  });
  const rests = Object.keys(s.restMarks || {}).filter(d => d >= from).sort();
  if (rests.length) L.push(`Rest days marked: ${rests.join(', ')}`);

  // food: totals per day; item names for the last 14 days
  L.push('\nFOOD (per day: kcal, protein/carbs/fat in g):');
  const fFrom = addDays(today, -90), names = addDays(today, -14);
  Object.keys(s.meals).filter(d => d >= fFrom && d <= today && s.meals[d].length).sort().reverse().forEach(d => {
    const t = sumMeals(s.meals[d]);
    let line = `${d} ${dow(d)}: ${r0(t.kcal)} kcal, P${r0(t.protein)} C${r0(t.carbs)} F${r0(t.fat)}`;
    if (d >= names) line += ' — ' + s.meals[d].map(m => `${m.name}${m.qty ? ` (${m.qty})` : ''} ${r0(m.kcal)}kcal P${r0(m.protein)}`).join('; ');
    L.push(line);
  });

  if (s.weights.length) L.push('\nBODY WEIGHT (kg): ' + s.weights.slice(-60).map(w => `${w.date} ${w.kg}`).join(', '));
  const last = k => Object.keys(s[k] || {}).filter(d => d >= addDays(today, -30)).sort().map(d => `${d} ${s[k][d]}`).join(', ');
  if (last('steps')) L.push('\nSTEPS (last 30 days): ' + last('steps'));
  if (last('water')) L.push('WATER glasses (last 30 days): ' + last('water'));

  let out = L.join('\n');
  if (out.length > MAX) out = out.slice(0, MAX) + '\n…(older data cut)';
  return out;
}
