import { useEffect, useRef, useState } from 'react';
import { Clock, Play, Pause, RotateCcw, Moon, Plus, Minus, X, Pencil, GripVertical, Check, Info } from 'lucide-react';
import { useData, useUI, planBase, freeComplete } from '../store';
import { Card, Back, Chev, Bar, Seg, scalePoints, ptsStr, useDragSort, EditableTitle } from '../ui';
import { fmtLong, fmtMD, addDays, fmtShort, fromKey, DOW_LONG } from '../dates';
import { dayInfo, dayTitle, badgeText, exerciseHistory, fmt, fmtKg, todayRows, startedToday, isCalendarPlan, planDays, ymOf, addMonths, workedOn } from '../logic';
import { LIB, MUSCLE, TYPE_LABEL, TYPE_HELP, planMeta, monthName } from '../data';
import { muscleOf, resolveMuscles, muscleList } from '../muscles';
import NoPlanStart from './NoPlan';
import { EX_TYPES, TYPE_NAME, typeOf, fieldsOf, fmtSet, lastSets, fmtTime, tidyTime, bodyShare, exercisePicks, canonicalName, setFilled } from '../exTypes';

const monthEmpty = (plan, today) => !(plan.months?.[today.slice(0, 7)] || []).some(d => d.ex?.length);

export default function Workout({ today }) {
  const ui = useUI();
  if (ui.openEx) return <ExerciseDetail name={ui.openEx} from="workout" today={today} />;
  if (ui.workoutView === 'plans') {
    if (ui.openPlan && ui.openDay != null) return <DayEditor planId={ui.openPlan} di={ui.openDay} ym={ui.openMonth || ymOf(today)} />;
    if (ui.openPlan) return <PlanEditor planId={ui.openPlan} today={today} />;
    return <Plans />;
  }
  return <Today today={today} />;
}

function WorkoutSeg() {
  const v = useUI(s => s.workoutView);
  return <Seg options={[['today', 'Today'], ['plans', 'Plans']]} value={v}
    onChange={x => useUI.setState({ workoutView: x, openPlan: null, openDay: null })} />;
}

/* ---------------- Today ---------------- */

function Today({ today }) {
  const s = useData();
  const { nav } = useUI.getState();
  const expandEx = useUI(x => x.expandEx);
  const info = dayInfo(s, today, today);

  if (info.kind === 'none' && !info.plan) return (
    <div className="screen">
      <div style={{ marginTop: 6 }}><WorkoutSeg /></div>
      <NoPlanStart today={today} inTrain />
    </div>
  );
  if (info.kind !== 'train') {
    return (
      <div className="screen">
        <div style={{ marginTop: 6 }}><WorkoutSeg /></div>
        {info.kind === 'rest' ? <>
          <div>
            <div className="between"><span className="eyebrow">{info.restMarked ? (isCalendarPlan(info.plan) ? 'Skipped today' : 'Moved to tomorrow') : (/^rest( day)?$/i.test(badgeText(info)) ? 'Rest day' : 'Rest · ' + badgeText(info))}</span></div>
            <h1 className="mega">REST</h1>
            <div style={{ fontSize: 14, color: '#c5c6c8', marginTop: 6, lineHeight: 1.45 }}>{info.restMarked
              ? (isCalendarPlan(info.plan)
                ? <>Today's <b style={{ color: '#f2f3f5' }}>{info.day.label}</b> workout is skipped. {info.plan.type === 'month' ? 'Month plans keep fixed dates' : 'Weekly plans keep fixed days'}, so tomorrow is its usual workout.</>
                : <><b style={{ color: 'var(--lime)' }}>{dayTitle(info.day.label)}</b> moves to tomorrow ({fmtShort(addDays(today, 1))}), and the rest of your plan shifts by one day. Nothing is skipped.</>)
              : info.offDay && info.next ? <>One of your rest days. The cycle waits — next workout is <b style={{ color: '#f2f3f5' }}>{dayTitle(info.next.label)}</b>.</> : 'Planned rest day. Enjoy your recovery!'}</div>
          </div>
          {info.restMarked && <button className="btn2 solid" style={{ flex: 'none' }} onClick={() => s.toggleRestToday(today)}>UNDO — TRAIN {info.day.label.toUpperCase()} TODAY</button>}
        </> : <>
          <div>
            <div className="eyebrow">{info.noMonth ? info.plan.name : info.kind === 'finished' ? 'Program finished' : 'No plan in use'}</div>
            <h1 className="mega">{info.noMonth ? 'NEW MONTH' : 'FREESTYLE'}</h1>
            <div style={{ fontSize: 14, color: '#c5c6c8', marginTop: 6 }}>{info.noMonth ? `${monthName(info.noMonth)} has no days planned yet. Copy last month or start it empty.` : 'Open a plan and tap “Use this plan”.'}</div>
          </div>
          {info.noMonth
            ? <button className="btn2 solid" style={{ flex: 'none' }} onClick={() => { useUI.setState({ workoutView: 'plans' }); useUI.getState().nav({ openPlan: info.plan.id, openDay: null, openMonth: info.noMonth }); }}>PLAN {monthName(info.noMonth).split(' ')[0].toUpperCase()}</button>
            : <button className="btn2 solid" style={{ flex: 'none' }} onClick={() => useUI.setState({ workoutView: 'plans' })}>GO TO PLANS</button>}
        </>}
      </div>
    );
  }

  const { rows, live, doneCount, current, meta } = todayRows(s, today, info);
  const allDone = live.length > 0 && doneCount === live.length;
  const openName = live.some(r => r.e.name === expandEx) ? expandEx : current?.e.name;
  const log = s.logs[today];
  const anyLogged = Object.values(log?.sets || {}).some(a => a.some(x => x.done));

  let totalSets = 0, volume = 0, bwUsed = false;
  const bw = s.weights.length ? s.weights[s.weights.length - 1].kg : 0;
  Object.entries(log?.sets || {}).forEach(([name, a]) => {
    const ty = typeOf(s, name);
    a.forEach(x => {
      if (!x.done) return;
      totalSets++;
      const r = parseInt(x.r, 10) || 0;
      if (ty.type === 'kgreps') volume += (parseFloat(x.w) || 0) * r;
      else if (ty.type === 'reps') { volume += bw * bodyShare(name) * r; bwUsed = true; }
    });
  });

  return (
    <div className="screen">
      <div style={{ marginTop: 6 }}><WorkoutSeg /></div>
      <div>
        <div className="between"><span className="eyebrow">{badgeText(info) || 'Today'}</span></div>
        {info.free ? <FreeTitle s={s} today={today} label={info.day.label} /> : <h1 className="mega" style={{ fontSize: megaSize(info.day.label) }}>{info.day.label}</h1>}
        <div style={{ fontSize: 14, color: '#c5c6c8', marginTop: 6 }}>{muscleList(s, info.day.ex, 4).join(' · ')}</div>
      </div>

      <div>
        <div className="seglist" style={{ gridTemplateColumns: `repeat(${Math.max(1, live.length)}, minmax(0, 1fr))` }}>
          {live.map(r => <div key={r.i} className={r.done ? 'on' : ''} />)}
        </div>
        <div className="between" style={{ marginTop: 8, fontSize: 12, fontWeight: 700, color: '#969799' }}>
          <span>{doneCount} OF {live.length} EXERCISES</span><span style={{ color: 'var(--lime)' }}>{live.length ? Math.round(doneCount / live.length * 100) : 0}%</span>
        </div>
      </div>

      {allDone && (
        <div className="card flex" style={{ display: 'flex', gap: 14, background: 'rgb(var(--accent-rgb) / 0.08)', border: '1px solid rgb(var(--accent-rgb) / 0.35)' }}>
          <div className="check on" style={{ width: 40, height: 40 }}><Check size={18} strokeWidth={3.5} /></div>
          <div className="grow">
            <div className="cond" style={{ fontSize: 26, color: 'var(--lime)', lineHeight: 1 }}>WORKOUT COMPLETE</div>
            <div className="small" style={{ marginTop: 3 }}>{totalSets} sets{volume ? ` · ${fmt(volume)} kg lifted` : ''} — nice work!{bwUsed && <><br /><span style={{ fontSize: 11.5 }}>Bodyweight moves count part of your body weight (about 65%, or all of it for pull-ups and dips).</span></>}</div>
          </div>
        </div>
      )}

      <div className="card list">
        {rows.length === 0 && !info.free && (
          <div className="empty" style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 10, padding: '22px 18px', lineHeight: 1.45 }}>
            {s.extraLogs?.[today]?.length ? 'You already logged a Freestyle workout today.' : info.plan?.type === 'month' && monthEmpty(info.plan, today) ? 'Your month is empty. Pick the days you train and add exercises to each one.' : 'No exercises on this day yet.'}
            {info.plan && <button className="btn2 solid" onClick={() => useUI.getState().nav({ workoutView: 'plans', openPlan: info.plan.id, openDay: info.index, openMonth: info.plan.type === 'month' ? today.slice(0, 7) : null })} style={{ flex: 'none', height: 46, marginTop: 4 }}>{info.plan.type === 'month' ? '+ Add exercises for today' : '+ Add exercises'}</button>}
            {info.plan?.type === 'month' && <button className="btn2 outline" style={{ flex: 'none', height: 46 }} onClick={() => useUI.getState().nav({ workoutView: 'plans', openPlan: info.plan.id, openMonth: today.slice(0, 7) })}>Plan my month</button>}
          </div>
        )}
        {rows.map(row => row.skipped
          ? (
            <div key={row.e.name + row.i} className="row" style={{ opacity: 0.55 }}>
              <span className="rownum">{String(row.i + 1).padStart(2, '0')}</span>
              <div className="grow">
                <div className="rowtitle" style={{ color: '#969799', textDecoration: 'line-through', textDecorationColor: '#6a6b6d' }}>{row.e.name}</div>
                <div className="rowsub" style={{ color: '#6a6b6d' }}>Skipped today</div>
              </div>
              <button className="linkbtn" onClick={() => s.toggleSkip(today, row.e.name)}>Undo</button>
            </div>
          )
          : row.e.name === openName && !row.e.extra
          ? <ExpandedRow key={row.e.name + row.i} row={row} today={today} meta={meta} />
          : (
            <div key={row.e.name + row.i} className="row tap" onClick={() => useUI.setState({ expandEx: row.e.name })}>
              <span className="rownum">{String(row.i + 1).padStart(2, '0')}</span>
              <div className="grow">
                <div className="rowtitle" style={{ color: row.done ? '#868789' : '#f2f3f5' }}>{row.e.name}</div>
                <div className="rowsub" style={{ color: row.done ? '#6a6b6d' : '#969799' }}>{row.e.extra ? 'Logged today · extra' : rowSub(s, row.e, today)}{row.nDone > 0 && !row.done ? ` · ${row.nDone}/${row.need} done` : ''}</div>
              </div>
              <StatusTick on={row.done} />
            </div>
          ))}
        {info.free && (
          <button className="row tap" style={{ width: '100%', color: 'var(--lime)', fontWeight: 800, fontSize: 15 }} onClick={() => useUI.getState().nav({ sheet: 'freeadd' })}>
            <span className="rownum" style={{ color: 'var(--lime)' }}><Plus size={16} strokeWidth={3} /></span>{rows.length ? 'Add exercise' : 'Add your first exercise'}
          </button>
        )}
      </div>
      

      {info.free && <>
        <div className="flex" style={{ gap: 18, paddingLeft: 4, marginTop: -4 }}>
          <LeaveFree s={s} today={today} info={info} />
        </div>
      </>}

      {!anyLogged && !info.free && <RestLink s={s} today={today} info={info} />}
      <div style={{ height: 64 }} aria-hidden="true" />{/* room for the floating rest timer */}
    </div>
  );
}

/** "Back to Push Day" / "Cancel workout". An unfinished free workout isn't kept, so ask first if sets were logged. */
function LeaveFree({ s, today, info }) {
  const [sure, setSure] = useState(false);
  const done = freeComplete(s, today);
  if (!info.plan && done) return null;
  const label = info.plan ? `Back to ${planToday(s, today)}` : 'Cancel workout';
  const go = () => { s.cancelFree(today); setSure(false); };
  if (!sure) return <button className="linkbtn" style={{ color: '#969799' }} onClick={() => (startedToday(s, today) && !done ? setSure(true) : go())}>{label}</button>;
  return (
    <Card className="compact" style={{ flex: 1 }}>
      <div style={{ fontSize: 14, fontWeight: 700 }}>This freestyle workout isn’t finished</div>
      <div className="small" style={{ marginTop: 4 }}>If you leave now, the sets you logged in it won’t be saved.</div>
      <div className="btnrow" style={{ marginTop: 12 }}>
        <button className="btn2 outline" onClick={() => setSure(false)}>Keep going</button>
        <button className="btn2 solid" style={{ background: '#f2f3f5' }} onClick={go}>Leave</button>
      </div>
    </Card>
  );
}

/** A quiet "Not training today? Rest instead" line; tapping asks first. */
function RestLink({ s, today, info }) {
  const [sure, setSure] = useState(false);
  const name = dayTitle(info.day.label);
  const what = info.plan.type === 'month' ? `${name} is skipped; month plans keep fixed dates.`
    : info.plan.type === 'weekly' ? `${name} is skipped; weekly plans keep fixed days.`
    : `${name} moves to tomorrow and the rest of your plan shifts by one day.`;
  if (!sure) return (
    <button className="restlink" onClick={() => setSure(true)}><Moon size={15} />Not training today? Rest instead</button>
  );
  return (
    <Card className="compact">
      <div style={{ fontSize: 14, fontWeight: 700 }}>Rest today?</div>
      <div className="small" style={{ marginTop: 4, lineHeight: 1.45 }}>{what}</div>
      <div className="btnrow" style={{ marginTop: 12 }}>
        <button className="btn2 outline" onClick={() => setSure(false)}>Cancel</button>
        <button className="btn2 solid" style={{ background: '#f2f3f5' }} onClick={() => { s.toggleRestToday(today); setSure(false); }}>Rest today</button>
      </div>
    </Card>
  );
}

/** Big title size that keeps its longest word on one line of the screen. */
export const megaSize = text => {
  const L = Math.max(4, ...String(text).split(/\s+/).map(w => w.length));
  return `min(96px, calc((100vw - 44px) / ${(L * 0.47).toFixed(2)}))`;
};

/** Free workout title: tap to give it your own name (empty = back to "Free workout"). */
function FreeTitle({ s, today, label }) {
  const [edit, setEdit] = useState(false);
  const own = s.freeDays?.[today]?.name || '';
  const [draft, setDraft] = useState(own);
  const box = useRef(null);
  const save = v => { s.renameFree(today, v === 'Freestyle' ? '' : v); setEdit(false); };
  // leaving the box (not for Reset / Done) saves
  const blur = () => setTimeout(() => { if (box.current && !box.current.contains(document.activeElement)) save(draft); }, 120);
  if (edit) return (
    <div ref={box}>
      <input className="mega title-edit" autoFocus value={draft} placeholder={label} maxLength={40} aria-label="Workout name"
        style={{ fontSize: megaSize(draft || label) }}
        onChange={e => setDraft(e.target.value)} onBlur={blur}
        onKeyDown={e => { if (e.key === 'Enter') save(draft); if (e.key === 'Escape') setEdit(false); }} />
      <div className="between" style={{ marginTop: 10 }}>
        <span className="small">Name this workout</span>
        <span className="flex" style={{ gap: 18 }}>
          <button className="linkbtn" style={{ color: '#969799' }} onMouseDown={e => e.preventDefault()} onClick={() => save('')}>Reset</button>
          <button className="linkbtn" onMouseDown={e => e.preventDefault()} onClick={() => save(draft)}>Done</button>
        </span>
      </div>
    </div>
  );
  return (
    <button style={{ textAlign: 'left', display: 'block', width: '100%' }} onClick={() => { setDraft(own); setEdit(true); }} aria-label="Name this workout">
      <h1 className="mega" style={{ fontSize: megaSize(label) }}>{label}</h1>
    </button>
  );
}

/** Built-in "No plan" option in the plans list: free workouts, picked as you go. */
function NoPlanCard({ s, locked }) {
  const [sure, setSure] = useState(false);
  const active = !s.activePlanId;
  if (sure) return (
    <Card className="compact">
      <div style={{ fontSize: 14, fontWeight: 700 }}>Switch to Freestyle?</div>
      <div className="small" style={{ marginTop: 4, lineHeight: 1.45 }}>Today shows Start freestyle and Do again. Your plans stay saved; you can put one back in use any time.</div>
      <div className="btnrow" style={{ marginTop: 12 }}>
        <button className="btn2 outline" onClick={() => setSure(false)}>Cancel</button>
        <button className="btn2 solid" onClick={() => { s.setActivePlan(null); setSure(false); useUI.setState({ workoutView: 'today' }); }}>Use Freestyle</button>
      </div>
    </Card>
  );
  return (
    <Card className="compact" onClick={() => !active && !locked && setSure(true)}
      style={{ display: 'flex', alignItems: 'center', gap: 14, borderColor: active ? 'rgb(var(--accent-rgb) / 0.35)' : undefined, opacity: locked ? 0.45 : 1 }}>
      <div className="grow">
        <div className="ellipsis" style={{ fontSize: 15, fontWeight: 700 }}>Freestyle</div>
        <div className="small" style={{ marginTop: 3 }}>Build each workout as you go</div>
      </div>
      <span className={'badge planbadge' + (active ? ' green' : '')}>{active ? 'IN USE' : 'ANY DAY'}</span>
      <span style={{ visibility: active || locked ? 'hidden' : 'visible', display: 'flex' }}><Chev /></span>
    </Card>
  );
}

/** Name of the plan workout a free day replaced ("Push"), for the way back. */
function planToday(s, today) {
  const o = dayInfo(planBase(s, today), today, today);
  return o.kind === 'train' && o.day ? dayTitle(o.day.label) : 'your plan';
}

/** Closed row: "3 sets · last 26 × 9" */
function rowSub(s, e, today) {
  const n = parseInt(e.sets, 10) || 3;
  const last = lastSets(s, e.name, today);
  return `${n} set${n === 1 ? '' : 's'}${last ? ' · last ' + fmtSet(typeOf(s, e.name), last[0]) : ''}`;
}

/** The exercise's tick: shows once every set is ticked. Not a button. */
function StatusTick({ on }) {
  return <div className={'check' + (on ? ' on' : '')} role="img" aria-label={on ? 'Exercise complete' : 'Not complete yet'}><Check size={13} strokeWidth={3.5} /></div>;
}

function ExpandedRow({ row, today, meta }) {
  const s = useData();
  const { e, i, need } = row;
  const ty = typeOf(s, e.name);
  const F = fieldsOf(ty);
  const timeF = F.filter(f => f.time);
  const prev = lastSets(s, e.name, today);
  const sets = Array.from({ length: need }, (_, k) => row.sets[k] || { done: false });
  const active = sets.findIndex(x => !x.done);
  const box = useRef(null);
  const [run, setRun] = useState(null);          // { k, key, start } while a timed set runs
  const [, setTick] = useState(0);
  useEffect(() => { if (!run) return; const id = setInterval(() => setTick(x => x + 1), 250); return () => clearInterval(id); }, [run]);

  const onFocus = () => useUI.setState({ expandEx: e.name });
  // keep this exercise open while typing; once every set is filled and you leave its boxes, move on to the next one
  const onBlur = () => setTimeout(() => {
    if (box.current && box.current.contains(document.activeElement)) return;
    const cur = useData.getState().logs[today]?.sets[e.name] || [];
    const complete = Array.from({ length: need }, (_, k) => cur[k] || {}).every(x => setFilled(ty, x));
    const into = document.activeElement?.closest?.('.setgrid');
    if (complete && !into && useUI.getState().expandEx === e.name) useUI.setState({ expandEx: null });
  }, 250);
  // a set counts as done once all its boxes are filled
  const patch = (k, p) => s.setSet(today, meta, e.name, need, k, { ...p, done: setFilled(ty, { ...sets[k], ...p }) });
  const prevSet = k => prev ? (prev[k] || prev[prev.length - 1]) : null;
  const elapsed = () => run ? Math.floor((Date.now() - run.start) / 1000) : 0;
  const stopTimer = () => { if (!run) return null; const v = fmtTime(elapsed()); patch(run.k, { [run.key]: v }); setRun(null); return run; };
  const startTimer = k => {
    const was = stopTimer();
    if (was && was.k === k) return;              // tapping ■ on the same set just stops it
    const x = sets[k];
    const f = timeF.find(f => !String(x[f.key] ?? '').trim()) || timeF[0];
    setRun({ k, key: f.key, start: Date.now() });
    onFocus();
  };
  const cols = `26px minmax(52px, 64px) ${F.map(() => 'minmax(0,1fr)').join(' ')}${timeF.length ? ' 40px' : ''}`;
  return (
    <div ref={box} style={{ padding: 14, background: 'rgb(var(--accent-rgb) / 0.06)', borderBottom: '1px solid #202123' }}>
      <div className="flex" style={{ gap: 12 }} onClick={ev => { if (!ev.target.closest('button')) useUI.setState({ expandEx: e.name }); }}>
        <span className="rownum" style={{ color: 'var(--lime)' }}>{String(i + 1).padStart(2, '0')}</span>
        <div className="grow">
          <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '.1em', color: 'var(--lime)' }}>{active === -1 ? 'DONE' : `NOW · SET ${active + 1} OF ${need}`}</div>
          <div style={{ fontSize: 17, fontWeight: 800, marginTop: 2 }}>{e.name}</div>
        </div>
        {active !== -1 && <button className="linkbtn" style={{ color: '#969799', marginRight: 6 }} onClick={() => { s.toggleSkip(today, e.name); useUI.setState({ expandEx: null }); }}>Skip</button>}
        <button className="linkbtn" onClick={() => useUI.getState().nav({ openEx: e.name, exFrom: 'workout' })}>History ›</button>
        <StatusTick on={active === -1} />
      </div>
      <div className="setgrid" style={{ gridTemplateColumns: cols }}>
        <span className="colhead">SET</span><span className="colhead" style={{ textAlign: 'center' }}>LAST</span>
        {F.map(f => <span key={f.key} className="colhead" style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>{f.label}</span>)}
        {timeF.length > 0 && <span />}
        {sets.map((st, k) => {
          const p = prevSet(k);
          const live = run && run.k === k;
          return [
            <span key={'n' + k} className="cond" style={{ fontSize: 20, color: st.done ? 'var(--lime)' : k === active ? '#f2f3f5' : '#6a6b6d' }}>{k + 1}</span>,
            <span key={'l' + k} className="setlast">{prev ? fmtSet(ty, p) : '–'}</span>,
            ...F.map(f => {
              const isLive = live && run.key === f.key;
              return <input key={f.key + k} data-set={k} data-key={f.key} className={'input num' + (isLive ? ' live' : '')} inputMode={f.mode}
                value={isLive ? fmtTime(elapsed()) : (st[f.key] ?? '')} placeholder="–" aria-label={`Set ${k + 1} ${f.label.toLowerCase()}`}
                readOnly={isLive} onFocus={onFocus}
                onBlur={ev => { if ((f.key === 't' || f.key === 't2') && !isLive) { const v = tidyTime(ev.target.value); if (v !== ev.target.value) patch(k, { [f.key]: v }); } onBlur(); }}
                onChange={ev => patch(k, { [f.key]: f.mode === 'decimal' ? ev.target.value.replace(',', '.') : ev.target.value })} />;
            }),
            timeF.length > 0 && <button key={'p' + k} className={'setplay' + (live ? ' run' : '')} aria-label={live ? 'Stop timer' : 'Start timer'} onClick={() => startTimer(k)}>
              {live ? <svg viewBox="0 0 16 16"><rect x="3.5" y="3.5" width="9" height="9" rx="1.5" /></svg> : <svg viewBox="0 0 16 16"><path d="M4 2.5v11l9.5-5.5z" /></svg>}
            </button>,
          ];
        })}
      </div>
    </div>
  );
}

function PlanLink({ plan }) {
  if (!plan) return null;
  return (
    <button className="linkbtn ellipsis" style={{ maxWidth: '55%' }}
      onClick={() => { useUI.setState({ workoutView: 'plans' }); useUI.getState().nav({ openPlan: plan.id, openDay: null }); }}>
      {plan.name} ›
    </button>
  );
}

const mmss = sec => { const a = Math.abs(sec); return String(Math.floor(a / 60)).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0'); };

/* ---------------- Exercise detail ---------------- */
/** History only — sets are logged in the Train list, never here. */
export function ExerciseDetail({ name, from, today }) {
  const s = useData();
  const info = dayInfo(s, today, today);
  const hist = exerciseHistory(s, name);
  const last = hist[hist.length - 1];

  return (
    <div className="screen">
      <div style={{ paddingTop: 6 }}>
        <div className="between" style={{ marginBottom: 14 }}>
          <span className="badge">{muscleOf(s, name) || 'Exercise'}</span>
          <Back label={from === 'progress' ? 'Stats' : 'Train'} />
        </div>
        <div className="eyebrow">Exercise history</div>
        <div className="h1x" style={{ marginTop: 4 }}>{name}</div>
      </div>

      {last && (
        <div className="statrow">
          <div><div className="statval">{fmtKg(Math.max(...hist.map(h => h.top)))}</div><div className="statlbl">BEST KG</div></div>
          <div><div className="statval">{fmtKg(last.top)}</div><div className="statlbl">LAST TIME</div></div>
          <div><div className="statval">{hist.length}</div><div className="statlbl">SESSIONS</div></div>
        </div>
      )}

      <HistoryCard hist={hist} today={today} />
    </div>
  );
}

function HistoryCard({ hist, today }) {
  const since = addDays(today, -30);
  const recent = hist.filter(h => h.date >= since);
  const pr = hist.length ? Math.max(...hist.map(h => h.top)) : null;
  const vals = recent.map(h => h.top);
  let chart = null;
  if (vals.length) {
    const lo = Math.min(...vals) * 0.92, hi = Math.max(...vals) * 1.05 || 1;
    const pts = scalePoints(vals, 300, 110, 8, 8, lo, hi);
    const grid = [0, 1, 2, 3].map(k => {
      const w = lo + (hi - lo) * k / 3;
      const y = 8 + (hi - w) / ((hi - lo) || 1) * 94;
      return { y, label: w.toFixed(1) + ' kg' };
    });
    chart = (
      <>
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <div style={{ position: 'relative', width: 40, height: 110, flexShrink: 0 }}>
            {grid.map((g, k) => <span key={k} style={{ position: 'absolute', right: 0, top: (g.y / 110 * 100) + '%', transform: 'translateY(-50%)', fontSize: 9, fontWeight: 600, color: '#6a6b6d', whiteSpace: 'nowrap' }}>{g.label}</span>)}
          </div>
          <div className="grow">
            <svg width="100%" height="110" viewBox="0 0 300 110" preserveAspectRatio="none" style={{ display: 'block', overflow: 'visible' }}>
              {grid.map((g, k) => <line key={k} x1="0" x2="300" y1={g.y} y2={g.y} stroke="rgba(255,255,255,0.06)" vectorEffect="non-scaling-stroke" />)}
              {pts.length > 1 && <polyline points={ptsStr(pts)} fill="none" stroke="var(--lime)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
            </svg>
            {/* dots drawn in HTML so they stay round with preserveAspectRatio=none */}
            <div style={{ position: 'relative', height: 0 }}>
              {pts.map((p, k) => <span key={k} style={{ position: 'absolute', left: (p.x / 300 * 100) + '%', top: -110 + p.y, width: 7, height: 7, marginLeft: -3.5, marginTop: -3.5, borderRadius: '50%', background: '#0a0b0d', border: '1.5px solid var(--lime)' }} />)}
            </div>
          </div>
        </div>
        <div className="between" style={{ fontSize: 9.5, fontWeight: 600, color: '#6a6b6d', marginTop: 6, paddingLeft: 48 }}>
          <span>{fmtMD(since)}</span><span>{fmtMD(today)}</span>
        </div>
      </>
    );
  }
  const logRows = [...hist].reverse().slice(0, 30).flatMap(h => h.sets.map((x, k) => ({ key: h.date + k, date: k === 0 ? fmtMD(h.date) : '', set: x.set, kg: x.w || '–', reps: x.r || [x.t, x.t2].filter(Boolean).join(' · ') || (x.m ? x.m + ' min' : '–') })));

  return (
    <Card className="compact">
      <div className="between" style={{ alignItems: 'baseline' }}>
        <span className="label">Top set weight</span>
        {pr != null && <span style={{ fontSize: 11, color: '#969799' }}>Best ever <span style={{ color: '#f2f3f5', fontWeight: 700 }}>{fmtKg(pr)} kg</span></span>}
      </div>
      <div style={{ fontSize: 11, color: '#6a6b6d', marginTop: 2 }}>Last 30 days</div>
      {chart || <div className="empty">No sets logged yet — tick sets in Train and they'll show up here.</div>}
      {logRows.length > 0 && (
        <div className="hair" style={{ marginTop: 14, paddingTop: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr .8fr 1fr 1fr', gap: 8 }}>
            <span className="colhead">DATE</span><span className="colhead" style={{ textAlign: 'center' }}>SET</span>
            <span className="colhead" style={{ textAlign: 'center' }}>KG</span><span className="colhead" style={{ textAlign: 'center' }}>REPS</span>
          </div>
          <div className="scroll" style={{ maxHeight: 190 }}>
            {logRows.map(r => (
              <div key={r.key} className="num" style={{ display: 'grid', gridTemplateColumns: '1.2fr .8fr 1fr 1fr', gap: 8, padding: '9px 0', borderBottom: '1px solid rgba(255,255,255,0.04)', fontSize: 12 }}>
                <span style={{ fontWeight: 600 }}>{r.date}</span>
                <span style={{ color: '#969799', textAlign: 'center' }}>{r.set}</span>
                <span style={{ fontWeight: 700, textAlign: 'center' }}>{r.kg}</span>
                <span style={{ color: '#ccc', textAlign: 'center' }}>{r.reps}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

/* ---------------- Plans ---------------- */
function Plans() {
  const s = useData();
  const { nav } = useUI.getState();
  const [removing, setRemoving] = useState(false);   // − mode: tap a plan to remove it
  const [sure, setSure] = useState(null);            // plan id waiting for confirmation
  const stop = () => { setRemoving(false); setSure(null); };
  return (
    <div className="screen">
      <div style={{ marginTop: 6 }}><WorkoutSeg /></div>
      <div className="between" style={{ marginTop: 2 }}>
        <div className="h1">Plans</div>
        <div className="flex" style={{ gap: 18 }}>
          {s.plans.length > 0 && (removing
            ? <button className="linkbtn" style={{ color: '#f2f3f5', padding: '8px 10px' }} onClick={stop}>Done</button>
            : <button className="iconbtn" style={{ color: '#868789' }} onClick={() => setRemoving(true)} aria-label="Remove a plan"><Minus size={20} strokeWidth={2.5} /></button>)}
          {!removing && <button className="iconbtn" onClick={() => nav({ sheet: 'plan' })} aria-label="New plan"><Plus size={20} strokeWidth={2.5} /></button>}
        </div>
      </div>
      <div className="note" style={{ marginTop: -6 }}>Your <b style={{ color: 'var(--lime)' }}>In use</b> plan decides what shows up in Today's workout.</div>
      {[...s.plans].sort((a, b) => (b.id === s.activePlanId) - (a.id === s.activePlanId)).map(p => {
        const active = s.activePlanId === p.id;
        if (removing && sure === p.id) return (
          <Card key={p.id} className="compact">
            <div style={{ fontSize: 14, fontWeight: 700 }}>Remove “{p.name}”?</div>
            <div className="small" style={{ marginTop: 4 }}>{active ? 'It’s in use, so you’ll train without a plan until you pick another. ' : ''}Your logged workouts are kept.</div>
            <div className="btnrow" style={{ marginTop: 12 }}>
              <button className="btn2 outline" onClick={() => setSure(null)}>Cancel</button>
              <button className="btn2 solid" style={{ background: '#f2f3f5' }} onClick={() => { s.deletePlan(p.id); setSure(null); if (s.plans.length <= 1) setRemoving(false); }}>Remove</button>
            </div>
          </Card>
        );
        return (
          <Card key={p.id} className="compact" onClick={() => removing ? setSure(p.id) : nav({ openPlan: p.id, openDay: null })}
            style={{ display: 'flex', alignItems: 'center', gap: 14, borderColor: active ? 'rgb(var(--accent-rgb) / 0.35)' : undefined }}>
            <div className="grow">
              <div className="ellipsis" style={{ fontSize: 15, fontWeight: 700 }}>{p.name}</div>
              <div className="small" style={{ marginTop: 3 }}>{planMeta(p)}</div>
            </div>
            {active
              ? <span className="badge green planbadge">IN USE</span>
              : <span className="badge planbadge">{TYPE_LABEL[p.type]}</span>}
            {removing ? <span className="rmdot" aria-label={`Remove ${p.name}`}><Minus size={14} strokeWidth={3} /></span> : <Chev />}
          </Card>
        );
      })}
      <NoPlanCard s={s} locked={removing} />
    </div>
  );
}

function PlanStatus({ plan, isActive, activeName, onUse }) {
  const [confirming, setConfirming] = useState(false);
  if (isActive) return (
    <Card className="compact flex" style={{ display: 'flex', gap: 12, borderColor: 'rgb(var(--accent-rgb) / 0.35)', background: 'rgb(var(--accent-rgb) / 0.05)' }}>
      <div className="check on" style={{ width: 24, height: 24 }}><Check size={13} strokeWidth={3} /></div>
      <div className="grow">
        <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--lime)' }}>In use</div>
        <div style={{ fontSize: 11.5, color: '#969799', marginTop: 2 }}>Today's workout comes from this plan.</div>
      </div>
    </Card>
  );
  return (
    <Card className="compact">
      {!confirming ? (
        <div className="flex" style={{ gap: 14 }}>
          <div className="grow">
            <div style={{ fontSize: 13.5, fontWeight: 700 }}>Not in use</div>
            <div style={{ fontSize: 11.5, color: '#969799', marginTop: 2 }}>{activeName ? <>Today's workout currently comes from <b style={{ color: '#ccc' }}>{activeName}</b>.</> : 'You’re on Freestyle right now.'}</div>
          </div>
          <button className="btn2 solid" style={{ flex: 'none', padding: '10px 16px' }} onClick={() => setConfirming(true)}>Use this plan</button>
        </div>
      ) : (
        <div>
          <div style={{ fontSize: 13.5, fontWeight: 700 }}>Start “{plan.name}” today?</div>
          <div style={{ fontSize: 11.5, color: '#969799', marginTop: 4, lineHeight: 1.45 }}>
            {plan.type === 'weekly' ? 'Today’s workout will switch to this plan, following its days of the week.' : plan.type === 'month' ? 'Today’s workout will switch to this plan, following its dates.' : 'Today’s workout will switch to this plan, starting with its first workout.'}{activeName ? ` “${activeName}” stops being used.` : ''} All your logged workouts stay saved.
          </div>
          <div className="btnrow" style={{ marginTop: 12 }}>
            <button className="btn2 outline" onClick={() => setConfirming(false)}>Cancel</button>
            <button className="btn2 solid" onClick={() => { onUse(); setConfirming(false); }}>Yes, start today</button>
          </div>
        </div>
      )}
    </Card>
  );
}

function PlanEditor({ planId, today }) {
  const s = useData();
  const { nav } = useUI.getState();
  const plan = s.plans.find(p => p.id === planId);
  if (!plan) return null;
  if (plan.type === 'month') return <MonthEditor plan={plan} today={today} />;
  const isActive = s.activePlanId === plan.id;
  const info = isActive ? dayInfo(s, today, today) : null;
  const todayIdx = info && (info.kind === 'train' || info.kind === 'rest') ? info.index : -1;

  return (
    <div className="screen">
      <div style={{ paddingTop: 6 }}>
        <div className="flex" style={{ gap: 10, marginBottom: 14 }}><Back label="Plans" /><span className="badge">{TYPE_LABEL[plan.type]}</span></div>
        <EditableTitle value={plan.name} label="plan" onChange={v => s.patchPlan(plan.id, { name: v })} />
      </div>

      <PlanStatus plan={plan} isActive={isActive} activeName={s.plans.find(p => p.id === s.activePlanId)?.name} onUse={() => s.setActivePlan(plan.id)} />

      <div className="flex note" style={{ gap: 8, alignItems: 'flex-start', padding: '0 2px' }}>
        <Info size={14} style={{ flexShrink: 0, marginTop: 1 }} /><span>{TYPE_HELP[plan.type]}</span>
      </div>

      <Card className="list">
        {plan.days.map((d, i) => (
          <div key={i} className="row tap" style={{ opacity: d.rest ? 0.55 : 1 }} onClick={() => nav({ openDay: i })}>
            <div style={{ width: 3, alignSelf: 'stretch', borderRadius: 999, background: d.rest ? 'rgba(255,255,255,0.08)' : 'var(--lime)', flexShrink: 0 }} />
            <div className="grow">
              <div style={{ fontSize: 14, fontWeight: 600, color: d.rest ? '#666' : '#f2f3f5' }}>
                {d.label}
                {todayIdx === i && <span style={{ color: 'var(--lime)', fontSize: 10.5, fontWeight: 700, letterSpacing: '.06em', marginLeft: 8 }}>{plan.type === 'split' ? 'NEXT UP' : 'TODAY'}</span>}
              </div>
              <div style={{ fontSize: 12, marginTop: 2, color: d.rest ? '#6a6b6d' : (d.ex.length ? 'var(--lime)' : '#969799') }}>
                {d.rest ? 'Rest day' : d.ex.length ? d.ex.length + ' exercises' : 'Empty — tap to add exercises'}
              </div>
            </div>
            {d.rest && <Moon size={14} color="#444" />}
            <Chev size={14} />
          </div>
        ))}
      </Card>

      {plan.type === 'split' && (
        <Card>
          <div style={{ fontSize: 14, fontWeight: 700 }}>Rest days</div>
          <div className="small" style={{ marginTop: 3, lineHeight: 1.45 }}>Tap the days you never train. The cycle waits on them, so no workout is skipped.</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6, marginTop: 12 }}>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, wd) => {
              const on = (plan.restDays || []).includes(wd);
              return <button key={wd} onClick={() => s.toggleCycleRest(plan.id, wd)} aria-pressed={on} aria-label={`${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][wd]} ${on ? 'rest' : 'train'}`}
                style={{ height: 44, borderRadius: 12, fontWeight: 800, fontSize: 14, background: on ? '#242527' : '#0a0b0d', color: on ? '#f2f3f5' : '#6a6b6d', border: '1.5px solid ' + (on ? '#6a6b6d' : '#242527'), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
                {l}{on && <Moon size={11} />}
              </button>;
            })}
          </div>
        </Card>
      )}

      {plan.type !== 'weekly' && (
        <button className="btn2 outline" style={{ flex: 'none' }} onClick={() => s.addDay(plan.id)}>
          {plan.type === 'split' ? '+ Add workout to cycle' : '+ Add day'}
        </button>
      )}

    </div>
  );
}

function DayEditor({ planId, di, ym }) {
  const s = useData();
  const ui = useUI();
  const [adding, setAdding] = useState(false);
  const [custom, setCustom] = useState('');
  const [flash, setFlash] = useState(null);
  const [err, setErr] = useState('');
  const plan = s.plans.find(p => p.id === planId);
  const isMonth = plan?.type === 'month';
  const day = plan ? (planDays(plan, ym) || [])[di] : null;
  const sort = useDragSort(day?.ex.length || 0, (from, to) => {
    const ex = day.ex.slice();
    const [moved] = ex.splice(from, 1);
    ex.splice(to, 0, moved);
    s.patchDay(plan.id, di, { ex }, ym);
  });
  useEffect(() => { if (!flash) return; const id = setTimeout(() => setFlash(null), 1600); return () => clearTimeout(id); }, [flash]);
  if (!day) return null;
  const patchDay = p => s.patchDay(plan.id, di, p, ym);
  const patchEx = (ei, p) => { const ex = day.ex.slice(); ex[ei] = { ...ex[ei], ...p }; patchDay({ ex }); };
  const has = name => day.ex.some(e => e.name.trim().toLowerCase() === name.trim().toLowerCase());
  const addEx = name => {
    if (has(name)) { setErr(`“${name}” is already in this day.`); return false; }
    setErr('');
    patchDay({ ex: day.ex.concat([{ name, sets: '3' }]) });
    if (!MUSCLE[name]) resolveMuscles([name]);
    setFlash(name);
    if (navigator.vibrate) navigator.vibrate(10);
    return true;
  };
  const addCustom = () => { if (custom.trim() && addEx(canonicalName(s, custom, LIB))) setCustom(''); };
  const picks = exercisePicks(s, custom, LIB, muscleOf, 5, day.ex.map(e => e.name));
  const exact = custom.trim() && picks.some(([n]) => n.toLowerCase() === custom.trim().toLowerCase());
  const editableLabel = plan.type !== 'weekly' && !isMonth;
  const dateKey = isMonth ? ym + '-' + String(di + 1).padStart(2, '0') : null;
  const unit = plan.type === 'split' ? 'workout' : 'day';

  return (
    <div className="screen">
      <div style={{ paddingTop: 6 }}>
        <div style={{ marginBottom: 14 }}><Back label={plan.name} /></div>
        <div className="between">
          <div className="grow">
            {editableLabel
              ? <EditableTitle value={day.label} label={unit} onChange={v => patchDay({ label: v })} />
              : <div className="h1x">{day.label}</div>}
          </div>
          <button className="flex" style={{ gap: 8, flexShrink: 0 }} onClick={() => patchDay({ rest: !day.rest })}>
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.06em', color: day.rest ? 'var(--lime)' : '#6a6b6d' }}>REST DAY</span>
            <div className={'toggle' + (day.rest ? ' on' : '')}><div /></div>
          </button>
        </div>
        {dateKey && <div style={{ fontSize: 13, color: '#969799', marginTop: 4 }}>{DOW_LONG[fromKey(dateKey).getDay()].slice(0, 3)} {di + 1} {monthName(ym)}</div>}
      </div>

      {day.rest ? (
        <Card style={{ textAlign: 'center', padding: '28px 18px' }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>Rest Day</div>
          <div className="small" style={{ marginTop: 4, lineHeight: 1.45 }}>{dateKey ? 'This date is a rest day in your plan.' : plan.type === 'weekly' ? `Every ${day.label} is a rest day in this plan.` : 'This rest day is part of the cycle.'}<br />To skip just one day, use “Rest today” on Today's workout.</div>
        </Card>
      ) : <>
        <Card style={{ padding: '6px 18px' }}>
          {day.ex.map((e, ei) => (
            <div key={ei} ref={sort.ref(ei)} style={{ padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background .4s', ...(flash === e.name ? { background: 'rgb(var(--accent-rgb) / 0.12)', margin: '0 -10px', padding: '12px 10px', borderRadius: 12 } : {}), ...sort.style(ei) }}>
              <div className="between">
                <div className="flex grow" style={{ gap: 6 }}>
                  <button {...sort.handle(ei)} className="grip" style={{ ...sort.handle(ei).style, color: sort.dragging === ei ? 'var(--lime)' : '#6a6b6d' }}><GripVertical size={16} /></button>
                  <div className="grow">
                    <div className="ellipsis" style={{ fontSize: 14, fontWeight: 600 }}>{e.name}</div>
                    <EditableTitle className="muscle-edit" label="muscle group" value={muscleOf(s, e.name) || 'Set muscle group'} onChange={v => s.setMuscle(e.name, v)} />
                  </div>
                </div>
                <button className="xbtn" onClick={() => patchDay({ ex: day.ex.filter((_, j) => j !== ei) })} aria-label="Remove"><X size={14} /></button>
              </div>
              <ExOptions name={e.name} sets={e.sets} onSets={v => patchEx(ei, { sets: String(v) })} />
            </div>
          ))}
          {!day.ex.length && <div className="empty">No exercises yet — tap “+ Add exercise”.</div>}
          {day.ex.length > 1 && <div className="note" style={{ padding: '10px 0 8px', textAlign: 'center' }}>Hold ⋮⋮ and drag to change the order.</div>}
        </Card>
        <div className="btnrow">
          <button className="btn2 solid" onClick={() => { setAdding(a => !a); setErr(''); }}>{adding ? 'Done adding' : '+ Add exercise'}</button>
        </div>
        {adding && (
          <Card style={{ padding: '6px 18px', borderColor: 'rgb(var(--accent-rgb) / 0.25)' }}>
            <div style={{ display: 'flex', gap: 8, padding: '12px 0 8px' }}>
              <input className="input sm" style={{ textAlign: 'left', padding: '10px 12px', fontSize: 13 }} placeholder="Search, or type a new exercise" value={custom}
                onChange={e => { setCustom(e.target.value); setErr(''); }} onKeyDown={e => { if (e.key === 'Enter') addCustom(); }} />
              <button className="btn2 tint" style={{ flex: 'none', padding: '10px 14px' }} onClick={addCustom}>Add</button>
            </div>
            <div style={{ minHeight: 18, paddingBottom: 8, borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              {err ? <span className="err">{err}</span> : flash ? <span className="small" style={{ color: 'var(--lime)' }}>✓ Added {flash}</span> : <span className="note">Tap an exercise to add it.</span>}
            </div>
            {!custom.trim() && <div className="colhead" style={{ padding: '12px 0 2px' }}>RECENT</div>}
            {custom.trim() && !exact && (
              <button className="between" style={{ width: '100%', padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }} onClick={addCustom}>
                <span style={{ fontSize: 13.5, fontWeight: 700 }}>Add “{custom.trim()}”</span><Plus size={15} color="var(--lime)" strokeWidth={2.5} />
              </button>
            )}
            {!picks.length && custom.trim() && <div className="note" style={{ padding: '10px 0' }}>No matches — add it as a new exercise.</div>}
            {picks.map(([name, muscle]) => {
              const added = has(name);
              return (
                <button key={name} className="between" disabled={added} style={{ width: '100%', padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.04)', opacity: added ? 0.45 : 1 }} onClick={() => addEx(name)}>
                  <div><div style={{ fontSize: 13.5, fontWeight: 600 }}>{name}</div><div style={{ fontSize: 11.5, color: '#969799', marginTop: 1 }}>{added ? 'Already added' : muscle}</div></div>
                  {added ? <Check size={15} color="var(--lime)" strokeWidth={2.5} /> : <Plus size={15} color="var(--lime)" strokeWidth={2.5} />}
                </button>
              );
            })}
          </Card>
        )}
      </>}

      {!isCalendarPlan(plan) && plan.days.length > 1 && (
        <button className="linkbtn" style={{ alignSelf: 'center', color: '#e8705f', fontSize: 13, padding: '18px 12px 6px' }} onClick={() => {
          if (confirm(`Remove "${day.label}" from this plan?`)) { s.removeDay(plan.id, di); history.back(); }
        }}>Remove this {unit} from the plan</button>
      )}
    </div>
  );
}

/** Day editor, under each exercise: how many sets, and how it's logged. */
export function ExOptions({ name, sets, onSets }) {
  const s = useData();
  const ty = typeOf(s, name);
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const n = parseInt(sets, 10) || 3;
  const wrap = useRef(null);
  // open the menu upward when there isn't room for it above the tab bar / screen bottom
  const toggle = () => {
    if (!open && wrap.current) {
      const r = wrap.current.getBoundingClientRect();
      const bottomLimit = window.innerHeight - 120;
      setUp(bottomLimit - r.bottom < 400 && r.top > 400);
    }
    setOpen(o => !o);
  };
  useEffect(() => {
    if (!open) return;
    const away = ev => { if (wrap.current && !wrap.current.contains(ev.target)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  return (
    <div ref={wrap} className="exopts">
      <div className="exopt-row">
        <div className="stepper" aria-label="Sets">
          <button onClick={() => onSets(Math.max(1, n - 1))} aria-label="Fewer sets" disabled={n <= 1}>−</button>
          <span><b>{n}</b> {n === 1 ? 'set' : 'sets'}</span>
          <button onClick={() => onSets(Math.min(12, n + 1))} aria-label="More sets" disabled={n >= 12}>+</button>
        </div>
        <button className={'logas' + (ty.type === 'kgreps' ? ' main' : '')} onClick={toggle} aria-expanded={open} aria-label="Log as">
          {TYPE_NAME[ty.type]}{ty.side && ty.type !== 'cardio' ? ' · SIDE' : ''}<span className="car">▾</span>
        </button>
      </div>
      {open && (
        <div className={'logas-menu' + (up ? ' up' : '')} role="menu">
          {EX_TYPES.map(([k, label, ex], idx) => [
            <button key={k} role="menuitemradio" aria-checked={ty.type === k} className={'logas-item' + (idx === 0 ? ' first' : '')}
              onClick={() => { s.setExType(name, { type: k }); setOpen(false); }}>
              <span className="c">{ty.type === k ? '✓' : ''}</span><span className="t">{label}</span><span className="e">{ex}</span>
            </button>,
            idx === 0 && <div key="sep" className="logas-sep" />
          ])}
          {ty.type !== 'cardio' && <>
            <div className="logas-sep" />
            <button className="logas-side" onClick={() => s.setExType(name, { side: !ty.side })}>
              <span><b>Per side</b><small>Left and right, counted as 1 set</small></span>
              <span className={'toggle' + (ty.side ? ' on' : '')}><div /></span>
            </button>
          </>}
        </div>
      )}
    </div>
  );
}

/* ---------------- Month plan: one row per calendar day ---------------- */
function MonthEditor({ plan, today }) {
  const s = useData();
  const ui = useUI();
  const { nav } = useUI.getState();
  const ym = ui.openMonth || ymOf(today);
  const days = planDays(plan, ym);
  const isActive = s.activePlanId === plan.id;
  const thisMonth = ym === ymOf(today);
  const todayRef = useRef(null);
  useEffect(() => { if (todayRef.current) todayRef.current.scrollIntoView({ block: 'center' }); }, [ym]);
  const go = n => useUI.setState({ openMonth: addMonths(ym, n) });
  const keyOf = i => ym + '-' + String(i + 1).padStart(2, '0');
  const prevYm = addMonths(ym, -1), nextYm = addMonths(ym, 1);
  const hasPrev = !!plan.months?.[prevYm], hasNext = !!plan.months?.[nextYm];
  const planned = days ? days.filter(d => !d.rest && d.ex.length).length : 0;
  const doneN = days ? days.filter((d, i) => !d.rest && d.ex.length && workedOn(s, keyOf(i))).length : 0;
  const todayNo = thisMonth ? parseInt(today.slice(8, 10), 10) : 0;

  return (
    <div className="screen">
      <div style={{ paddingTop: 6 }}>
        <div className="flex" style={{ gap: 10, marginBottom: 14 }}><Back label="Plans" /><span className="badge">{TYPE_LABEL.month}</span></div>
        <EditableTitle value={plan.name} label="plan" onChange={v => s.patchPlan(plan.id, { name: v })} />
      </div>

      <PlanStatus plan={plan} isActive={isActive} activeName={s.plans.find(p => p.id === s.activePlanId)?.name} onUse={() => s.setActivePlan(plan.id)} />

      <div className="monthbar">
        <button onClick={() => go(-1)} aria-label="Previous month">‹</button>
        <span>{monthName(ym).toUpperCase()}{days ? ` · ${days.length} DAYS` : ''}</span>
        <button onClick={() => go(1)} aria-label="Next month">›</button>
      </div>

      {!days ? (
        <Card style={{ textAlign: 'center', padding: '26px 18px' }}>
          <div style={{ fontSize: 15, fontWeight: 700 }}>{monthName(ym)} isn't planned yet</div>
          <div className="small" style={{ marginTop: 6, lineHeight: 1.45 }}>Start it with the same days as {monthName(hasPrev ? prevYm : nextYm).split(' ')[0]}, or empty.</div>
          <div className="btnrow" style={{ marginTop: 14 }}>
            {(hasPrev || hasNext) && <button className="btn2 solid" onClick={() => s.setMonth(plan.id, ym, hasPrev ? prevYm : nextYm)}>Copy {monthName(hasPrev ? prevYm : nextYm).split(' ')[0]}</button>}
            <button className="btn2 outline" onClick={() => s.setMonth(plan.id, ym)}>Start empty</button>
          </div>
        </Card>
      ) : <>
        {thisMonth && (
          <div>
            <div className="between" style={{ fontSize: 12, color: '#969799', margin: '0 2px 6px' }}>
              <span>Day <b style={{ color: 'var(--lime)' }}>{todayNo}</b> of {days.length}</span><span>{doneN} of {planned} workouts done</span>
            </div>
            <div style={{ height: 5, background: '#242527', borderRadius: 3, overflow: 'hidden' }}><div style={{ width: (todayNo / days.length * 100) + '%', height: '100%', background: 'var(--lime)' }} /></div>
          </div>
        )}
        <Card className="list">
          {days.map((d, i) => {
            const key = keyOf(i);
            const past = key < today, isToday = key === today;
            const training = !d.rest && d.ex.length > 0;
            const done = training && workedOn(s, key);
            const rested = !!s.restMarks[key];
            const missed = training && past && !done && !rested;
            const sub = d.rest ? 'Rest day' : rested && !done ? 'Rested this day' : !d.ex.length ? (past ? 'Nothing planned' : 'Empty — tap to add exercises') : (missed ? 'Missed · ' : '') + `${d.ex.length} exercise${d.ex.length === 1 ? '' : 's'} · ${muscleList(s, d.ex, 2).join(', ')}`;
            return (
              <div key={i} ref={isToday ? todayRef : null} className="row tap" style={{ opacity: d.rest ? 0.55 : past ? (training ? 0.8 : 0.45) : 1, background: isToday ? 'rgb(var(--accent-rgb) / 0.07)' : undefined }} onClick={() => nav({ openDay: i, openMonth: ym })}>
                <div style={{ width: 3, alignSelf: 'stretch', borderRadius: 999, background: training ? 'var(--lime)' : 'rgba(255,255,255,0.08)', flexShrink: 0 }} />
                <span className="cond" style={{ width: 28, fontSize: 21, color: isToday ? 'var(--lime)' : d.rest ? '#525355' : '#c5c6c8' }}>{i + 1}</span>
                <div className="grow" style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: d.rest ? '#666' : '#f2f3f5' }}>
                    {DOW_LONG[fromKey(key).getDay()].slice(0, 3)} {i + 1} {monthName(ym).slice(0, 3)}
                    {isToday && <span className="todaytag">TODAY</span>}
                  </div>
                  <div className="ellipsis" style={{ fontSize: 12, marginTop: 2, color: missed ? '#ff9a6a' : d.rest ? '#6a6b6d' : (d.ex.length ? '#969799' : '#6a6b6d') }}>{sub}</div>
                </div>
                {done ? <Check size={15} color="var(--lime)" strokeWidth={3} /> : missed ? <X size={15} color="#ff9a6a" strokeWidth={3} /> : d.rest ? <Moon size={14} color="#444" /> : <Chev size={14} />}
              </div>
            );
          })}
        </Card>
        {!hasNext && (
          <button className="btn2 outline" style={{ flex: 'none', borderStyle: 'dashed', color: 'var(--lime)', borderColor: 'rgb(var(--accent-rgb) / 0.45)' }}
            onClick={() => { s.setMonth(plan.id, nextYm, ym); useUI.setState({ openMonth: nextYm }); }}>
            Copy to {monthName(nextYm).split(' ')[0]}
          </button>
        )}
      </>}

    </div>
  );
}

/** Delete a plan, confirmed in the app (not a browser pop-up). */
