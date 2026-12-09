import { useEffect, useRef, useState } from 'react';
import { Clock, Play, Pause, RotateCcw, Moon, Plus, X, GripVertical, Check, Info } from 'lucide-react';
import { useData, useUI } from '../store';
import { Card, Back, Chev, CheckCircle, Bar, Seg, scalePoints, ptsStr, useDragSort, EditableTitle } from '../ui';
import { fmtLong, fmtMD, addDays } from '../dates';
import { dayInfo, dayTitle, badgeText, exerciseHistory, fmt, fmtKg, todayRows } from '../logic';
import { LIB, MUSCLE, TYPE_LABEL, TYPE_HELP, planMeta } from '../data';
import { muscleOf, resolveMuscles, muscleList } from '../muscles';

export default function Workout({ today }) {
  const ui = useUI();
  if (ui.openEx) return <ExerciseDetail name={ui.openEx} from="workout" today={today} />;
  if (ui.workoutView === 'plans') {
    if (ui.openPlan && ui.openDay != null) return <DayEditor planId={ui.openPlan} di={ui.openDay} />;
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
function fillSet(cur, prev, target) {
  const w = cur.w !== '' ? cur.w : (prev?.w || target?.kg || '');
  const r = cur.r !== '' ? cur.r : (/^\d+$/.test(target?.reps || '') ? target.reps : '');
  return { ...cur, w, r, done: true };
}

function Today({ today }) {
  const s = useData();
  const { nav } = useUI.getState();
  const expandEx = useUI(x => x.expandEx);
  const info = dayInfo(s, today, today);

  if (info.kind !== 'train') {
    return (
      <div className="screen">
        <div style={{ marginTop: 6 }}><WorkoutSeg /></div>
        {info.kind === 'rest' ? <>
          <div>
            <div className="between"><span className="eyebrow">{info.restMarked ? 'Resting today' : 'Rest · ' + badgeText(info)}</span><PlanLink plan={info.plan} /></div>
            <h1 className="mega">REST</h1>
            <div style={{ fontSize: 14, color: '#c9c9c0', marginTop: 6 }}>{info.restMarked ? (info.plan.type === 'weekly' ? 'Enjoy your recovery!' : 'Your plan is paused — tomorrow continues where you left off.') : 'Planned rest day. Enjoy your recovery!'}</div>
          </div>
          {info.restMarked && <button className="btn2 solid" style={{ flex: 'none' }} onClick={() => s.toggleRestToday(today)}>UNDO — TRAIN TODAY</button>}
        </> : <>
          <div>
            <div className="eyebrow">{info.kind === 'finished' ? 'Program finished' : 'No plan in use'}</div>
            <h1 className="mega">NO PLAN</h1>
            <div style={{ fontSize: 14, color: '#c9c9c0', marginTop: 6 }}>Open a plan and tap “Use this plan”.</div>
          </div>
          <button className="btn2 solid" style={{ flex: 'none' }} onClick={() => useUI.setState({ workoutView: 'plans' })}>GO TO PLANS</button>
        </>}
      </div>
    );
  }

  const { rows, doneCount, current, meta } = todayRows(s, today, info);
  const allDone = rows.length > 0 && doneCount === rows.length;
  const openName = rows.some(r => r.e.name === expandEx) ? expandEx : current?.e.name;
  const log = s.logs[today];
  const anyLogged = Object.values(log?.sets || {}).some(a => a.some(x => x.done));

  const quick = (row, ev) => {
    ev.stopPropagation();
    const cur = log?.sets[row.e.name] || [];
    if (row.done) { s.setSets(today, meta, row.e.name, cur.map(x => ({ ...x, done: false }))); return; }
    const arr = [];
    for (let i = 0; i < row.need; i++) {
      const c = cur[i] || { w: '', r: '', done: false };
      arr.push(c.done ? c : fillSet(c, arr[i - 1], row.e));
    }
    s.setSets(today, meta, row.e.name, arr);
    if (navigator.vibrate) navigator.vibrate(15);
  };

  let totalSets = 0, volume = 0;
  Object.values(log?.sets || {}).forEach(a => a.forEach(x => { if (x.done) { totalSets++; volume += (parseFloat(x.w) || 0) * (parseInt(x.r, 10) || 0); } }));

  return (
    <div className="screen">
      <div style={{ marginTop: 6 }}><WorkoutSeg /></div>
      <div>
        <div className="between"><span className="eyebrow">{badgeText(info)}</span><PlanLink plan={info.plan} /></div>
        <h1 className="mega">{info.day.label}</h1>
        <div style={{ fontSize: 14, color: '#c9c9c0', marginTop: 6 }}>{muscleList(s, info.day.ex, 4).join(' · ')}</div>
      </div>

      <div>
        <div className="seglist" style={{ gridTemplateColumns: `repeat(${Math.max(1, rows.length)}, minmax(0, 1fr))` }}>
          {rows.map(r => <div key={r.i} className={r.done ? 'on' : ''} />)}
        </div>
        <div className="between" style={{ marginTop: 8, fontSize: 12, fontWeight: 700, color: '#9a9a92' }}>
          <span>{doneCount} OF {rows.length} EXERCISES</span><span style={{ color: '#d4ff3a' }}>{rows.length ? Math.round(doneCount / rows.length * 100) : 0}%</span>
        </div>
      </div>

      {allDone && (
        <div className="card flex" style={{ display: 'flex', gap: 14, background: 'rgba(212,255,58,0.08)', border: '1px solid rgba(212,255,58,0.35)' }}>
          <div className="check on" style={{ width: 40, height: 40 }}><Check size={18} strokeWidth={3.5} /></div>
          <div className="grow">
            <div className="cond" style={{ fontSize: 26, color: '#d4ff3a', lineHeight: 1 }}>WORKOUT COMPLETE</div>
            <div className="small" style={{ marginTop: 3 }}>{totalSets} sets{volume ? ` · ${fmt(volume)} kg lifted` : ''} — nice work!</div>
          </div>
        </div>
      )}

      <div className="card list">
        {rows.length === 0 && <div className="empty">No exercises on this day — add some in Plans.</div>}
        {rows.map(row => row.e.name === openName && !row.e.extra
          ? <ExpandedRow key={row.e.name + row.i} row={row} today={today} meta={meta} />
          : (
            <div key={row.e.name + row.i} className="row tap" onClick={() => useUI.setState({ expandEx: row.e.name })}>
              <span className="rownum">{String(row.i + 1).padStart(2, '0')}</span>
              <div className="grow">
                <div className="rowtitle" style={{ color: row.done ? '#8a8a82' : '#f4f4f0' }}>{row.e.name}</div>
                <div className="rowsub" style={{ color: row.done ? '#6d6d66' : '#9a9a92' }}>{row.e.extra ? 'Logged today · no longer in plan' : `${row.e.sets} × ${row.e.reps}${row.e.kg ? ' · ' + row.e.kg + ' kg' : ''}`}{row.nDone > 0 && !row.done ? ` · ${row.nDone}/${row.need} sets` : ''}</div>
              </div>
              <CheckCircle on={row.done} onClick={ev => quick(row, ev)} />
            </div>
          ))}
      </div>
      {rows.length > 0 && doneCount === 0 && <div className="note" style={{ marginTop: -6, textAlign: 'center' }}>Tick a set as you finish it, or tap ✓ on a row to log it all at your target.</div>}

      <RestTimer />
      {!anyLogged && (
        <button className="btn2 outline" style={{ flex: 'none' }} onClick={() => s.toggleRestToday(today)}>
          Rest today instead{info.plan.type !== 'weekly' ? ' (plan pauses)' : ''}
        </button>
      )}
    </div>
  );
}

function ExpandedRow({ row, today, meta }) {
  const s = useData();
  const { e, i, need } = row;
  const sets = Array.from({ length: need }, (_, k) => row.sets[k] || { w: '', r: '', done: false });
  const active = sets.findIndex(x => !x.done);
  const patch = (k, p) => s.setSet(today, meta, e.name, need, k, p);
  const toggle = k => {
    const cur = sets[k];
    if (!cur.done) {
      patch(k, fillSet(cur, sets[k - 1], e));
      useUI.getState().restRestart();
      if (navigator.vibrate) navigator.vibrate(15);
    } else patch(k, { done: false });
  };
  return (
    <div style={{ padding: 14, background: 'rgba(212,255,58,0.06)', borderBottom: '1px solid #222220' }}>
      <div className="flex" style={{ gap: 12 }}>
        <span className="rownum" style={{ color: '#d4ff3a' }}>{String(i + 1).padStart(2, '0')}</span>
        <div className="grow">
          <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '.1em', color: '#d4ff3a' }}>{row.done ? 'DONE' : `NOW · SET ${active + 1} OF ${need}`}</div>
          <div style={{ fontSize: 17, fontWeight: 800, marginTop: 2 }}>{e.name}</div>
        </div>
        <button className="linkbtn" onClick={() => useUI.getState().nav({ openEx: e.name, exFrom: 'workout' })}>History ›</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '34px minmax(0,1fr) minmax(0,1fr) 40px', gap: 8, alignItems: 'center', marginTop: 12 }}>
        <span className="colhead">SET</span><span className="colhead" style={{ textAlign: 'center' }}>KG</span><span className="colhead" style={{ textAlign: 'center' }}>REPS</span><span />
        {sets.map((st, k) => [
          <span key={'n' + k} className="cond" style={{ fontSize: 20, color: st.done ? '#6d6d66' : k === active ? '#d4ff3a' : '#9a9a92' }}>{k + 1}</span>,
          <input key={'w' + k} className="input num" inputMode="decimal" placeholder={e.kg || '–'} value={st.w} aria-label={`Set ${k + 1} kg`}
            style={{ color: st.done ? '#8a8a82' : '#f4f4f0', borderColor: k === active ? 'rgba(212,255,58,0.5)' : undefined }}
            onChange={ev => patch(k, { w: ev.target.value.replace(',', '.') })} />,
          <input key={'r' + k} className="input num" inputMode="numeric" placeholder={e.reps || '–'} value={st.r} aria-label={`Set ${k + 1} reps`}
            style={{ color: st.done ? '#8a8a82' : '#f4f4f0', borderColor: k === active ? 'rgba(212,255,58,0.5)' : undefined }}
            onChange={ev => patch(k, { r: ev.target.value })} />,
          <button key={'c' + k} aria-label={st.done ? `Undo set ${k + 1}` : `Finish set ${k + 1}`} onClick={() => toggle(k)}
            style={{ width: 38, height: 38, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: st.done ? '#d4ff3a' : 'transparent', border: '2px solid ' + (st.done ? '#d4ff3a' : '#33332e'), color: '#0b0b0b', transition: 'all .15s' }}>
            <Check size={15} strokeWidth={3.5} />
          </button>
        ])}
      </div>
    </div>
  );
}

function PlanLink({ plan }) {
  return (
    <button className="linkbtn ellipsis" style={{ maxWidth: '55%' }}
      onClick={() => { useUI.setState({ workoutView: 'plans' }); useUI.getState().nav({ openPlan: plan.id, openDay: null }); }}>
      {plan.name} ›
    </button>
  );
}

const mmss = sec => { const a = Math.abs(sec); return String(Math.floor(a / 60)).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0'); };

function RestTimer() {
  const rest = useUI(s => s.rest);
  const target = useData(s => s.restTarget || 90);
  const [, tick] = useState(0);
  const buzzed = useRef(false);
  useEffect(() => {
    if (!rest.start) return;
    const id = setInterval(() => tick(x => x + 1), 250);
    return () => clearInterval(id);
  }, [rest.start]);
  const elapsed = Math.floor(rest.acc + (rest.start ? (Date.now() - rest.start) / 1000 : 0));
  const left = target - elapsed;
  const over = left <= 0 && elapsed > 0;
  useEffect(() => {
    if (elapsed === 0) buzzed.current = false;
    if (over && rest.start && !buzzed.current) { buzzed.current = true; if (navigator.vibrate) navigator.vibrate([250, 120, 250]); }
  });
  const { restToggle, restReset } = useUI.getState();
  return (
    <div className="card">
      <div className="flex" style={{ gap: 12 }}>
        <div className="grow">
          <div className="label">{over ? 'Rest over — go!' : 'Rest'}</div>
          <div className="cond num" style={{ fontSize: 54, lineHeight: 1, color: over ? '#f4f4f0' : '#d4ff3a' }}>{over ? '+' + mmss(-left) : mmss(left)}</div>
        </div>
        <button className="roundbtn lime" onClick={restToggle} aria-label={rest.start ? 'Pause' : 'Start'}>
          {rest.start ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
        </button>
        <button className="roundbtn" style={{ color: '#c9c9c0' }} onClick={restReset} aria-label="Reset"><RotateCcw size={18} /></button>
      </div>
      <div style={{ marginTop: 12 }}><Bar h={6} pct={Math.min(1, elapsed / target) * 100} /></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 6, marginTop: 12 }}>
        {[60, 90, 120, 180].map(v => (
          <button key={v} className={'pill-opt' + (target === v ? ' on' : '')} style={{ textAlign: 'center', padding: '8px 0', border: 0, background: target === v ? '#d4ff3a' : '#232320', fontWeight: 800 }}
            onClick={() => useData.getState().setSettings({ restTarget: v })}>{v < 120 ? v + 'S' : v / 60 + ' MIN'}</button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Exercise detail ---------------- */
export function ExerciseDetail({ name, from, today }) {
  const s = useData();
  const info = dayInfo(s, today, today);
  const target = from === 'workout' && info.kind === 'train' ? info.day.ex.find(e => e.name === name) : null;
  const hist = exerciseHistory(s, name);

  const n = target ? (parseInt(target.sets, 10) || 3) : 0;
  const logged = s.logs[today]?.sets[name] || [];
  const sets = Array.from({ length: n }, (_, i) => logged[i] || { w: '', r: '', done: false });
  const meta = info.kind === 'train' ? { plan: info.plan.name, label: info.day.label } : {};
  const patch = (i, p) => s.setSet(today, meta, name, n, i, p);
  const toggle = i => {
    const cur = sets[i];
    const p = { done: !cur.done };
    if (!cur.done) {
      if (cur.w === '') { const prevW = i > 0 ? sets[i - 1].w : ''; if (prevW || target.kg) p.w = prevW || target.kg; }
      if (cur.r === '' && /^\d+$/.test(target.reps)) p.r = target.reps;
      useUI.getState().restRestart();
    }
    patch(i, p);
  };

  return (
    <div className="screen">
      <div style={{ paddingTop: 6 }}>
        <div className="between" style={{ marginBottom: 14 }}>
          {from === 'workout' && info.kind === 'train' ? <span className="badge">{badgeText(info)}</span> : <span className="badge">{muscleOf(s, name) || 'Exercise'}</span>}
          <Back label={from === 'progress' ? 'Progress' : 'Workout'} />
        </div>
        <div className="h1x">{name}</div>
        {target && <div className="sub" style={{ marginTop: 4 }}>{target.sets} × {target.reps}{target.kg && <> @ <span style={{ color: '#d4ff3a' }}>{target.kg} kg</span></>}</div>}
      </div>

      {target && (
        <Card className="compact">
          <div style={{ display: 'grid', gridTemplateColumns: '34px 1fr 1fr 34px', gap: 10, alignItems: 'center' }}>
            <span className="colhead">SET</span>
            <span className="colhead" style={{ textAlign: 'center' }}>WEIGHT</span>
            <span className="colhead" style={{ textAlign: 'center' }}>REPS</span><span />
          </div>
          {sets.map((st, i) => (
            <div key={i} style={{ display: 'grid', gridTemplateColumns: '34px 1fr 1fr 34px', gap: 10, alignItems: 'center', marginTop: 12 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: '#9a9a92' }}>{i + 1}</span>
              <input className="input num" inputMode="decimal" placeholder={target.kg || '-'} value={st.w} style={{ color: st.done ? '#666' : '#f4f4f0' }}
                onChange={e => patch(i, { w: e.target.value.replace(',', '.') })} />
              <input className="input num" inputMode="numeric" placeholder={target.reps || '-'} value={st.r} style={{ color: st.done ? '#666' : '#f4f4f0' }}
                onChange={e => patch(i, { r: e.target.value })} />
              <CheckCircle on={st.done} onClick={() => toggle(i)} />
            </div>
          ))}
          <div className="note" style={{ marginTop: 12 }}>Tick a set to log it — empty fields use the target, and the rest timer restarts.</div>
        </Card>
      )}
      {target && <RestTimer />}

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
            {grid.map((g, k) => <span key={k} style={{ position: 'absolute', right: 0, top: (g.y / 110 * 100) + '%', transform: 'translateY(-50%)', fontSize: 9, fontWeight: 600, color: '#6d6d66', whiteSpace: 'nowrap' }}>{g.label}</span>)}
          </div>
          <div className="grow">
            <svg width="100%" height="110" viewBox="0 0 300 110" preserveAspectRatio="none" style={{ display: 'block', overflow: 'visible' }}>
              {grid.map((g, k) => <line key={k} x1="0" x2="300" y1={g.y} y2={g.y} stroke="rgba(255,255,255,0.06)" vectorEffect="non-scaling-stroke" />)}
              {pts.length > 1 && <polyline points={ptsStr(pts)} fill="none" stroke="#d4ff3a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
            </svg>
            {/* dots drawn in HTML so they stay round with preserveAspectRatio=none */}
            <div style={{ position: 'relative', height: 0 }}>
              {pts.map((p, k) => <span key={k} style={{ position: 'absolute', left: (p.x / 300 * 100) + '%', top: -110 + p.y, width: 7, height: 7, marginLeft: -3.5, marginTop: -3.5, borderRadius: '50%', background: '#0b0b0b', border: '1.5px solid #d4ff3a' }} />)}
            </div>
          </div>
        </div>
        <div className="between" style={{ fontSize: 9.5, fontWeight: 600, color: '#6d6d66', marginTop: 6, paddingLeft: 48 }}>
          <span>{fmtMD(since)}</span><span>{fmtMD(today)}</span>
        </div>
      </>
    );
  }
  const logRows = [...hist].reverse().slice(0, 30).flatMap(h => h.sets.map((x, k) => ({ key: h.date + k, date: k === 0 ? fmtMD(h.date) : '', set: x.set, kg: x.w || '–', reps: x.r || '–' })));

  return (
    <Card className="compact">
      <div className="between" style={{ alignItems: 'baseline' }}>
        <span className="label" style={{ color: '#d4ff3a' }}>Exercise history</span>
        {pr != null && <span style={{ fontSize: 11, color: '#9a9a92' }}>PR <span style={{ color: '#f4f4f0', fontWeight: 700 }}>{fmtKg(pr)} kg</span></span>}
      </div>
      <div style={{ fontSize: 11, color: '#6d6d66', marginTop: 2 }}>Last 30 days · top set weight</div>
      {chart || <div className="empty">No sets logged yet. Finish a set to start your history.</div>}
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
                <span style={{ color: '#9a9a92', textAlign: 'center' }}>{r.set}</span>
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
  return (
    <div className="screen">
      <div style={{ marginTop: 6 }}><WorkoutSeg /></div>
      <div className="between" style={{ marginTop: 2 }}>
        <div className="h1">Plans</div>
        <button className="iconbtn" onClick={() => nav({ sheet: 'plan' })} aria-label="New plan"><Plus size={20} strokeWidth={2.5} /></button>
      </div>
      <div className="note" style={{ marginTop: -6 }}>Your <b style={{ color: '#d4ff3a' }}>In use</b> plan decides what shows up in Today's workout.</div>
      {[...s.plans].sort((a, b) => (b.id === s.activePlanId) - (a.id === s.activePlanId)).map(p => {
        const active = s.activePlanId === p.id;
        return (
          <Card key={p.id} className="compact" onClick={() => nav({ openPlan: p.id, openDay: null })}
            style={{ display: 'flex', alignItems: 'center', gap: 14, borderColor: active ? 'rgba(212,255,58,0.35)' : undefined }}>
            <div className="grow">
              <div className="ellipsis" style={{ fontSize: 15, fontWeight: 700 }}>{p.name}</div>
              <div className="small" style={{ marginTop: 3 }}>{planMeta(p)}</div>
            </div>
            {active
              ? <span className="badge green" style={{ fontSize: 10, letterSpacing: '.06em' }}>IN USE</span>
              : <span className="badge" style={{ fontSize: 10, letterSpacing: '.06em' }}>{TYPE_LABEL[p.type]}</span>}
            <Chev />
          </Card>
        );
      })}
      {s.plans.length === 0 && <div className="empty">No plans yet — tap + to create one.</div>}
    </div>
  );
}

function PlanStatus({ plan, isActive, activeName, onUse }) {
  const [confirming, setConfirming] = useState(false);
  if (isActive) return (
    <Card className="compact flex" style={{ display: 'flex', gap: 12, borderColor: 'rgba(212,255,58,0.35)', background: 'rgba(212,255,58,0.05)' }}>
      <div className="check on" style={{ width: 24, height: 24 }}><Check size={13} strokeWidth={3} /></div>
      <div className="grow">
        <div style={{ fontSize: 13.5, fontWeight: 700, color: '#d4ff3a' }}>In use</div>
        <div style={{ fontSize: 11.5, color: '#9a9a92', marginTop: 2 }}>Today's workout comes from this plan.</div>
      </div>
    </Card>
  );
  return (
    <Card className="compact">
      {!confirming ? (
        <div className="flex" style={{ gap: 14 }}>
          <div className="grow">
            <div style={{ fontSize: 13.5, fontWeight: 700 }}>Not in use</div>
            <div style={{ fontSize: 11.5, color: '#9a9a92', marginTop: 2 }}>{activeName ? <>Today's workout currently comes from <b style={{ color: '#ccc' }}>{activeName}</b>.</> : 'No plan is in use yet.'}</div>
          </div>
          <button className="btn2 solid" style={{ flex: 'none', padding: '10px 16px' }} onClick={() => setConfirming(true)}>Use this plan</button>
        </div>
      ) : (
        <div>
          <div style={{ fontSize: 13.5, fontWeight: 700 }}>Start “{plan.name}” today?</div>
          <div style={{ fontSize: 11.5, color: '#9a9a92', marginTop: 4, lineHeight: 1.45 }}>
            Today's workout will switch to this plan, starting from its first day.{activeName ? ` “${activeName}” stops being used.` : ''} All your logged workouts stay saved.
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
            <div style={{ width: 3, alignSelf: 'stretch', borderRadius: 999, background: d.rest ? 'rgba(255,255,255,0.08)' : '#d4ff3a', flexShrink: 0 }} />
            <div className="grow">
              <div style={{ fontSize: 14, fontWeight: 600, color: d.rest ? '#666' : '#f4f4f0' }}>
                {d.label}
                {todayIdx === i && <span style={{ color: '#d4ff3a', fontSize: 10.5, fontWeight: 700, letterSpacing: '.06em', marginLeft: 8 }}>{plan.type === 'split' ? 'NEXT UP' : 'TODAY'}</span>}
              </div>
              <div style={{ fontSize: 12, marginTop: 2, color: d.rest ? '#6d6d66' : (d.ex.length ? '#d4ff3a' : '#9a9a92') }}>
                {d.rest ? 'Rest day' : d.ex.length ? d.ex.length + ' exercises' : 'Empty — tap to add exercises'}
              </div>
            </div>
            {d.rest && <Moon size={14} color="#444" />}
            <Chev size={14} />
          </div>
        ))}
      </Card>

      {plan.type !== 'weekly' && (
        <button className="btn2 outline" style={{ flex: 'none' }} onClick={() => s.addDay(plan.id)}>
          {plan.type === 'split' ? '+ Add workout to cycle' : '+ Add day'}
        </button>
      )}

      <button className="btn2 danger" style={{ flex: 'none', marginTop: 8 }} onClick={() => {
        if (confirm(`Delete "${plan.name}"? Your logged workouts are kept.`)) { s.deletePlan(plan.id); history.back(); }
      }}>Delete plan</button>
    </div>
  );
}

function DayEditor({ planId, di }) {
  const s = useData();
  const ui = useUI();
  const [adding, setAdding] = useState(false);
  const [custom, setCustom] = useState('');
  const [flash, setFlash] = useState(null);
  const [err, setErr] = useState('');
  const plan = s.plans.find(p => p.id === planId);
  const day = plan?.days[di];
  const sort = useDragSort(day?.ex.length || 0, (from, to) => {
    const ex = day.ex.slice();
    const [moved] = ex.splice(from, 1);
    ex.splice(to, 0, moved);
    s.patchDay(plan.id, di, { ex });
  });
  useEffect(() => { if (!flash) return; const id = setTimeout(() => setFlash(null), 1600); return () => clearTimeout(id); }, [flash]);
  if (!day) return null;
  const patchDay = p => s.patchDay(plan.id, di, p);
  const patchEx = (ei, p) => { const ex = day.ex.slice(); ex[ei] = { ...ex[ei], ...p }; patchDay({ ex }); };
  const has = name => day.ex.some(e => e.name.trim().toLowerCase() === name.trim().toLowerCase());
  const addEx = name => {
    if (has(name)) { setErr(`“${name}” is already in this day.`); return false; }
    setErr('');
    patchDay({ ex: day.ex.concat([{ name, sets: '3', reps: '12', kg: '' }]) });
    if (!MUSCLE[name]) resolveMuscles([name]);
    setFlash(name);
    if (navigator.vibrate) navigator.vibrate(10);
    return true;
  };
  const addCustom = () => { if (custom.trim() && addEx(custom.trim())) setCustom(''); };
  const prev = di > 0 ? plan.days[di - 1] : null;
  const canCopyPrev = prev && !prev.rest && prev.ex.length;
  const editableLabel = plan.type !== 'weekly';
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
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.06em', color: day.rest ? '#d4ff3a' : '#6d6d66' }}>REST DAY</span>
            <div className={'toggle' + (day.rest ? ' on' : '')}><div /></div>
          </button>
        </div>
      </div>

      {day.rest ? (
        <Card style={{ textAlign: 'center', padding: '28px 18px' }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>Rest Day</div>
          <div className="small" style={{ marginTop: 4, lineHeight: 1.45 }}>This is always a rest day in this plan.<br />To skip just one day, use “Rest today” on Today's workout.</div>
        </Card>
      ) : <>
        <Card style={{ padding: '6px 18px' }}>
          {day.ex.map((e, ei) => (
            <div key={ei} ref={sort.ref(ei)} style={{ padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background .4s', ...(flash === e.name ? { background: 'rgba(212,255,58,0.12)', margin: '0 -10px', padding: '12px 10px', borderRadius: 12 } : {}), ...sort.style(ei) }}>
              <div className="between">
                <div className="flex grow" style={{ gap: 6 }}>
                  <button {...sort.handle(ei)} className="grip" style={{ ...sort.handle(ei).style, color: sort.dragging === ei ? '#d4ff3a' : '#6d6d66' }}><GripVertical size={16} /></button>
                  <div className="grow">
                    <div className="ellipsis" style={{ fontSize: 14, fontWeight: 600 }}>{e.name}</div>
                    {MUSCLE[e.name]
                      ? <div style={{ fontSize: 11.5, color: '#9a9a92', marginTop: 1 }}>{MUSCLE[e.name]}</div>
                      : <EditableTitle className="muscle-edit" label="muscle group" value={muscleOf(s, e.name) || 'Set muscle group'} onChange={v => s.setMuscle(e.name, v)} />}
                  </div>
                </div>
                <button className="xbtn" onClick={() => patchDay({ ex: day.ex.filter((_, j) => j !== ei) })} aria-label="Remove"><X size={14} /></button>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                {[['sets', 'numeric'], ['reps', 'text'], ['kg', 'decimal']].map(([k, mode]) => (
                  <div key={k} style={{ flex: 1, minWidth: 0 }}>
                    <input className="input sm" inputMode={mode} placeholder={k} value={e[k]} onChange={ev => patchEx(ei, { [k]: ev.target.value.replace(',', '.') })} />
                    <div style={{ textAlign: 'center', fontSize: 9, fontWeight: 700, letterSpacing: '.1em', color: '#6d6d66', marginTop: 4 }}>{k.toUpperCase()}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {!day.ex.length && <div className="empty">No exercises yet — tap “+ Add exercise”.</div>}
          {day.ex.length > 1 && <div className="note" style={{ padding: '10px 0 8px', textAlign: 'center' }}>Hold ⋮⋮ and drag to change the order.</div>}
        </Card>
        <div className="btnrow">
          {canCopyPrev ? <button className="btn2 tint" onClick={() => patchDay({ ex: prev.ex.map(x => ({ ...x })) })}>Copy previous {unit}</button> : null}
          <button className="btn2 solid" onClick={() => { setAdding(a => !a); setErr(''); }}>{adding ? 'Done adding' : '+ Add exercise'}</button>
        </div>
        <div className="btnrow">
          <button className="btn2 outline" onClick={() => ui.nav({ sheet: 'copy' })}>Copy exercises from…</button>
          {day.ex.length > 0 && <button className="btn2 tint" onClick={() => ui.nav({ sheet: 'save' })}>Save as template</button>}
        </div>
        {adding && (
          <Card style={{ padding: '6px 18px', borderColor: 'rgba(212,255,58,0.25)' }}>
            <div style={{ display: 'flex', gap: 8, padding: '12px 0 8px' }}>
              <input className="input sm" style={{ textAlign: 'left', padding: '10px 12px', fontSize: 13 }} placeholder="Custom exercise name…" value={custom}
                onChange={e => { setCustom(e.target.value); setErr(''); }} onKeyDown={e => { if (e.key === 'Enter') addCustom(); }} />
              <button className="btn2 tint" style={{ flex: 'none', padding: '10px 14px' }} onClick={addCustom}>Add</button>
            </div>
            <div style={{ minHeight: 18, paddingBottom: 8, borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              {err ? <span className="err">{err}</span> : flash ? <span className="small" style={{ color: '#d4ff3a' }}>✓ Added {flash}</span> : <span className="note">Tap an exercise to add it.</span>}
            </div>
            {LIB.map(([name, muscle]) => {
              const added = has(name);
              return (
                <button key={name} className="between" disabled={added} style={{ width: '100%', padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.04)', opacity: added ? 0.45 : 1 }} onClick={() => addEx(name)}>
                  <div><div style={{ fontSize: 13.5, fontWeight: 600 }}>{name}</div><div style={{ fontSize: 11.5, color: '#9a9a92', marginTop: 1 }}>{added ? 'Already added' : muscle}</div></div>
                  {added ? <Check size={15} color="#d4ff3a" strokeWidth={2.5} /> : <Plus size={15} color="#d4ff3a" strokeWidth={2.5} />}
                </button>
              );
            })}
          </Card>
        )}
      </>}

      {plan.type !== 'weekly' && plan.days.length > 1 && (
        <button className="btn2 danger" style={{ flex: 'none', marginTop: 8 }} onClick={() => {
          if (confirm(`Remove "${day.label}" from this plan?`)) { s.removeDay(plan.id, di); history.back(); }
        }}>Remove this {unit}</button>
      )}
    </div>
  );
}
