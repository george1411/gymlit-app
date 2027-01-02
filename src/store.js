import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { get, set, del } from 'idb-keyval';
import { todayKey, addDays } from './dates';
import { activePlan, splitIdxUntil, startedToday, planSkip, isCalendarPlan, ymOf, emptyMonth, dayInfo, keptRestDays } from './logic';

// IndexedDB storage — survives app restarts, much roomier than localStorage.
const idbStorage = {
  getItem: async name => (await get(name)) ?? null,
  setItem: (name, value) => set(name, value),
  removeItem: name => del(name)
};

/** Old "Program" plans (Day 1…N from a start date) become month plans for the current month. */
export function programsToMonths(state) {
  if (!state || !Array.isArray(state.plans)) return state;
  const ym = ymOf(todayKey());
  const plans = state.plans.map(p => {
    if (p.type !== 'fixed') return p;
    const days = emptyMonth(ym).map((d, i) => (p.days[i] ? { ...p.days[i], label: d.label } : d));
    return { id: p.id, name: p.name.replace(/\b\d+-Day\b/i, 'Monthly').replace(/^30-Day /i, ''), type: 'month', months: { [ym]: days } };
  });
  return { ...state, plans };
}

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const initialData = () => {
  const today = todayKey();
  return {
    version: 1,
    onboarded: false,   // false → first-run setup is shown
    name: '',
    plans: [],
    activePlanId: null,
    activeStart: today,
    splitAnchor: { index: 0, date: today },
    restMarks: {},
    freeDays: {},       // date → { ex: [...] }: a free workout built from scratch (an extra day; the plan pauses)
    swap: null,         // today's skip ahead to a later workout (how to undo it) — see planSkip in logic.js
    savedWorkouts: [],
    extraLogs: {}, // date → [{ label, sets }]: finished free workouts left for a plan workout (kept for history, not on the plan day)
    restKept: {},  // date → true: planned rest days kept for the streak after a plan change
    skips: {},     // date → [exercise names skipped today]
    logs: {},      // { 'YYYY-MM-DD': { plan, label, sets: { [exercise]: [{ w, r, done }] } } }
    meals: {},     // { 'YYYY-MM-DD': [{ id, meal, name, qty, kcal, protein, carbs, fat }] }
    water: {},     // { 'YYYY-MM-DD': n }
    weights: [],   // [{ date, kg }]
    steps: {},     // { 'YYYY-MM-DD': n }
    goals: { kcal: 2500, protein: 150, carbs: 200, fat: 50 },
    goalInputs: { mode: 'auto', age: '25', height: '178', weight: '71', sex: 'male', activity: 'moderate', aim: 'maintain' },
    weightGoal: 64,
    stepGoal: 10000,
    muscleGoal: 10,
    muscleGoals: {},    // per muscle group, e.g. { Biceps: 12 }; missing → muscleGoal
    restTarget: 90,
    customMuscles: {},  // { exerciseName: muscle } from AI or set by hand
    exTypes: {},        // { exerciseName: { type, side } } set by hand; missing → guessed from the name
    lastBackup: null,
    backupSnooze: null,
    waterGoal: 8,
    aiKey: '',
    aiBalance: null,    // Anthropic credit the user typed in Settings (USD); null = not tracked
    aiSpent: 0,         // estimated AI cost since that balance was entered
    aiSpendLog: {},     // date → USD, last 14 days (for the 'running out' warning)
    googleRefresh: '',  // Google Health connection (stays on this phone)
    stepsSyncedAt: null,
    accent: 'mint',    // app colour: 'mint' | 'lime'
    googleError: ''
  };
};

const DATA_KEYS = Object.keys(initialData());

/** State changes that cancel today's skip (if any). */
/** Today's original plan: without a skip-ahead or a free workout. */
export function planBase(s, today) {
  const base = { ...s, ...undoSkipPatch(s, today) };
  if (s.freeDays?.[today]) { const fd = { ...s.freeDays }; delete fd[today]; base.freeDays = fd; }
  return base;
}

/** Is today's free workout finished (every exercise has all its sets done)? */
/** A free workout's own name, saved on its log so history and Do again keep it. */
const freeName = (s, date) => (s.freeDays?.[date]?.name ? { name: s.freeDays[date].name } : {});

export function freeComplete(s, today) {
  const fd = s.freeDays?.[today]; if (!fd || !fd.ex.length) return false;
  const sets = s.logs[today]?.sets || {};
  return fd.ex.every(e => (sets[e.name] || []).filter(x => x.done).length >= (parseInt(e.sets, 10) || 3));
}

/**
 * Leaving a free workout for a plan workout: its sets come off today's plan log, so the plan workout starts clean.
 * A finished free workout is kept for history (extraLogs); an unfinished one is dropped.
 */
function leaveFree(s, today) {
  const fd = s.freeDays?.[today], log = s.logs[today];
  if (!fd || !log) return {};
  const sets = { ...log.sets }, moved = {};
  fd.ex.forEach(e => { if (sets[e.name]) moved[e.name] = sets[e.name].filter(x => x.done); delete sets[e.name]; });
  const logs = { ...s.logs };
  if (Object.keys(sets).length) logs[today] = { ...log, sets }; else delete logs[today];
  const out = { logs };
  if (freeComplete(s, today)) out.extraLogs = { ...s.extraLogs, [today]: [...(s.extraLogs?.[today] || []), { label: 'Freestyle', ...(fd.name ? { name: fd.name } : {}), sets: moved }] };
  return out;
}

/** v4: free-workout sets that stayed on today's plan workout (before leaving cleaned them up) move to history. */
function extrasOffToday(s) {
  const today = todayKey(), log = s.logs?.[today];
  if (!log || s.freeDays?.[today] || !activePlan(s)) return s;
  const info = dayInfo({ extraLogs: {}, freeDays: {}, restMarks: {}, ...s }, today, today);
  if (info.kind !== 'train') return s;
  const plan = new Set(info.day.ex.map(e => e.name));
  const sets = {}, moved = {};
  for (const [n, a] of Object.entries(log.sets)) (plan.has(n) ? sets : moved)[n] = a;
  if (!Object.keys(moved).length) return s;
  return { ...s, logs: { ...s.logs, [today]: { ...log, sets } }, extraLogs: { ...(s.extraLogs || {}), [today]: [{ label: 'Freestyle', sets: moved }] } };
}

export function undoSkipPatch(s, today) {
  const sw = s.swap;
  if (!sw || sw.date !== today) return {};
  const out = { swap: null };
  if (sw.prevAnchor) out.splitAnchor = sw.prevAnchor;
  if (sw.prevStart) out.activeStart = sw.prevStart;
  return out;
}

export const useData = create(persist((setS, getS) => ({
  ...initialData(),

  // ---------- workout logging ----------
  setSet: (date, meta, exName, nSets, i, patch) => setS(s => {
    const log = s.logs[date] || { plan: meta.plan, label: meta.label, sets: {} };
    const cur = (log.sets[exName] || []).slice();
    while (cur.length < nSets) cur.push({ w: '', r: '', done: false });
    cur[i] = { ...cur[i], ...patch };
    return { logs: { ...s.logs, [date]: { ...log, plan: meta.plan, label: meta.label, ...freeName(s, date), sets: { ...log.sets, [exName]: cur } } } };
  }),

  setSets: (date, meta, exName, arr) => setS(s => {
    const log = s.logs[date] || { plan: meta.plan, label: meta.label, sets: {} };
    return { logs: { ...s.logs, [date]: { ...log, plan: meta.plan, label: meta.label, ...freeName(s, date), sets: { ...log.sets, [exName]: arr } } } };
  }),

  // keeps split-cycle computation cheap: move anchor to today
  rollover: today => setS(s => {
    const plan = activePlan(s);
    if (!plan || plan.type !== 'split' || !s.splitAnchor || s.splitAnchor.date >= today) return {};
    return { splitAnchor: { index: splitIdxUntil(s, plan, today), date: today } };
  }),

  toggleRestToday: today => setS(s => {
    const restMarks = { ...s.restMarks };
    if (restMarks[today]) delete restMarks[today]; else restMarks[today] = true;
    return { ...undoSkipPatch(s, today), restMarks };
  }),
  // jump ahead to a later workout today (see planSkip in logic.js); remembers how to undo it
  // jump to a later workout today (see planSkip in logic.js). Always worked out from the original plan, so it
  // can be changed again; picking today's original workout puts the plan back as it was.
  skipTo: (today, target) => setS(s => {
    // a free workout can always be switched back to a plan workout; its logged sets stay on today
    if ((startedToday(s, today) && !s.freeDays?.[today]) || s.restMarks[today]) return {};
    const undo = undoSkipPatch(s, today);
    if (s.freeDays?.[today]) { const fd = { ...s.freeDays }; delete fd[today]; Object.assign(undo, leaveFree(s, today), { freeDays: fd }); }
    if (target === today) return undo;
    const base = { ...s, ...undo };   // the original plan for today
    const sk = planSkip(base, today, target);
    if (!sk) return {};
    const swap = { plan: sk.plan.id, date: today };
    if (isCalendarPlan(sk.plan)) return { ...undo, swap: { ...swap, index: sk.to } };
    if (sk.plan.type === 'fixed') return { ...undo, swap: { ...swap, prevStart: base.activeStart }, activeStart: addDays(base.activeStart || today, -sk.steps) };
    return { ...undo, swap: { ...swap, prevAnchor: base.splitAnchor }, splitAnchor: { index: sk.to, date: today } };
  }),
  // free workout: today becomes an extra day you build yourself
  startFree: (today, ex = [], name) => setS(s => {
    // with a plan, a started plan workout can't turn into a free one; with no plan there's nothing to protect
    if ((startedToday(s, today) && activePlan(s)) || s.freeDays?.[today]) return {};
    return { ...undoSkipPatch(s, today), freeDays: { ...s.freeDays, [today]: { ex: ex.map(e => ({ name: e.name, sets: e.sets || '3' })), ...(name ? { name } : {}) } } };
  }),
  /** Your own name for today's free workout ('' = back to the automatic one). */
  /** Skip an exercise for today only (or bring it back). */
  toggleSkip: (today, name) => setS(s => {
    const cur = s.skips?.[today] || [];
    const next = cur.includes(name) ? cur.filter(n => n !== name) : [...cur, name];
    const skips = { ...s.skips }; if (next.length) skips[today] = next; else delete skips[today];
    return { skips };
  }),
  /** Edit a past day's log from the calendar: change, add or remove a set. */
  editLogSet: (date, ex, i, patch) => setS(s => {
    const l = s.logs[date]; if (!l?.sets[ex]) return {};
    const a = l.sets[ex].slice(); a[i] = { ...a[i], ...patch };
    return { logs: { ...s.logs, [date]: { ...l, sets: { ...l.sets, [ex]: a } } } };
  }),
  addLogSet: (date, ex) => setS(s => {
    const l = s.logs[date]; if (!l?.sets[ex]) return {};
    const a = l.sets[ex].filter(x => x.done); const last = a[a.length - 1] || {};
    return { logs: { ...s.logs, [date]: { ...l, sets: { ...l.sets, [ex]: [...a, { ...last, done: true }] } } } };
  }),
  removeLogSet: (date, ex, i) => setS(s => {
    const l = s.logs[date]; if (!l?.sets[ex]) return {};
    const a = l.sets[ex].filter((_, j) => j !== i);
    const sets = { ...l.sets }; if (a.some(x => x.done)) sets[ex] = a; else delete sets[ex];
    return { logs: { ...s.logs, [date]: { ...l, sets } } };
  }),
  /** Weekdays a cycle plan never trains on (0 = Mon … 6 = Sun). */
  toggleCycleRest: (id, wd) => setS(s => ({ plans: s.plans.map(p => p.id !== id ? p : { ...p, restDays: (p.restDays || []).includes(wd) ? p.restDays.filter(x => x !== wd) : [...(p.restDays || []), wd].sort() }) })),
  renameFree: (today, name) => setS(s => {
    const fd = s.freeDays?.[today]; if (!fd) return {};
    const v = name.trim().slice(0, 40);
    const { name: _, ...rest } = fd;
    const out = { freeDays: { ...s.freeDays, [today]: v ? { ...rest, name: v } : rest } };
    const log = s.logs[today];
    if (log) { const { name: __, ...l } = log; out.logs = { ...s.logs, [today]: v ? { ...l, name: v } : l }; }
    return out;
  }),
  cancelFree: today => setS(s => {
    if (!s.freeDays?.[today] || (!activePlan(s) && freeComplete(s, today))) return {};  // with no plan, a finished one just stays
    const freeDays = { ...s.freeDays }; delete freeDays[today];
    return { ...leaveFree(s, today), freeDays };
  }),
  addFreeEx: (today, ex) => setS(s => {
    const fd = s.freeDays?.[today]; if (!fd || fd.ex.some(e => e.name === ex.name)) return {};
    return { freeDays: { ...s.freeDays, [today]: { ex: fd.ex.concat([ex]) } } };
  }),
  patchFreeEx: (today, name, patch) => setS(s => {
    const fd = s.freeDays?.[today]; if (!fd) return {};
    return { freeDays: { ...s.freeDays, [today]: { ex: fd.ex.map(e => (e.name === name ? { ...e, ...patch } : e)) } } };
  }),
  removeFreeEx: (today, name) => setS(s => {
    const fd = s.freeDays?.[today]; if (!fd) return {};
    return { freeDays: { ...s.freeDays, [today]: { ex: fd.ex.filter(e => e.name !== name) } } };
  }),
  undoSkip: today => setS(s => (startedToday(s, today) ? {} : undoSkipPatch(s, today))),

  // ---------- plans ----------
  setActivePlan: id => setS(s => {
    const today = todayKey();
    const out = { activePlanId: id, activeStart: today, splitAnchor: { index: 0, date: today }, swap: null, restKept: keptRestDays(s, today) };
    // switching to a plan: today becomes that plan's workout, not the free workout you had open
    if (id && s.freeDays?.[today]) {
      const freeDays = { ...s.freeDays }; delete freeDays[today];
      Object.assign(out, leaveFree(s, today), { freeDays });
    }
    return out;
  }),
  addPlan: (name, type, ym) => {
    if (type === 'month') {
      const id = uid(); const m = ym || ymOf(todayKey());
      setS(s => ({ plans: s.plans.concat([{ id, name, type: 'month', months: { [m]: emptyMonth(m) } }]) }));
      return id;
    }
    const days = type === 'weekly'
      ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(l => ({ label: l, rest: false, ex: [] }))
      : ['Workout A', 'Workout B', 'Workout C'].map(l => ({ label: l, rest: false, ex: [] }));
    const id = uid();
    setS(s => ({ plans: s.plans.concat([{ id, name, type, days }]) }));
    return id;
  },
  patchPlan: (id, patch) => setS(s => ({ plans: s.plans.map(p => p.id === id ? { ...p, ...patch } : p) })),
  deletePlan: id => setS(s => ({
    plans: s.plans.filter(p => p.id !== id),
    activePlanId: s.activePlanId === id ? null : s.activePlanId
  })),
  patchDay: (id, di, patch, ym) => setS(s => ({
    plans: s.plans.map(p => {
      if (p.id !== id) return p;
      if (p.type === 'month') {
        const days = (p.months?.[ym] || emptyMonth(ym)).slice();
        days[di] = { ...days[di], ...patch };
        return { ...p, months: { ...p.months, [ym]: days } };
      }
      const days = p.days.slice();
      days[di] = { ...days[di], ...patch };
      return { ...p, days };
    })
  })),
  // month plans: fill month `to` (empty, or a copy of month `from`, day by day)
  setMonth: (id, to, from) => setS(s => ({
    plans: s.plans.map(p => {
      if (p.id !== id || p.type !== 'month') return p;
      const src = from ? p.months?.[from] : null;
      const days = emptyMonth(to).map((d, i) => {
        const x = src && (src[i] || src[src.length - 1]);
        return x ? { label: d.label, rest: x.rest, ex: x.ex.map(e => ({ ...e })) } : d;
      });
      return { ...p, months: { ...p.months, [to]: days } };
    })
  })),
  addDay: id => setS(s => ({
    plans: s.plans.map(p => {
      if (p.id !== id) return p;
      const label = p.type === 'fixed' ? 'Day ' + (p.days.length + 1) : 'Workout ' + String.fromCharCode(65 + p.days.length);
      return { ...p, days: p.days.concat([{ label, rest: false, ex: [] }]) };
    })
  })),
  removeDay: (id, di) => setS(s => ({
    plans: s.plans.map(p => {
      if (p.id !== id) return p;
      let days = p.days.filter((_, j) => j !== di);
      if (p.type === 'fixed') days = days.map((d, i) => (/^Day \d+$/.test(d.label) ? { ...d, label: 'Day ' + (i + 1) } : d));
      return { ...p, days };
    })
  })),
  deleteTemplate: id => setS(s => ({ savedWorkouts: s.savedWorkouts.filter(w => w.id !== id) })),
  setMuscle: (name, muscle) => setS(s => ({ customMuscles: { ...s.customMuscles, [name]: muscle } })),
  setExType: (name, patch) => setS(s => ({ exTypes: { ...(s.exTypes || {}), [name]: { ...(s.exTypes?.[name] || {}), ...patch } } })),
  saveWorkout: (name, ex) => setS(s => ({ savedWorkouts: s.savedWorkouts.concat([{ id: uid(), name, ex: ex.map(e => ({ ...e })) }]) })),

  // ---------- nutrition ----------
  addMeals: (date, items) => setS(s => ({
    meals: { ...s.meals, [date]: (s.meals[date] || []).concat(items.map(it => ({ id: uid(), ...it }))) }
  })),
  updateMeal: (date, id, patch) => setS(s => ({ meals: { ...s.meals, [date]: (s.meals[date] || []).map(m => m.id === id ? { ...m, ...patch } : m) } })),
  removeMeal: (date, id) => setS(s => ({ meals: { ...s.meals, [date]: (s.meals[date] || []).filter(m => m.id !== id) } })),
  setWater: (date, n) => setS(s => ({ water: { ...s.water, [date]: n } })),
  setGoals: goals => setS({ goals }),
  setGoalInputs: patch => setS(s => ({ goalInputs: { ...s.goalInputs, ...patch } })),

  // ---------- body ----------
  addWeight: (date, kg) => setS(s => ({
    weights: s.weights.filter(w => w.date !== date).concat([{ date, kg }]).sort((a, b) => (a.date < b.date ? -1 : 1))
  })),
  setSteps: (date, n) => setS(s => ({ steps: { ...s.steps, [date]: n } })),

  // ---------- settings / backup ----------
  setSettings: patch => setS(patch),
  exportData: () => { const s = getS(); return Object.fromEntries(DATA_KEYS.map(k => [k, s[k]])); },
  importData: obj => {
    if (!obj || typeof obj !== 'object' || !Array.isArray(obj.plans)) throw new Error('Not a GymLit backup');
    const base = initialData();
    setS(programsToMonths({ ...Object.fromEntries(DATA_KEYS.map(k => [k, obj[k] ?? base[k]])), onboarded: true }));
  },
  resetAll: () => setS(initialData())
}), {
  name: 'gymlit',
  version: 5,
  // v2: installs from before the first-run setup existed are already set up
  // v3: "Program" plans became month plans
  migrate: (p, v) => {
    let s = v < 2 ? { ...p, onboarded: true } : p;
    if (v < 3) s = programsToMonths(s);
    if (v < 4) s = extrasOffToday(s);
    if (v < 5 && s.muscleGoals && 'Chest' in s.muscleGoals) {   // Chest split into Upper / Lower chest
      const { Chest, ...rest } = s.muscleGoals;
      s = { ...s, muscleGoals: { ...rest, 'Lower chest': Chest, ...(rest['Upper chest'] ? {} : { 'Upper chest': Chest }) } };
    }
    return s;
  },
  storage: createJSONStorage(() => idbStorage),
  partialize: s => Object.fromEntries(DATA_KEYS.map(k => [k, s[k]]))
}));

export function downloadBackup() {
  const s = useData.getState();
  const blob = new Blob([JSON.stringify(s.exportData())], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `gymlit-backup-${todayKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  s.setSettings({ lastBackup: todayKey(), backupSnooze: null });
}

// ---------- UI / navigation (not persisted) ----------
// Every "deeper" view pushes a history entry so Android's back gesture closes it.
export const useUI = create((setS, getS) => ({
  tab: 'home',
  foodDay: null,       // Food tab: an earlier day being viewed (null = today), up to 30 days back
  workoutView: 'today',
  openEx: null,        // exercise name
  expandEx: null,      // exercise expanded inline on Today
  exFrom: null,        // 'workout' | 'progress'
  openPlan: null,      // plan id
  openDay: null,       // day index
  openMonth: null,     // month plans: the month being viewed ('YYYY-MM'); null = this month
  strengthOpen: false,
  sheetData: null,
  sheet: null,         // 'food' | 'weight' | 'plan' | 'copy' | 'save' | 'goals' | 'steps' | 'settings'
  calSel: null,        // selected date key in schedule
  musclesOpen: [],     // Home: muscle groups expanded to show each muscle
  askChat: [],         // Ask GymLit conversation (kept while the app is open)
  rest: { start: null, acc: 0 },

  lastNav: 'none',
  pillTab: null,       // tab pill target while a swipe settles
  nav: patch => {
    history.pushState({ gl: 1 }, '');
    const onlySheet = Object.keys(patch).every(k => k === 'sheet' || k === 'sheetData');
    setS(onlySheet ? patch : { ...patch, lastNav: 'push' });
  },
  back: () => history.back(),
  popOne: () => {
    const s = getS();
    if (s.sheet) setS({ sheet: null, sheetData: null });
    else if (s.openEx) setS({ openEx: null, lastNav: 'pop' });
    else if (s.openDay != null) setS({ openDay: null, lastNav: 'pop' });
    else if (s.openPlan) setS({ openPlan: null, lastNav: 'pop' });
    else if (s.strengthOpen) setS({ strengthOpen: false, lastNav: 'pop' });
    else if (s.tab !== 'home') setS({ tab: 'home', lastNav: 'tab-prev' });
  },
  setTab: (t, opts = {}) => {
    const s = getS();
    if (t === s.tab && !s.openEx && s.openDay == null && !s.openPlan && !s.strengthOpen) { window.scrollTo(0, 0); return; }
    if (s.tab === 'home' && t !== 'home') history.pushState({ gl: 1 }, '');
    const order = ['home', 'workout', 'nutrition', 'schedule', 'progress'];
    setS({ pillTab: null, lastNav: opts.instant ? 'none' : order.indexOf(t) > order.indexOf(s.tab) ? 'tab-next' : 'tab-prev', tab: t, expandEx: s.expandEx, openEx: null, openPlan: null, openDay: null, strengthOpen: false, sheet: null, calSel: null });
    window.scrollTo(0, 0);
  },

  // rest timer counts up; stored as timestamps so it stays right while the app is in the background
  restToggle: () => setS(s => s.rest.start
    ? { rest: { start: null, acc: s.rest.acc + (Date.now() - s.rest.start) / 1000 } }
    : { rest: { start: Date.now(), acc: s.rest.acc } }),
  restReset: () => setS({ rest: { start: null, acc: 0 } }),
  restRestart: () => setS({ rest: { start: Date.now(), acc: 0 } })
}));

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => useUI.getState().popOne());
}
