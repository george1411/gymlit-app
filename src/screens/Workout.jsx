import { useEffect, useState } from 'react';
import { Clock, Play, Pause, RotateCcw, Moon, Plus, X, GripVertical, Check } from 'lucide-react';
import { useData, useUI } from '../store';
import { Card, Back, Chev, CheckCircle, Bar, Seg, scalePoints, ptsStr, useDragSort } from '../ui';
import { fmtLong, fmtMD, addDays } from '../dates';
import { dayInfo, dayTitle, exerciseHistory, fmtKg } from '../logic';
import { LIB, MUSCLE, TYPE_LABEL, planMeta } from '../data';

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
function Today({ today }) {
  const s = useData();
  const { nav } = useUI.getState();
  const info = dayInfo(s, today, today);

  if (info.kind !== 'train') {
    return (
      <div className="screen">
        <div style={{ marginTop: 6 }}><WorkoutSeg /></div>
        {info.kind === 'rest' ? <>
          <div><span className="badge grey">Rest · Day {info.dayNo}</span>
            <div className="h1x upper" style={{ marginTop: 12 }}>Rest Day</div>
            <div className="sub" style={{ marginTop: 3 }}>{fmtLong(today)}</div><PlanLink plan={info.plan} /></div>
          <Card style={{ textAlign: 'center', padding: '28px 18px' }}>
            <Moon size={22} color="#888" />
            <div style={{ fontSize: 14, fontWeight: 700, marginTop: 8 }}>No workout today</div>
            <div className="small" style={{ marginTop: 4 }}>Enjoy your recovery!</div>
            {info.restMarked && <button className="btn2 tint" style={{ marginTop: 16, padding: '10px 20px', flex: 'none' }}
              onClick={() => s.toggleRestToday(today)}>Resume — train today</button>}
          </Card>
        </> : <>
          <div className="h1x upper">Today's Workout</div>
          <Card style={{ textAlign: 'center', padding: '28px 18px' }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>{info.kind === 'finished' ? 'You finished this program' : 'No active plan'}</div>
            <div className="small" style={{ marginTop: 4 }}>Pick a plan and set it as active.</div>
            <button className="btn2 solid" style={{ marginTop: 16, padding: '10px 20px', flex: 'none' }}
              onClick={() => useUI.setState({ workoutView: 'plans' })}>Go to Plans</button>
          </Card>
        </>}
      </div>
    );
  }

  const log = s.logs[today];
  const rows = info.day.ex.map((e, i) => {
    const sets = log?.sets[e.name] || [];
    const need = parseInt(e.sets, 10) || 3;
    const done = sets.filter(x => x.done).length >= need;
    return { e, i, done, nDone: sets.filter(x => x.done).length, need };
  });
  const doneCount = rows.filter(r => r.done).length;

  return (
    <div className="screen">
      <div style={{ marginTop: 6 }}><WorkoutSeg /></div>
      <div>
        <span className="badge">{info.day.label} · Day {info.dayNo}</span>
        <div className="h1x upper" style={{ fontSize: 25, marginTop: 12 }}>Today's Workout</div>
        <div className="sub" style={{ marginTop: 3 }}>{fmtLong(today)} · {doneCount} of {rows.length} done</div>
        <PlanLink plan={info.plan} />
      </div>
      <Bar pct={rows.length ? doneCount / rows.length * 100 : 0} />
      <Card className="list">
        {rows.length === 0 && <div className="empty">No exercises on this day — add some in Plans.</div>}
        {rows.map(({ e, i, done, nDone, need }) => (
          <div key={e.name + i} className="row tap" onClick={() => nav({ openEx: e.name, exFrom: 'workout' })}>
            <span className="rownum">{String(i + 1).padStart(2, '0')}</span>
            <div className="grow">
              <div className="rowtitle" style={{ color: done ? '#888' : '#f0f0f0' }}>{e.name}</div>
              <div className="rowsub">{e.sets} × {e.reps}{e.kg ? ' · ' + e.kg + ' kg' : ''}{nDone > 0 && !done ? ` · ${nDone}/${need} sets` : ''}</div>
            </div>
            <div className={'check' + (done ? ' on' : '')}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg></div>
          </div>
        ))}
      </Card>
      <RestTimer />
      {info.plan.type === 'split' && doneCount === 0 && (
        <button className="btn2 outline" style={{ flex: 'none' }} onClick={() => s.toggleRestToday(today)}>Rest today instead</button>
      )}
    </div>
  );
}

function PlanLink({ plan }) {
  return (
    <button className="flex" style={{ gap: 4, marginTop: 8, fontSize: 12, fontWeight: 600, color: '#a5b4fc' }}
      onClick={() => { useUI.setState({ workoutView: 'plans' }); useUI.getState().nav({ openPlan: plan.id, openDay: null }); }}>
      From plan: {plan.name} <Chev size={13} color="#a5b4fc" />
    </button>
  );
}

function RestTimer() {
  const rest = useUI(s => s.rest);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!rest.start) return;
    const id = setInterval(() => tick(x => x + 1), 250);
    return () => clearInterval(id);
  }, [rest.start]);
  const sec = Math.floor(rest.acc + (rest.start ? (Date.now() - rest.start) / 1000 : 0));
  const disp = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  const { restToggle, restReset } = useUI.getState();
  return (
    <Card className="compact" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: rest.start ? '#a5b4fc' : '#888' }}>
        <Clock size={18} />
      </div>
      <div className="grow">
        <div className="label">Rest</div>
        <div className="num" style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-.02em' }}>{disp}</div>
      </div>
      <button className="roundbtn" onClick={restToggle} aria-label={rest.start ? 'Pause' : 'Start'}>
        {rest.start ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
      </button>
      <button className="roundbtn" style={{ color: '#888' }} onClick={restReset} aria-label="Reset"><RotateCcw size={14} /></button>
    </Card>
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
          {from === 'workout' && info.kind === 'train' ? <span className="badge">{info.day.label} · Day {info.dayNo}</span> : <span className="badge">{MUSCLE[name] || 'Exercise'}</span>}
          <Back label={from === 'progress' ? 'Progress' : 'Workout'} />
        </div>
        <div className="h1x">{name}</div>
        {target && <div className="sub" style={{ marginTop: 4 }}>{target.sets} × {target.reps}{target.kg && <> @ <span style={{ color: '#a5b4fc' }}>{target.kg} kg</span></>}</div>}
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
              <span style={{ fontSize: 13, fontWeight: 700, color: '#888' }}>{i + 1}</span>
              <input className="input num" inputMode="decimal" placeholder={target.kg || '-'} value={st.w} style={{ color: st.done ? '#666' : '#f0f0f0' }}
                onChange={e => patch(i, { w: e.target.value.replace(',', '.') })} />
              <input className="input num" inputMode="numeric" placeholder={target.reps || '-'} value={st.r} style={{ color: st.done ? '#666' : '#f0f0f0' }}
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
            {grid.map((g, k) => <span key={k} style={{ position: 'absolute', right: 0, top: (g.y / 110 * 100) + '%', transform: 'translateY(-50%)', fontSize: 9, fontWeight: 600, color: '#555', whiteSpace: 'nowrap' }}>{g.label}</span>)}
          </div>
          <div className="grow">
            <svg width="100%" height="110" viewBox="0 0 300 110" preserveAspectRatio="none" style={{ display: 'block', overflow: 'visible' }}>
              {grid.map((g, k) => <line key={k} x1="0" x2="300" y1={g.y} y2={g.y} stroke="rgba(255,255,255,0.06)" vectorEffect="non-scaling-stroke" />)}
              {pts.length > 1 && <polyline points={ptsStr(pts)} fill="none" stroke="#a5b4fc" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
            </svg>
            {/* dots drawn in HTML so they stay round with preserveAspectRatio=none */}
            <div style={{ position: 'relative', height: 0 }}>
              {pts.map((p, k) => <span key={k} style={{ position: 'absolute', left: (p.x / 300 * 100) + '%', top: -110 + p.y, width: 7, height: 7, marginLeft: -3.5, marginTop: -3.5, borderRadius: '50%', background: '#0f0f14', border: '1.5px solid #a5b4fc' }} />)}
            </div>
          </div>
        </div>
        <div className="between" style={{ fontSize: 9.5, fontWeight: 600, color: '#555', marginTop: 6, paddingLeft: 48 }}>
          <span>{fmtMD(since)}</span><span>{fmtMD(today)}</span>
        </div>
      </>
    );
  }
  const logRows = [...hist].reverse().slice(0, 30).flatMap(h => h.sets.map((x, k) => ({ key: h.date + k, date: k === 0 ? fmtMD(h.date) : '', set: x.set, kg: x.w || '–', reps: x.r || '–' })));

  return (
    <Card className="compact">
      <div className="between" style={{ alignItems: 'baseline' }}>
        <span className="label" style={{ color: '#a5b4fc' }}>Exercise history</span>
        {pr != null && <span style={{ fontSize: 11, color: '#888' }}>PR <span style={{ color: '#f0f0f0', fontWeight: 700 }}>{fmtKg(pr)} kg</span></span>}
      </div>
      <div style={{ fontSize: 11, color: '#555', marginTop: 2 }}>Last 30 days · top set weight</div>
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
                <span style={{ color: '#888', textAlign: 'center' }}>{r.set}</span>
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
      <div className="note" style={{ marginTop: -6 }}>Your <b style={{ color: '#4ade80' }}>In use</b> plan decides what shows up in Today's workout.</div>
      {[...s.plans].sort((a, b) => (b.id === s.activePlanId) - (a.id === s.activePlanId)).map(p => {
        const active = s.activePlanId === p.id;
        return (
          <Card key={p.id} className="compact" onClick={() => nav({ openPlan: p.id, openDay: null })}
            style={{ display: 'flex', alignItems: 'center', gap: 14, borderColor: active ? 'rgba(74,222,128,0.35)' : undefined }}>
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
    <Card className="compact flex" style={{ display: 'flex', gap: 12, borderColor: 'rgba(74,222,128,0.35)', background: 'rgba(74,222,128,0.05)' }}>
      <div className="check on" style={{ width: 24, height: 24 }}><Check size={13} strokeWidth={3} /></div>
      <div className="grow">
        <div style={{ fontSize: 13.5, fontWeight: 700, color: '#4ade80' }}>In use</div>
        <div style={{ fontSize: 11.5, color: '#888', marginTop: 2 }}>Today's workout comes from this plan.</div>
      </div>
    </Card>
  );
  return (
    <Card className="compact">
      {!confirming ? (
        <div className="flex" style={{ gap: 14 }}>
          <div className="grow">
            <div style={{ fontSize: 13.5, fontWeight: 700 }}>Not in use</div>
            <div style={{ fontSize: 11.5, color: '#888', marginTop: 2 }}>{activeName ? <>Today's workout currently comes from <b style={{ color: '#ccc' }}>{activeName}</b>.</> : 'No plan is in use yet.'}</div>
          </div>
          <button className="btn2 solid" style={{ flex: 'none', padding: '10px 16px' }} onClick={() => setConfirming(true)}>Use this plan</button>
        </div>
      ) : (
        <div>
          <div style={{ fontSize: 13.5, fontWeight: 700 }}>Start “{plan.name}” today?</div>
          <div style={{ fontSize: 11.5, color: '#888', marginTop: 4, lineHeight: 1.45 }}>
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
  const restingToday = !!s.restMarks[today];
  let nextLabel = '';
  if (isActive && plan.type === 'split' && info?.day) nextLabel = info.day.label;

  return (
    <div className="screen">
      <div style={{ paddingTop: 6 }}>
        <div className="flex" style={{ gap: 10, marginBottom: 14 }}><Back label="Plans" /><span className="badge">{TYPE_LABEL[plan.type]}</span></div>
        <input className="title-input h1x" value={plan.name} onChange={e => s.patchPlan(plan.id, { name: e.target.value })} aria-label="Plan name" />
      </div>

      <PlanStatus plan={plan} isActive={isActive} activeName={s.plans.find(p => p.id === s.activePlanId)?.name} onUse={() => s.setActivePlan(plan.id)} />

      <Card className="list">
        {plan.days.map((d, i) => (
          <div key={i} className="row tap" style={{ opacity: d.rest ? 0.55 : 1 }} onClick={() => nav({ openDay: i })}>
            <div style={{ width: 3, alignSelf: 'stretch', borderRadius: 999, background: d.rest ? 'rgba(255,255,255,0.08)' : '#818CF8', flexShrink: 0 }} />
            <div className="grow">
              <div style={{ fontSize: 14, fontWeight: 600, color: d.rest ? '#666' : '#f0f0f0' }}>
                {d.label}{isActive && plan.type === 'split' && info?.index === i && <span style={{ color: '#a5b4fc', fontSize: 11, fontWeight: 700, marginLeft: 8 }}>NEXT UP</span>}
              </div>
              <div style={{ fontSize: 12, marginTop: 2, color: d.rest ? '#555' : (d.ex.length ? '#a5b4fc' : '#888') }}>
                {d.rest ? 'Rest day' : d.ex.length ? d.ex.length + ' exercises' : 'Empty — tap to build'}
              </div>
            </div>
            {d.rest && <Moon size={14} color="#444" />}
            <Chev size={14} />
          </div>
        ))}
      </Card>

      {plan.type === 'split' && (
        <button className="btn2 outline" style={{ flex: 'none' }} onClick={() => s.addSplitDay(plan.id)}>+ Add day to cycle</button>
      )}

      {plan.type === 'split' && isActive && (
        <Card className="compact">
          <div className="flex" style={{ gap: 14 }}>
            <div className="grow">
              <div style={{ fontSize: 13.5, fontWeight: 700, color: restingToday ? '#a5b4fc' : '#f0f0f0' }}>{restingToday ? 'Resting today' : 'Need a break?'}</div>
              <div style={{ fontSize: 11.5, color: '#888', marginTop: 2 }}>{restingToday ? `Cycle paused — tomorrow continues with ${nextLabel}` : 'Rest anytime — the cycle continues where you left off'}</div>
            </div>
            <button onClick={() => s.toggleRestToday(today)} style={{
              fontSize: 12, fontWeight: 700, borderRadius: 999, padding: '9px 16px', transition: 'all .15s',
              background: restingToday ? 'rgba(129,140,248,0.15)' : 'transparent',
              border: '1px solid ' + (restingToday ? 'rgba(129,140,248,0.5)' : 'rgba(255,255,255,0.15)'),
              color: restingToday ? '#a5b4fc' : '#f0f0f0'
            }}>{restingToday ? 'Resume' : 'Rest today'}</button>
          </div>
        </Card>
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
  const plan = s.plans.find(p => p.id === planId);
  const day = plan?.days[di];
  const sort = useDragSort(day?.ex.length || 0, (from, to) => {
    const ex = day.ex.slice();
    const [moved] = ex.splice(from, 1);
    ex.splice(to, 0, moved);
    s.patchDay(plan.id, di, { ex });
  });
  if (!day) return null;
  const patchDay = p => s.patchDay(plan.id, di, p);
  const patchEx = (ei, p) => { const ex = day.ex.slice(); ex[ei] = { ...ex[ei], ...p }; patchDay({ ex }); };
  const addEx = name => patchDay({ ex: day.ex.concat([{ name, sets: '3', reps: '12', kg: '' }]) });
  const prev = di > 0 ? plan.days[di - 1] : null;
  const canCopyPrev = prev && !prev.rest && prev.ex.length;
  const editableLabel = plan.type !== 'weekly';

  return (
    <div className="screen">
      <div style={{ paddingTop: 6 }}>
        <div style={{ marginBottom: 14 }}><Back label={plan.name} /></div>
        <div className="between">
          {editableLabel
            ? <input className="title-input h1x" style={{ maxWidth: '60%' }} value={day.label} onChange={e => patchDay({ label: e.target.value })} aria-label="Day name" />
            : <div className="h1x">{day.label}</div>}
          <button className="flex" style={{ gap: 8 }} onClick={() => patchDay({ rest: !day.rest })}>
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.06em', color: day.rest ? '#a5b4fc' : '#555' }}>REST DAY</span>
            <div className={'toggle' + (day.rest ? ' on' : '')}><div /></div>
          </button>
        </div>
      </div>

      {day.rest ? (
        <Card style={{ textAlign: 'center', padding: '28px 18px' }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>Rest Day</div>
          <div className="small" style={{ marginTop: 4 }}>No workout scheduled. Enjoy your recovery!</div>
        </Card>
      ) : <>
        <Card style={{ padding: '6px 18px' }}>
          {day.ex.map((e, ei) => (
            <div key={ei} ref={sort.ref(ei)} style={{ padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.04)', ...sort.style(ei) }}>
              <div className="between">
                <div className="flex grow" style={{ gap: 6 }}>
                  <button {...sort.handle(ei)} className="grip" style={{ ...sort.handle(ei).style, color: sort.dragging === ei ? '#a5b4fc' : '#555' }}><GripVertical size={16} /></button>
                  <span className="ellipsis" style={{ fontSize: 14, fontWeight: 600 }}>{e.name}</span>
                </div>
                <button className="xbtn" onClick={() => patchDay({ ex: day.ex.filter((_, j) => j !== ei) })} aria-label="Remove"><X size={14} /></button>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                {[['sets', 'numeric'], ['reps', 'text'], ['kg', 'decimal']].map(([k, mode]) => (
                  <div key={k} style={{ flex: 1, minWidth: 0 }}>
                    <input className="input sm" inputMode={mode} placeholder={k} value={e[k]} onChange={ev => patchEx(ei, { [k]: ev.target.value.replace(',', '.') })} />
                    <div style={{ textAlign: 'center', fontSize: 9, fontWeight: 700, letterSpacing: '.1em', color: '#555', marginTop: 4 }}>{k.toUpperCase()}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {!day.ex.length && <div className="empty">No exercises yet</div>}
        </Card>
        <div className="btnrow">
          {canCopyPrev ? <button className="btn2 tint" onClick={() => patchDay({ ex: prev.ex.map(x => ({ ...x })) })}>Copy previous day</button> : null}
          <button className="btn2 solid" onClick={() => setAdding(a => !a)}>{adding ? 'Done' : '+ Add exercise'}</button>
        </div>
        <div className="btnrow">
          <button className="btn2 outline" onClick={() => ui.nav({ sheet: 'copy' })}>Copy from saved</button>
          {day.ex.length > 0 && <button className="btn2 tint" onClick={() => ui.nav({ sheet: 'save' })}>Save workout</button>}
        </div>
        {adding && (
          <Card style={{ padding: '6px 18px', borderColor: 'rgba(129,140,248,0.25)' }}>
            <div style={{ display: 'flex', gap: 8, padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              <input className="input sm" style={{ textAlign: 'left', padding: '10px 12px', fontSize: 13 }} placeholder="Custom exercise name…" value={custom}
                onChange={e => setCustom(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && custom.trim()) { addEx(custom.trim()); setCustom(''); } }} />
              <button className="btn2 tint" style={{ flex: 'none', padding: '10px 14px' }} onClick={() => { if (custom.trim()) { addEx(custom.trim()); setCustom(''); } }}>Add</button>
            </div>
            {LIB.map(([name, muscle]) => (
              <button key={name} className="between" style={{ width: '100%', padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }} onClick={() => addEx(name)}>
                <div><div style={{ fontSize: 13.5, fontWeight: 600 }}>{name}</div><div style={{ fontSize: 11.5, color: '#888', marginTop: 1 }}>{muscle}</div></div>
                <Plus size={15} color="#a5b4fc" strokeWidth={2.5} />
              </button>
            ))}
          </Card>
        )}
      </>}

      {plan.type === 'split' && plan.days.length > 1 && (
        <button className="btn2 danger" style={{ flex: 'none', marginTop: 8 }} onClick={() => {
          if (confirm(`Remove "${day.label}" from the cycle?`)) { s.removeDay(plan.id, di); history.back(); }
        }}>Remove day from cycle</button>
      )}
    </div>
  );
}
