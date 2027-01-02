import { useRef, useState } from 'react';
import { ArrowUp, Info, Download, Upload, X, Eye, EyeOff, Minus, Plus, SkipForward } from 'lucide-react';
import { useData, useUI, downloadBackup, undoSkipPatch } from '../store';
import { Sheet, Pills, Seg } from '../ui';
import { calcGoals, fmt, dayInfo, startedToday, planSkip, skipText, ymOf, addMonths } from '../logic';
import { muscleOf, muscleList, goalFor, GROUPS, PARTS } from '../muscles';
import { LIB, monthName } from '../data';
import { fromKey, DOW_SHORT, todayKey } from '../dates';
import { Glasses, foodDayOf } from './Nutrition';
import { ExOptions } from './Workout';
import { exercisePicks, canonicalName, typeOf, fieldsOf, fmtSet, tidyTime } from '../exTypes';
import { histLogs } from '../logic';
import { fmtShort } from '../dates';
import { syncSteps, connectGoogle } from '../googleSteps';
import { recordAiUsage, aiCredit, fmtUsd } from '../aiCost';
import { AiLowNote } from '../ui';

export default function Sheets({ today: realToday }) {
  const sheet = useUI(s => s.sheet);
  const fd = useUI(s => s.foodDay);
  if (!sheet) return null;
  // food, meal and water sheets act on the day the Food tab is showing
  const today = ['food', 'meal', 'water'].includes(sheet) ? foodDayOf(fd, realToday) : realToday;
  const C = { water: WaterSheet, meal: MealSheet, food: FoodSheet, weight: WeightSheet, steps: StepsSheet, plan: NewPlanSheet, copy: CopySheet, save: SaveSheet, goals: GoalsSheet, settings: SettingsSheet, musclegoal: MuscleGoalSheet, dayoptions: DayOptionsSheet, workoutpreview: WorkoutPreviewSheet, freeadd: FreeAddSheet, ask: AskSheet, daylog: DayLogSheet }[sheet];
  return C ? <C today={today} /> : null;
}

const close = () => history.back();

/* ---------- Add food (AI or manual) ---------- */
function FoodSheet({ today }) {
  const s = useData();
  const [meal, setMeal] = useState(() => { const h = new Date().getHours(); return h < 11 ? 'BREAKFAST' : h < 16 ? 'LUNCH' : h < 21 ? 'DINNER' : 'SNACKS'; });
  const [mode, setMode] = useState(s.aiKey || useUI.getState().sheetData?.photo ? 'ai' : 'manual');
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [m, setM] = useState({ name: '', qty: '', kcal: '', protein: '', carbs: '', fat: '' });
  const [photo, setPhoto] = useState(() => useUI.getState().sheetData?.photo || null);

  const addAI = async () => {
    const t = text.trim();
    if ((!t && !photo) || loading) return;
    if (!s.aiKey) { setErr('Add your AI passcode in Settings first.'); return; }
    if (!navigator.onLine) { setErr("You're offline — use Manual for now."); return; }
    setLoading(true); setErr('');
    try {
      const r = await fetch('/api/parse-meal', { method: 'POST', headers: { 'content-type': 'application/json', 'x-app-key': s.aiKey }, body: JSON.stringify(photo ? { text: t, image: photo } : { text: t }) });
      const data = await r.json().catch(() => ({}));
      recordAiUsage(data.usage);
      if (r.status === 401) throw new Error('Wrong AI passcode — check Settings.');
      if (r.status === 413) throw new Error('That photo is too big — try another.');
      if (r.status === 504) throw new Error('The AI took too long — try again.');
      if (!r.ok || !Array.isArray(data.items) || !data.items.length) throw new Error(data.error || `Something went wrong (error ${r.status}) — try again.`);
      s.addMeals(today, data.items.map(it => ({
        meal, name: String(it.name || 'Food'), qty: String(it.qty || '1 serving'),
        kcal: Math.max(0, Math.round(+it.kcal || 0)), protein: Math.max(0, +it.protein || 0),
        carbs: Math.max(0, +it.carbs || 0), fat: Math.max(0, +it.fat || 0)
      })));
      close();
    } catch (e) {
      setErr(e instanceof TypeError ? "Couldn't reach the server — check your connection." : (e.message || 'Something went wrong — try again.'));
      setLoading(false);
    }
  };
  const addManual = () => {
    if (!m.name.trim() || !(+m.kcal >= 0) || m.kcal === '') { setErr('Name and kcal are needed.'); return; }
    s.addMeals(today, [{ meal, name: m.name.trim(), qty: m.qty.trim() || '1 serving', kcal: Math.round(+m.kcal), protein: +m.protein || 0, carbs: +m.carbs || 0, fat: +m.fat || 0 }]);
    close();
  };

  return (
    <Sheet title="Add food">
      <AiLowNote />
      {today !== todayKey() && <div className="eyebrow" style={{ marginTop: -8, color: 'var(--lime)' }}>Adding to {DOW_SHORT[fromKey(today).getDay()]} {fromKey(today).getDate()}</div>}
      <div style={{ display: 'flex', gap: 6 }}>
        {['BREAKFAST', 'LUNCH', 'DINNER', 'SNACKS'].map(x => (
          <button key={x} className={'pill-opt' + (meal === x ? ' on' : '')} style={{ flex: 1, padding: '8px 0', fontSize: 10, textAlign: 'center', borderRadius: 10 }} onClick={() => setMeal(x)}>{x === 'SNACKS' ? 'SNACK' : x}</button>
        ))}
      </div>
      <Seg options={[['ai', 'AI'], ['manual', 'Manual']]} value={mode} onChange={v => { setMode(v); setErr(''); }} />
      {mode === 'ai' ? <>
        {photo && <div className="photoprev">
          <img src={photo} alt="Your meal" />
          <button className="xbtn" aria-label="Remove photo" onClick={() => setPhoto(null)}><X size={14} /></button>
        </div>}
        <input className="field" autoFocus={!photo} placeholder={photo ? 'Add details (optional) — e.g. about 200 g rice' : 'Describe your meal — e.g. 3 boiled eggs'} value={text}
          onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addAI(); }} />
        {err && <div className="err">{err}</div>}
        <button className="btn" disabled={loading || (!text.trim() && !photo)} onClick={addAI}>{loading ? (photo ? 'Looking at your photo…' : 'Adding…') : 'Add food'}</button>
        {photo && !loading && <div className="note">Photo estimates are rough — tap a food afterwards to fix the amount.</div>}
      </> : <>
        <input className="field" placeholder="Food name" value={m.name} onChange={e => setM({ ...m, name: e.target.value })} />
        <div className="btnrow">
          <input className="field" placeholder="Amount (e.g. 200 g)" value={m.qty} onChange={e => setM({ ...m, qty: e.target.value })} />
          <input className="field" inputMode="numeric" placeholder="kcal" value={m.kcal} onChange={e => setM({ ...m, kcal: e.target.value })} style={{ width: 110, flexShrink: 0 }} />
        </div>
        <div className="btnrow">
          {['protein', 'carbs', 'fat'].map(k => <input key={k} className="field" inputMode="decimal" placeholder={k + ' g'} value={m[k]} onChange={e => setM({ ...m, [k]: e.target.value.replace(',', '.') })} />)}
        </div>
        {err && <div className="err">{err}</div>}
        <button className="btn" onClick={addManual}>Add food</button>
      </>}
    </Sheet>
  );
}

/* ---------- Water / edit meal ---------- */
function WaterSheet({ today }) {
  const water = useData(s => s.water[today] || 0);
  const goal = useData(s => s.waterGoal);
  return (
    <Sheet title="Water">
      <div className="small"><span style={{ color: '#f2f3f5', fontWeight: 700 }}>{water}</span> / {goal} glasses — tap a glass to set your count.</div>
      <Glasses today={today} />
      <button className="btn" onClick={close}>Done</button>
    </Sheet>
  );
}

function MealSheet({ today }) {
  const s = useData();
  const id = useUI(x => x.sheetData);
  const item = (s.meals[today] || []).find(m => m.id === id);
  const [m, setM] = useState(() => item ? { ...item, kcal: String(item.kcal), protein: String(Math.round(item.protein || 0)), carbs: String(Math.round(item.carbs || 0)), fat: String(Math.round(item.fat || 0)) } : null);
  if (!item || !m) return null;
  const save = () => {
    if (!m.name.trim()) return;
    s.updateMeal(today, id, { meal: m.meal, name: m.name.trim(), qty: m.qty.trim() || '1 serving', kcal: Math.max(0, Math.round(+m.kcal || 0)), protein: +m.protein || 0, carbs: +m.carbs || 0, fat: +m.fat || 0 });
    close();
  };
  const F = (k, ph, mode) => (
    <div style={{ flex: 1, minWidth: 0 }}>
      <span className="fieldlabel">{ph}</span>
      <input className="field" inputMode={mode} value={m[k]} onChange={e => setM({ ...m, [k]: e.target.value.replace(',', '.') })} />
    </div>
  );
  return (
    <Sheet title="Edit food">
      <div style={{ display: 'flex', gap: 6 }}>
        {['BREAKFAST', 'LUNCH', 'DINNER', 'SNACKS'].map(x => (
          <button key={x} className={'pill-opt' + (m.meal === x ? ' on' : '')} style={{ flex: 1, padding: '8px 0', fontSize: 10, textAlign: 'center', borderRadius: 10 }} onClick={() => setM({ ...m, meal: x })}>{x === 'SNACKS' ? 'SNACK' : x}</button>
        ))}
      </div>
      <div className="btnrow">{F('name', 'NAME', 'text')}</div>
      <div className="btnrow">{F('qty', 'AMOUNT', 'text')}{F('kcal', 'KCAL', 'numeric')}</div>
      <div className="btnrow">{F('protein', 'PROTEIN G', 'decimal')}{F('carbs', 'CARBS G', 'decimal')}{F('fat', 'FAT G', 'decimal')}</div>
      <button className="btn" onClick={save}>Save</button>
      <button className="btn2 danger" style={{ flex: 'none' }} onClick={() => { s.removeMeal(today, id); close(); }}>Remove</button>
    </Sheet>
  );
}

/* ---------- Weight / steps ---------- */
function WeightSheet({ today }) {
  const s = useData();
  const [v, setV] = useState('');
  const [err, setErr] = useState('');
  const save = () => {
    const w = parseFloat(v.replace(',', '.'));
    if (!w || w < 20 || w > 400) { setErr('Enter a weight between 20 and 400 kg.'); return; }
    s.addWeight(today, Math.round(w * 10) / 10); close();
  };
  return (
    <Sheet title="Log weight">
      <input className="field" autoFocus inputMode="decimal" placeholder="Weight in kg" value={v} onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') save(); }} />
      {err && <div className="err">{err}</div>}
      <button className="btn" onClick={save}>Log weight</button>
    </Sheet>
  );
}

function StepsSheet({ today }) {
  const s = useData();
  const [v, setV] = useState(s.steps[today] ? String(s.steps[today]) : '');
  const [busy, setBusy] = useState(false);
  const save = () => { const n = parseInt(v.replace(/\D/g, ''), 10); if (n >= 0) { s.setSteps(today, n); close(); } };
  const sync = async () => { setBusy(true); const r = await syncSteps({ force: true }); setBusy(false); if (r.ok) setV(String(useData.getState().steps[today] || 0)); };
  return (
    <Sheet title="Today's steps">
      {s.googleRefresh ? <>
        <div className="flex" style={{ gap: 10 }}>
          <span className="cond" style={{ fontSize: 44, color: 'var(--lime)', lineHeight: 1 }}>{fmt(s.steps[today] || 0)}</span>
          <span className="note">from Google Health{s.stepsSyncedAt ? ` · synced ${new Date(s.stepsSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}</span>
        </div>
        {s.googleError && <div className="err">{s.googleError}</div>}
        <button className="btn" disabled={busy} onClick={sync}>{busy ? 'SYNCING…' : 'SYNC NOW'}</button>
        <div className="note">Or type a number — it's replaced by Google Health on the next sync.</div>
      </> : <div className="note">Type today's total, or connect Google Health in Settings to fill this in automatically.</div>}
      <input className="field" inputMode="numeric" placeholder="Steps" value={v} onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') save(); }} />
      <button className={s.googleRefresh ? 'btn2 outline' : 'btn'} style={s.googleRefresh ? { flex: 'none' } : undefined} onClick={save}>Save steps</button>
    </Sheet>
  );
}

/* ---------- Plans ---------- */
function NewPlanSheet() {
  const s = useData();
  const [name, setName] = useState('');
  const [nameErr, setNameErr] = useState(false);
  const [type, setType] = useState('split');
  const thisYm = ymOf(todayKey());
  const [ym, setYm] = useState(thisYm);
  const types = [
    ['split', 'Cycle', 'Workouts in order, e.g. Push → Pull → Legs. The next one comes up whenever you train — great if your gym days vary.'],
    ['weekly', 'Same days every week', 'Monday is always Monday — e.g. Mon Upper, Tue Lower. Best for a fixed weekly routine.'],
    ['month', 'Month', 'Every day of a month with its date (Day 1 = the 1st). Fill the days you train; copy it to next month when it ends.']
  ];
  const free = type === 'none';
  const create = () => {
    if (free) {
      s.setActivePlan(null);
      useUI.setState({ sheet: null, workoutView: 'today', openPlan: null, openDay: null, openMonth: null });
      return;
    }
    if (!name.trim()) { setNameErr(true); return; }
    const id = s.addPlan(name.trim(), type, ym);
    useUI.setState({ sheet: null, openPlan: id, openDay: null, openMonth: type === 'month' ? ym : null });
  };
  return (
    <Sheet title="New plan">
      {!free && <input className="field" autoFocus placeholder="Plan name, e.g. My PPL" value={name} onChange={e => { setName(e.target.value); setNameErr(false); }} onKeyDown={e => { if (e.key === 'Enter') create(); }} style={nameErr ? { borderColor: '#ff9a6a' } : undefined} />}
      {nameErr && <div className="note" style={{ color: '#ff9a6a', marginTop: -6 }}>Give your plan a name first.</div>}
      <span className="fieldlabel" style={{ marginBottom: -6 }}>HOW SHOULD IT WORK?</span>
      {types.map(([t, label, desc]) => (
        <button key={t} onClick={() => setType(t)} style={{
          padding: '13px 14px', borderRadius: 12, transition: 'all .15s',
          background: type === t ? 'rgb(var(--accent-rgb) / 0.12)' : '#0a0b0d',
          border: '1px solid ' + (type === t ? 'rgb(var(--accent-rgb) / 0.5)' : 'rgba(255,255,255,0.08)')
        }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: type === t ? 'var(--lime)' : '#f2f3f5' }}>{label}</div>
          <div className="small" style={{ marginTop: 3, lineHeight: 1.4 }}>{desc}</div>
        </button>
      ))}
      {type === 'month' && (
        <div className="flex" style={{ gap: 8 }}>
          {[thisYm, addMonths(thisYm, 1)].map(m => (
            <button key={m} className={'pill-opt' + (ym === m ? ' on' : '')} style={{ flex: 1, padding: '10px 0', borderRadius: 10, textAlign: 'center' }} onClick={() => setYm(m)}>{monthName(m)}</button>
          ))}
        </div>
      )}
      {free && s.activePlanId && <div className="note">Your plans stay saved; you can put one back in use any time.</div>}
      <button className="btn" onClick={create}>{free ? 'Train without a plan' : 'Create plan'}</button>
    </Sheet>
  );
}

function CopySheet() {
  const s = useData();
  const { openPlan, openDay } = useUI.getState();
  const days = s.plans.flatMap(p => (p.days || []).map((d, di) => ({ p, d, di })))
    .filter(x => x.d.ex.length && !(x.p.id === openPlan && x.di === openDay));
  const copy = ex => { s.patchDay(openPlan, openDay, { ex: ex.map(e => ({ ...e })), rest: false }); close(); };
  const Row = ({ title, sub, onClick, onDelete }) => (
    <div className="flex" style={{ gap: 10, borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
      <button style={{ flex: 1, padding: '12px 0' }} onClick={onClick}>
        <div style={{ fontSize: 14, fontWeight: 600 }}>{title}</div>
        <div className="small" style={{ marginTop: 2 }}>{sub}</div>
      </button>
      {onDelete && <button className="xbtn" style={{ margin: 0, padding: 8 }} onClick={onDelete} aria-label="Delete template"><X size={15} /></button>}
    </div>
  );
  return (
    <Sheet title="Copy exercises from…">
      <div className="note" style={{ marginTop: -6 }}>This replaces the exercises in the current day.</div>
      <div>
        <span className="fieldlabel">YOUR TEMPLATES</span>
        {!s.savedWorkouts.length && <div className="note" style={{ paddingBottom: 8 }}>None yet — use “Save as template” on any day to reuse it later.</div>}
        {s.savedWorkouts.map(sw => <Row key={sw.id} title={sw.name} sub={`${sw.ex.length} exercises`} onClick={() => copy(sw.ex)}
          onDelete={() => { if (confirm(`Delete template "${sw.name}"?`)) s.deleteTemplate(sw.id); }} />)}
      </div>
      {days.length > 0 && <div>
        <span className="fieldlabel">FROM YOUR PLANS</span>
        {days.map(x => <Row key={x.p.id + x.di} title={x.d.label} sub={`${x.p.name} · ${x.d.ex.length} exercises`} onClick={() => copy(x.d.ex)} />)}
      </div>}
    </Sheet>
  );
}

function SaveSheet() {
  const s = useData();
  const { openPlan, openDay, sheetData } = useUI.getState();
  // a plan day, or a free workout handed over in sheetData
  const day = sheetData?.ex ? { label: sheetData.label, ex: sheetData.ex } : s.plans.find(p => p.id === openPlan)?.days?.[openDay];
  const [name, setName] = useState(day?.label || '');
  if (!day) return null;
  const save = () => { if (!name.trim()) return; s.saveWorkout(name.trim(), day.ex); close(); };
  return (
    <Sheet title="Save as template">
      <div className="small">Saves the {day.ex.length} exercises from {day.label} so you can copy them into any plan later.</div>
      <input className="field" autoFocus placeholder="Template name" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') save(); }} />
      <button className="btn" onClick={save}>Save</button>
    </Sheet>
  );
}

/* ---------- Nutrition goals ---------- */
function GoalsSheet() {
  const s = useData();
  const [gi, setGi] = useState(s.goalInputs);
  const set = p => setGi(g => ({ ...g, ...p }));
  const [info, setInfo] = useState(false);
  const [c, setC] = useState({ kcal: String(s.goals.kcal), protein: String(s.goals.protein), carbs: String(s.goals.carbs), fat: String(s.goals.fat) });
  const p = calcGoals(gi);
  const apply = () => {
    s.setGoalInputs(gi);
    s.setGoals(gi.mode === 'auto'
      ? { kcal: p.kcal, protein: p.protein, carbs: p.carbs, fat: p.fat }
      : { kcal: parseInt(c.kcal, 10) || s.goals.kcal, protein: parseInt(c.protein, 10) || s.goals.protein, carbs: parseInt(c.carbs, 10) || s.goals.carbs, fat: parseInt(c.fat, 10) || s.goals.fat });
    close();
  };
  const Field = ({ label, k, val, onChange }) => (
    <div style={{ flex: 1, minWidth: 0 }}>
      <span className="fieldlabel">{label}</span>
      <input className="field" inputMode="decimal" value={val} onChange={onChange} style={{ textAlign: 'center', padding: '11px 4px' }} />
    </div>
  );
  return (
    <Sheet title="Nutrition goals">
      <Seg options={[['auto', 'Calculate for me'], ['custom', 'Set my own']]} value={gi.mode} onChange={v => set({ mode: v })} />
      {gi.mode === 'auto' ? <>
        <div className="btnrow">
          {Field({ label: 'AGE', val: gi.age, onChange: e => set({ age: e.target.value }) })}
          {Field({ label: 'HEIGHT (CM)', val: gi.height, onChange: e => set({ height: e.target.value }) })}
          {Field({ label: 'WEIGHT (KG)', val: gi.weight, onChange: e => set({ weight: e.target.value }) })}
        </div>
        <div><span className="fieldlabel">SEX</span><Pills options={[['male', 'MALE'], ['female', 'FEMALE']]} value={gi.sex} onChange={v => set({ sex: v })} /></div>
        <div><span className="fieldlabel">ACTIVITY LEVEL</span><Pills options={[['sedentary', 'SEDENTARY'], ['light', 'LIGHTLY ACTIVE'], ['moderate', 'MODERATELY ACTIVE'], ['very', 'VERY ACTIVE']]} value={gi.activity} onChange={v => set({ activity: v })} /></div>
        <div><span className="fieldlabel">FITNESS GOAL</span><Pills options={[['lose', 'LOSE WEIGHT'], ['maintain', 'MAINTAIN'], ['gain', 'GAIN MUSCLE']]} value={gi.aim} onChange={v => set({ aim: v })} /></div>
        <div style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: '12px 14px' }}>
          <div className="between">
            <span className="small">BMR {fmt(p.bmr)} → TDEE {fmt(p.tdee)} kcal</span>
            <button onClick={() => setInfo(x => !x)} aria-label="What is this?" style={{ color: info ? 'var(--lime)' : '#969799' }}><Info size={15} /></button>
          </div>
          {info && <div className="note" style={{ marginTop: 8 }}>
            <b>BMR</b> is what your body burns at complete rest. <b>TDEE</b> adds your daily activity — it's roughly what you burn in a normal day. Your target is TDEE minus 500 to lose, plus 400 to gain.
          </div>}
          <div className="flex" style={{ gap: 0, marginTop: 10, justifyContent: 'space-between' }}>
            {[['KCAL', fmt(p.kcal)], ['PROTEIN', p.protein + 'g'], ['CARBS', p.carbs + 'g'], ['FAT', p.fat + 'g']].map(([l, v]) => (
              <div key={l} style={{ textAlign: 'center' }}><div style={{ fontSize: 16, fontWeight: 800 }}>{v}</div><div className="colhead" style={{ marginTop: 2 }}>{l}</div></div>
            ))}
          </div>
        </div>
      </> : <>
        <div className="btnrow">
          {Field({ label: 'KCAL', val: c.kcal, onChange: e => setC({ ...c, kcal: e.target.value }) })}
          {Field({ label: 'PROTEIN (G)', val: c.protein, onChange: e => setC({ ...c, protein: e.target.value }) })}
        </div>
        <div className="btnrow">
          {Field({ label: 'CARBS (G)', val: c.carbs, onChange: e => setC({ ...c, carbs: e.target.value }) })}
          {Field({ label: 'FAT (G)', val: c.fat, onChange: e => setC({ ...c, fat: e.target.value }) })}
        </div>
      </>}
      <button className="btn" onClick={apply}>Apply goals</button>
    </Sheet>
  );
}

/* ---------- Settings & backup ---------- */
function SettingsSheet({ today }) {
  const s = useData();
  const fileRef = useRef(null);
  const [msg, setMsg] = useState('');
  const [showKey, setShowKey] = useState(false);
  const doExport = () => { downloadBackup(); setMsg('Backup downloaded.'); };
  const doImport = async e => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const obj = JSON.parse(await f.text());
      if (!confirm('Replace everything in the app with this backup?')) return;
      s.importData(obj);
      setMsg('Backup restored.');
    } catch { setMsg("That file isn't a GymLit backup."); }
    e.target.value = '';
  };
  const num = (k, v) => { const n = parseFloat(v); if (n > 0) s.setSettings({ [k]: n }); };
  return (
    <Sheet title="Settings">
      <div><span className="fieldlabel">YOUR NAME</span><input className="field" value={s.name} onChange={e => s.setSettings({ name: e.target.value })} /></div>
      <div className="btnrow">
        <div style={{ flex: 1 }}><span className="fieldlabel">WEIGHT GOAL (KG)</span><input className="field" inputMode="decimal" defaultValue={s.weightGoal} onBlur={e => num('weightGoal', e.target.value)} /></div>
        <div style={{ flex: 1 }}><span className="fieldlabel">DAILY STEPS GOAL</span><input className="field" inputMode="numeric" defaultValue={s.stepGoal} onBlur={e => num('stepGoal', e.target.value)} /></div>
      </div>
      <div>
        <span className="fieldlabel">AI PASSCODE</span>
        <div style={{ position: 'relative' }}>
          <input className="field" type={showKey ? 'text' : 'password'} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="AI passcode" value={s.aiKey} onChange={e => s.setSettings({ aiKey: e.target.value.trim() })} style={{ paddingRight: 52, width: '100%' }} />
          <button type="button" onClick={() => setShowKey(x => !x)} aria-label={showKey ? 'Hide passcode' : 'Show passcode'}
            style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', color: showKey ? 'var(--lime)' : '#969799' }}>
            {showKey ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div>
        <div className="note" style={{ marginTop: 6 }}>Unlocks AI meal logging and Ask GymLit. Your data stays on this phone — only what the AI needs for that request is sent (a meal, a photo, or a summary of your logs when you ask), and it isn't kept.</div>
      </div>
      <AiBalanceField />
      <AppearanceSection />
      <GoogleSection />
      <div className="hair" style={{ paddingTop: 14 }}>
        <span className="fieldlabel">BACKUP</span>
        <div className="note" style={{ marginBottom: 10 }}>Everything is stored only on this phone. Download a backup now and then, so you never lose your history.</div>
        <div className="btnrow">
          <button className="btn2 tint flex" style={{ justifyContent: 'center', gap: 6 }} onClick={doExport}><Download size={14} />Download backup</button>
          <button className="btn2 outline flex" style={{ justifyContent: 'center', gap: 6 }} onClick={() => fileRef.current?.click()}><Upload size={14} />Restore</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={doImport} />
        </div>
        {msg && <div className="small" style={{ marginTop: 8, color: 'var(--lime)' }}>{msg}</div>}
      </div>
      <button className="btn2 danger" style={{ flex: 'none' }} onClick={() => {
        if (confirm('Erase ALL data in GymLit? This cannot be undone.')) { s.resetAll(); close(); }
      }}>Erase all data</button>
    </Sheet>
  );
}

const ACCENT_OPTS = [['mint', 'Mint', '#00fc93'], ['lime', 'Lime', '#d4ff3a']];
function AppearanceSection() {
  const s = useData();
  const cur = s.accent || 'mint';
  return (
    <div className="hair" style={{ paddingTop: 14 }}>
      <span className="fieldlabel">APPEARANCE · COLOUR</span>
      <div className="flex" style={{ gap: 10, marginTop: 8 }}>
        {ACCENT_OPTS.map(([k, label, hex]) => (
          <button key={k} onClick={() => s.setSettings({ accent: k })} aria-pressed={cur === k}
            style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 14, background: '#0a0b0d', border: '1.5px solid ' + (cur === k ? hex : '#2c2d2f') }}>
            <span style={{ width: 22, height: 22, borderRadius: '50%', background: hex, flex: 'none' }} />
            <span style={{ fontWeight: 700, fontSize: 14, color: cur === k ? '#f2f3f5' : '#969799' }}>{label}</span>
            {cur === k && <span style={{ marginLeft: 'auto', color: hex, fontWeight: 900 }}>✓</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

function GoogleSection() {
  const s = useData();
  const [busy, setBusy] = useState(false);
  const connected = !!s.googleRefresh;
  return (
    <div className="hair" style={{ paddingTop: 14 }}>
      <span className="fieldlabel">GOOGLE HEALTH · STEPS</span>
      {connected
        ? <div className="note" style={{ marginBottom: 10 }}><b style={{ color: 'var(--lime)' }}>Connected.</b> Steps update by themselves whenever you open the app (and every few minutes while it's open){s.stepsSyncedAt ? ` · last sync ${new Date(s.stepsSyncedAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}.</div>
        : <div className="note" style={{ marginBottom: 10 }}>Fill in your daily steps automatically from the Google Health app. Needs your AI passcode above.</div>}
      {s.googleError && <div className="err" style={{ marginBottom: 10 }}>{s.googleError}</div>}
      <div className="btnrow">
        {connected && <button className="btn2 solid" disabled={busy} onClick={async () => { setBusy(true); await syncSteps({ force: true }); setBusy(false); }}>{busy ? 'SYNCING…' : 'SYNC NOW'}</button>}
        <button className={'btn2 ' + (connected ? 'outline' : 'solid')} disabled={!s.aiKey} onClick={connectGoogle}>{connected ? 'Reconnect' : 'Connect Google Health'}</button>
        {connected && <button className="btn2 danger" onClick={() => s.setSettings({ googleRefresh: '', stepsSyncedAt: null, googleError: '' })}>Disconnect</button>}
      </div>
    </div>
  );
}

/* ---------- Weekly sets goal per muscle group ---------- */
/** Plain words for gym names, shown under each muscle in Goals. */
const PLAIN = {
  Lats: 'sides of your back (pull-ups, rows)', 'Upper back': 'middle of your back', Traps: 'top of your back and neck',
  'Front delts': 'front of your shoulders', 'Side delts': 'outside of your shoulders', 'Rear delts': 'back of your shoulders',
  'Upper chest': 'top part of your chest', 'Lower chest': 'main part of your chest', Quads: 'front of your thighs',
  Hamstrings: 'back of your thighs', Glutes: 'your bum', Calves: 'lower legs', Core: 'abs and lower back', Forearms: 'grip and lower arms'
};

function MuscleGoalSheet() {
  const s = useData();
  const setOne = (p, n) => s.setSettings({ muscleGoals: { ...(s.muscleGoals || {}), [p]: Math.max(0, Math.min(40, n)) } });
  const setAll = n => s.setSettings({ muscleGoal: n, muscleGoals: {} });
  const b = { width: 34, height: 34, borderRadius: 10, background: '#1b1c1e', border: '1px solid #2c2d2f', color: '#f2f3f5', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' };
  const base = s.muscleGoal || 10;
  return (
    <Sheet title="Weekly sets goals">
      <div className="note">How many sets each muscle should get per week. To build muscle most people aim for 10–20; to just stay fit, 6–10 is plenty. Turn a muscle OFF to stop counting it — front shoulders, forearms and traps already get work from presses, pulls and rows.</div>
      <div>
        <span className="fieldlabel">SET ALL MAIN MUSCLES TO</span>
        <div className="flex" style={{ gap: 6 }}>
          {[8, 10, 12, 15, 20].map(n => (
            <button key={n} className={'pill-opt' + (!Object.keys(s.muscleGoals || {}).length && base === n ? ' on' : '')} style={{ flex: 1, padding: '9px 0', textAlign: 'center', borderRadius: 10 }} onClick={() => setAll(n)}>{n}</button>
          ))}
        </div>
      </div>
      {GROUPS.map(([group, parts]) => (
        <div key={group}>
          <span className="fieldlabel">{group.toUpperCase()}</span>
          {parts.map(p => {
            const v = goalFor(s, p);
            return (
              <div key={p} className="flex" style={{ gap: 10, padding: '4px 0' }}>
                <span className="grow" style={{ fontSize: 15, fontWeight: 700, color: v ? '#f2f3f5' : '#6a6b6d' }}>{p}{PLAIN[p] && <span style={{ display: 'block', fontSize: 11.5, fontWeight: 500, color: '#6a6b6d', marginTop: 1 }}>{PLAIN[p]}</span>}</span>
                <button style={b} onClick={() => setOne(p, v - 1)} aria-label={`Lower ${p} goal`} disabled={v <= 0}><Minus size={15} /></button>
                <span className="cond" style={{ width: 44, textAlign: 'center', fontSize: v ? 26 : 16, lineHeight: 1, color: v ? 'var(--lime)' : '#6a6b6d' }}>{v || 'OFF'}</span>
                <button style={b} onClick={() => setOne(p, v + 1)} aria-label={`Raise ${p} goal`} disabled={v >= 40}><Plus size={15} /></button>
              </div>
            );
          })}
        </div>
      ))}
      <button className="btn" onClick={close}>Done</button>
    </Sheet>
  );
}

/* ---------- Day editor: rarely used actions ---------- */
function DayOptionsSheet() {
  const s = useData();
  const { openPlan, openDay } = useUI.getState();
  const day = s.plans.find(p => p.id === openPlan)?.days?.[openDay];
  if (!day) return null;
  // swap to the chosen sheet in place, so closing it returns straight to the day
  const go = sheet => useUI.setState({ sheet });
  const Row = ({ title, sub, onClick }) => (
    <button onClick={onClick} style={{ width: '100%', textAlign: 'left', padding: '14px 16px', borderRadius: 14, background: '#1b1c1e', border: '1px solid #28292b' }}>
      <div style={{ fontSize: 15, fontWeight: 700 }}>{title}</div>
      <div className="small" style={{ marginTop: 3, lineHeight: 1.4 }}>{sub}</div>
    </button>
  );
  return (
    <Sheet title="More options">
      <Row title="Copy exercises from…" sub="Replace this day's exercises with another day's or a saved template." onClick={() => go('copy')} />
      {day.ex.length > 0 && <Row title="Save as template" sub={`Keep these ${day.ex.length} exercises to reuse in another plan later.`} onClick={() => go('save')} />}
    </Sheet>
  );
}

/* ---------- A later workout, opened from the Home carousel ---------- */
function WorkoutPreviewSheet({ today }) {
  const s = useData();
  const key = useUI.getState().sheetData?.key;
  const base = { ...s, ...undoSkipPatch(s, today) };   // choices come from the original plan
  const info = key ? dayInfo(base, key, today) : null;
  const todayInfo = dayInfo(base, today, today);
  if (!info || info.kind !== 'train') return null;
  const d = fromKey(key);
  const when = key === today ? 'PLANNED FOR TODAY' : `${DOW_SHORT[d.getDay()]} ${d.getDate()}`;
  const canSwap = todayInfo.kind === 'train' && !startedToday(s, today) && dayInfo(s, today, today).index !== info.index;
  const swap = () => { s.skipTo(today, key); if (navigator.vibrate) navigator.vibrate(15); close(); };
  return (
    <Sheet title={info.day.label}>
      <div className="eyebrow" style={{ marginTop: -8 }}>{when} · {muscleList(s, info.day.ex).join(' · ')}</div>
      <div className="card" style={{ padding: '2px 16px' }}>
        {info.day.ex.map((e, i) => (
          <div key={e.name} className="flex" style={{ gap: 14, padding: '12px 0', borderBottom: i < info.day.ex.length - 1 ? '1px solid #242527' : 0 }}>
            <span className="cond" style={{ width: 22, fontSize: 15, color: '#6a6b6d' }}>{String(i + 1).padStart(2, '0')}</span>
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="ellipsis" style={{ fontSize: 15, fontWeight: 700 }}>{e.name}</div>
              <div className="small" style={{ marginTop: 2 }}>{muscleOf(s, e.name) || ''}</div>
            </div>
            <span className="cond" style={{ fontSize: 17, color: '#c5c6c8' }}>{e.sets} sets</span>
          </div>
        ))}
        {!info.day.ex.length && <div className="empty">No exercises on this day yet.</div>}
      </div>
      {canSwap && <>
        <button className="btn" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }} onClick={swap}><SkipForward size={16} />DO {info.day.label.toUpperCase()} TODAY</button>
        <div className="note" style={{ textAlign: 'center', marginTop: -4 }}>{key === today ? 'Back to your plan.' : skipText(planSkip(base, today, key), todayInfo.day.label)}</div>
      </>}
    </Sheet>
  );
}

/* ---------- Free workout: add exercises ---------- */
function FreeAddSheet({ today }) {
  const s = useData();
  const ex = s.freeDays?.[today]?.ex || [];
  const [q, setQ] = useState('');
  const [flash, setFlash] = useState('');
  const loggedFor = name => (s.logs[today]?.sets?.[name] || []).some(x => x.done || ['w', 'r', 't', 't2', 'm'].some(k => String(x[k] ?? '').trim()));
  const add = name => {
    const n = canonicalName(s, name, LIB); if (!n) return;
    if (ex.some(e => e.name.toLowerCase() === n.toLowerCase())) { setFlash(`${n} is already in`); return; }
    s.addFreeEx(today, { name: n, sets: '3' });
    setFlash(`✓ Added ${n}`); setQ('');
  };
  const list = exercisePicks(s, q, LIB, muscleOf, 5, ex.map(e => e.name));
  const exact = q.trim() && list.some(([n]) => n.toLowerCase() === q.trim().toLowerCase());
  return (
    <Sheet title="Add exercise">
      <input className="field" placeholder="Search, or type a new exercise" value={q} onChange={e => { setQ(e.target.value); setFlash(''); }} onKeyDown={e => { if (e.key === 'Enter') add(q); }} />
      <div className="small" style={{ minHeight: 16, color: flash.startsWith('✓') ? 'var(--lime)' : '#969799' }}>{flash || 'Tap an exercise to add it.'}</div>
      {ex.length > 0 && (
        <div className="card" style={{ padding: '2px 14px' }}>
          {ex.map(e => (
            <div key={e.name} style={{ padding: '10px 0 12px', borderBottom: '1px solid #202123' }}>
              <div className="flex" style={{ gap: 10 }}>
                <div className="grow ellipsis" style={{ fontSize: 14, fontWeight: 700 }}>{e.name}</div>
                {!loggedFor(e.name) && <button className="xbtn" aria-label={`Remove ${e.name}`} onClick={() => s.removeFreeEx(today, e.name)}><X size={14} /></button>}
              </div>
              <ExOptions name={e.name} sets={e.sets} onSets={v => s.patchFreeEx(today, e.name, { sets: String(v) })} />
            </div>
          ))}
        </div>
      )}
      <div style={{ maxHeight: 300, overflowY: 'auto' }}>
        {!q.trim() && <div className="colhead" style={{ padding: '4px 0 2px' }}>RECENT</div>}
        {q.trim() && !exact && (
          <button className="between" style={{ width: '100%', padding: '12px 0', borderBottom: '1px solid #202123' }} onClick={() => add(q)}>
            <span style={{ fontSize: 14, fontWeight: 700 }}>Add “{q.trim()}”</span><Plus size={16} color="var(--lime)" />
          </button>
        )}
        {list.map(([name, muscle]) => {
          const inIt = ex.some(e => e.name === name);
          return (
            <button key={name} className="between" disabled={inIt} style={{ width: '100%', padding: '11px 0', borderBottom: '1px solid #1b1c1e', opacity: inIt ? .45 : 1 }} onClick={() => add(name)}>
              <div style={{ textAlign: 'left' }}><div style={{ fontSize: 14, fontWeight: 600 }}>{name}</div><div className="small" style={{ marginTop: 1 }}>{inIt ? 'Added' : muscle}</div></div>
              <Plus size={16} color="var(--lime)" />
            </button>
          );
        })}
      </div>
      <button className="btn" onClick={close}>Done</button>
    </Sheet>
  );
}

/* ---------- Ask GymLit: questions about your own data ---------- */
/** Suggested questions that fit what this person actually logs. */
function askSuggest(s) {
  const logs = Object.values(s.logs || {});
  const counts = {};
  logs.forEach(l => Object.entries(l.sets || {}).forEach(([n, a]) => { if (a.some(x => x.done)) counts[n] = (counts[n] || 0) + 1; }));
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
  const hasFood = Object.keys(s.meals || {}).length > 0;
  const hasWeight = (s.weights || []).length > 1;
  const out = [];
  if (logs.length) out.push('How many workouts did I do this week?');
  if (top) out.push(`Am I getting better at ${top}?`);
  if (logs.length) out.push('Which muscle am I training least?');
  if (hasFood) out.push('Did I hit my protein this week?');
  if (hasWeight) out.push('How is my weight changing?');
  if (!logs.length) out.push('What should my first workout be?');
  if (!hasFood) out.push('How much protein should I eat?');
  return out.slice(0, 4);
}

function richLine(text, key) {
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return parts.map((p, i) => i % 2 ? <b key={key + '-' + i} style={{ color: 'var(--lime)' }}>{p}</b> : p);
}
function AskAnswer({ text }) {
  const lines = text.split('\n').filter((l, i, a) => l.trim() || (i > 0 && a[i - 1].trim()));
  return lines.map((l, i) => {
    const li = l.match(/^\s*[-•*]\s+(.*)$/);
    if (li) return <div key={i} className="ask-li">{richLine(li[1], i)}</div>;
    return l.trim() ? <div key={i} style={{ marginTop: i ? 6 : 0 }}>{richLine(l, i)}</div> : null;
  });
}

function AskSheet({ today }) {
  const s = useData();
  const chat = useUI(x => x.askChat) || [];
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);
  // scroll the whole sheet to its very bottom, so the newest answer ends right above the box
  const scroll = () => setTimeout(() => { const sh = endRef.current?.closest('.sheet'); if (sh) sh.scrollTo({ top: sh.scrollHeight, behavior: 'smooth' }); }, 30);

  const ask = async text => {
    const t = text.trim();
    if (!t || busy) return;
    const prev = useUI.getState().askChat || [];
    const push = m => useUI.setState(st => ({ askChat: [...(st.askChat || []), m] }));
    push({ role: 'user', text: t }); setQ(''); scroll();
    if (!s.aiKey) { push({ role: 'assistant', text: 'Add your AI passcode in Settings first.', err: true }); scroll(); return; }
    setBusy(true);
    try {
      const { buildAskContext } = await import('../askData');
      const r = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-app-key': s.aiKey },
        body: JSON.stringify({ question: t, context: buildAskContext(useData.getState(), today), history: prev.filter(m => !m.err).slice(-8) })
      });
      const d = await r.json().catch(() => ({}));
      recordAiUsage(d.usage);
      if (r.status === 401) throw new Error('Wrong AI passcode — check Settings.');
      if (!r.ok) throw new Error(d.error || 'Something went wrong — try again.');
      push({ role: 'assistant', text: d.answer });
    } catch (e) {
      push({ role: 'assistant', text: navigator.onLine ? e.message : "You're offline — connect to ask.", err: true });
    } finally { setBusy(false); scroll(); }
  };

  return (
    <Sheet title="Ask GymLit">
      <AiLowNote />
      <div className="ask-chat">
        {!chat.length && <div className="note" style={{ fontSize: 13 }}>Ask anything about your workouts, food, weight or steps. Your data is only sent when you ask.</div>}
        {chat.map((m, i) => m.role === 'user'
          ? <div key={i} className="ask-me">{m.text}</div>
          : <div key={i} className={'ask-ai' + (m.err ? ' err' : '')}><AskAnswer text={m.text} /></div>)}
        {busy && <div className="ask-ai"><span className="ask-dots"><i /><i /><i /></span></div>}
        <div ref={endRef} />
      </div>
      {!chat.length && (
        <div className="ask-chips">
          {askSuggest(s).map(t => <button key={t} className="ask-chip" onClick={() => ask(t)}>{t}</button>)}
        </div>
      )}
      <form className="ask-in" onSubmit={e => { e.preventDefault(); ask(q); }}>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Ask about your data…" enterKeyHint="send" />
        <button type="submit" disabled={busy || !q.trim()} aria-label="Ask"><ArrowUp size={20} strokeWidth={2.75} /></button>
      </form>
      {chat.length > 0 && <button className="linkbtn" style={{ alignSelf: 'center', color: '#6a6b6d' }} onClick={() => useUI.setState({ askChat: [] })}>New chat</button>}
    </Sheet>
  );
}

/* ---------- AI credit: warn before it runs out ---------- */
function AiBalanceField() {
  const s = useData();
  const c = aiCredit(s);
  const [v, setV] = useState('');
  const save = () => { const n = parseFloat(String(v).replace(',', '.')); if (n >= 0) { s.setSettings({ aiBalance: n, aiSpent: 0 }); setV(''); } };
  return (
    <div>
      <span className="fieldlabel">AI CREDIT BALANCE ($)</span>
      <div className="flex" style={{ gap: 8 }}>
        <input className="field" inputMode="decimal" placeholder={c ? `≈ ${fmtUsd(c.left)} left — type a new balance` : 'e.g. 5.00'} value={v} onChange={e => setV(e.target.value)} onKeyDown={e => e.key === 'Enter' && save()} />
        <button className="btn2 solid" style={{ flex: 'none', minWidth: 80, height: 48, padding: '0 18px', borderRadius: 12 }} disabled={!v.trim()} onClick={save}>Save</button>
      </div>
      <div className="note" style={{ marginTop: 6 }}>
        {c ? <>About <b style={{ color: c.low ? '#ff9a6a' : 'var(--lime)' }}>{fmtUsd(c.left)}</b> left{c.perDay > 0 && isFinite(c.daysLeft) ? <> · lasts ~{c.daysLeft > 365 ? 'a year+' : Math.floor(c.daysLeft) + ' days'} at your pace</> : null}. </> : null}
        Type your AI credit after you top up. The app estimates what each AI use costs and warns you a few days before it runs out. {c && <button className="linkbtn" style={{ fontSize: 11.5 }} onClick={() => s.setSettings({ aiBalance: null, aiSpent: 0 })}>Stop tracking</button>}
      </div>
    </div>
  );
}

/* ---------- A past day: every set, with Edit ---------- */
function DayLogSheet() {
  const s = useData();
  const date = useUI(u => u.sheetData);
  const [edit, setEdit] = useState(false);
  const own = !!s.logs[date];          // free workouts moved aside (extraLogs) are view-only
  const log = s.logs[date] || histLogs(s)[date];
  if (!log) return <Sheet title="Workout"><div className="small">Nothing logged on this day.</div></Sheet>;
  const exs = Object.entries(log.sets).filter(([, a]) => a.some(x => x.done));
  const all = exs.flatMap(([, a]) => a.filter(x => x.done));
  const kg = Math.round(all.reduce((t, x) => t + (parseFloat(x.w) || 0) * (parseFloat(x.r) || 1) * (x.r ? 1 : 0), 0));
  const title = log.name || log.label || 'Workout';
  return (
    <Sheet>
      <div className="between" style={{ alignItems: 'flex-start', marginTop: -4 }}>
        <div>
          <div className="label">{fmtShort(date).toUpperCase()}</div>
          <div className="cond" style={{ fontSize: 36, lineHeight: 1.05, textTransform: 'uppercase', marginTop: 2 }}>{String(title).replace(/ Day$/, '')}</div>
        </div>
        <button className="iconbtn" aria-label="Close" onClick={close} style={{ color: '#c5c6c8' }}><X size={20} /></button>
      </div>
      <div className="flex" style={{ gap: 8 }}>
        {[[exs.length, 'EXERCISES'], [all.length, 'SETS'], ...(kg ? [[kg.toLocaleString(), 'KG LIFTED']] : [])].map(([v, l]) => (
          <div key={l} style={{ flex: 1, background: '#0a0b0d', border: '1px solid #242527', borderRadius: 12, padding: '10px 12px' }}>
            <div className="cond" style={{ fontSize: 24, lineHeight: 1 }}>{v}</div>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.08em', color: '#969799', marginTop: 4 }}>{l}</div>
          </div>
        ))}
      </div>
      {exs.map(([name, a]) => {
        const ty = typeOf(s, name); const F = fieldsOf(ty);
        const rows = a.map((x, i) => [x, i]).filter(([x]) => x.done);
        return (
          <div key={name} style={{ borderTop: '1px solid #202123', paddingTop: 12 }}>
            <div className="between"><span style={{ fontSize: 15, fontWeight: 700 }}>{name}</span><span className="small">{rows.length} {rows.length === 1 ? "set" : "sets"}</span></div>
            {!edit ? (
              <div className="flex" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                {rows.map(([x, i], n) => <span key={i} style={{ fontSize: 13.5, fontWeight: 600, padding: '6px 10px', borderRadius: 9, background: '#17181a', color: '#e6e7e9' }}><span style={{ color: '#6a6b6d', marginRight: 6 }}>{n + 1}</span>{fmtSet(ty, x)}</span>)}
              </div>
            ) : (
              <div style={{ marginTop: 8, display: 'grid', gap: 6 }}>
                <div style={{ display: 'grid', gridTemplateColumns: `24px repeat(${F.length}, minmax(0,1fr)) 36px`, gap: 6, fontSize: 10, fontWeight: 700, letterSpacing: '.08em', color: '#969799' }}>
                  <span>#</span>{F.map(f => <span key={f.key}>{f.label}</span>)}<span />
                </div>
                {rows.map(([x, i], n) => (
                  <div key={i} style={{ display: 'grid', gridTemplateColumns: `24px repeat(${F.length}, minmax(0,1fr)) 36px`, gap: 6, alignItems: 'center' }}>
                    <span style={{ color: '#6a6b6d', fontWeight: 700 }}>{n + 1}</span>
                    {F.map(f => <input key={f.key} className="input" inputMode={f.mode} value={x[f.key] ?? ''} aria-label={`${name} set ${n + 1} ${f.label}`}
                      style={{ height: 40, padding: '0 10px', textAlign: 'center' }}
                      onChange={e => s.editLogSet(date, name, i, { [f.key]: e.target.value })}
                      onBlur={f.time ? e => s.editLogSet(date, name, i, { [f.key]: tidyTime(e.target.value) }) : undefined} />)}
                    <button className="iconbtn" aria-label={`Delete set ${n + 1}`} onClick={() => s.removeLogSet(date, name, i)} style={{ color: '#969799' }}><Minus size={16} /></button>
                  </div>
                ))}
                <button className="btn2 outline" style={{ flex: 'none', height: 40 }} onClick={() => s.addLogSet(date, name)}><Plus size={14} /> Add set</button>
              </div>
            )}
          </div>
        );
      })}
      {own
        ? <button className={'btn2 ' + (edit ? 'solid' : 'outline')} style={{ flex: 'none' }} onClick={() => setEdit(e => !e)}>{edit ? 'Done' : 'Edit sets'}</button>
        : <div className="small" style={{ textAlign: 'center' }}>This Freestyle workout was set aside for a plan workout, so it can’t be edited.</div>}
    </Sheet>
  );
}
