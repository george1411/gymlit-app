import { Plus } from 'lucide-react';
import { useData, useUI } from '../store';
import { Card, Back, Chev, scalePoints, ptsStr } from '../ui';
import { addDays, weekStart } from '../dates';
import { allLoggedExercises, exerciseHistory, fmt, fmtKg } from '../logic';
import { ExerciseDetail } from './Workout';

export default function Progress({ today }) {
  const ui = useUI();
  if (ui.openEx) return <ExerciseDetail name={ui.openEx} from="progress" today={today} />;
  if (ui.strengthOpen) return <StrengthList today={today} />;
  return <Overview today={today} />;
}

function strengthRows(s, today) {
  const since = addDays(today, -365);
  return allLoggedExercises(s, since).map(name => {
    const h = exerciseHistory(s, name).filter(x => x.date >= since);
    const vals = h.map(x => x.top);
    const cur = vals[vals.length - 1] || 0;
    const delta = cur - (vals[0] || 0);
    const pts = vals.length > 1 ? ptsStr(scalePoints(vals, 88, 26, 2, 3)) : '';
    return { name, cur, delta, pts, last: h[h.length - 1]?.date || '' };
  }).sort((a, b) => (a.last < b.last ? 1 : -1));
}

function StrengthRow({ r }) {
  return (
    <div className="row tap" onClick={() => useUI.getState().nav({ openEx: r.name, exFrom: 'progress' })}>
      <div className="grow">
        <div className="ellipsis" style={{ fontSize: 13.5, fontWeight: 600 }}>{r.name}</div>
        <div style={{ fontSize: 12, color: '#888', marginTop: 2 }}>{fmtKg(r.cur)} kg · <span style={{ color: r.delta >= 0 ? '#4ade80' : '#f87171' }}>{r.delta >= 0 ? '+' : ''}{fmtKg(r.delta)} kg</span></div>
      </div>
      <svg width="88" height="26" viewBox="0 0 88 26" style={{ flexShrink: 0 }}>
        {r.pts && <polyline points={r.pts} fill="none" stroke="#a5b4fc" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
      <Chev size={14} />
    </div>
  );
}

function Overview({ today }) {
  const s = useData();
  const { nav } = useUI.getState();

  // weight
  const ws = s.weights.slice(-14);
  const last = s.weights[s.weights.length - 1];
  const weekAgo = [...s.weights].reverse().find(w => w.date <= addDays(today, -7));
  const first = s.weights[0];
  const delta = last ? last.kg - (weekAgo || first).kg : 0;
  let wPts = '';
  if (ws.length > 1) {
    const vals = ws.map(w => w.kg);
    wPts = ptsStr(scalePoints(vals, 300, 60, 6, 10, Math.min(...vals) - 0.5, Math.max(...vals) + 0.4));
  }

  // steps (this week, Mon–Sun)
  const wk = weekStart(today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(wk, i));
  const steps = days.map(d => s.steps[d] || 0);
  const total = steps.reduce((a, b) => a + b, 0);
  const maxS = Math.max(s.stepGoal, ...steps);

  const rows = strengthRows(s, today);

  return (
    <div className="screen">
      <div className="h1" style={{ paddingTop: 6 }}>Progress</div>

      <Card>
        <div className="between">
          <span className="label">Weight</span>
          <button className="iconbtn" onClick={() => nav({ sheet: 'weight' })} aria-label="Log weight"><Plus size={18} strokeWidth={2.5} /></button>
        </div>
        <div className="flex" style={{ gap: 8, marginTop: 10, alignItems: 'baseline' }}>
          <span style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-.02em' }}>{last ? fmtKg(last.kg) : '–'}</span>
          <span style={{ fontSize: 13, fontWeight: 600, color: '#888' }}>kg</span>
          {s.weights.length > 1 && <span style={{ fontSize: 11, fontWeight: 700, color: '#888', background: 'rgba(255,255,255,0.06)', padding: '3px 8px', borderRadius: 6, marginLeft: 4 }}>{delta >= 0 ? '+' : ''}{fmtKg(delta)} kg</span>}
        </div>
        <svg width="100%" height="76" viewBox="0 0 300 76" preserveAspectRatio="none" style={{ display: 'block', marginTop: 10 }}>
          {wPts && <polyline points={wPts} fill="none" stroke="#a5b4fc" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
          <line x1="0" x2="300" y1="70" y2="70" stroke="rgba(255,255,255,0.2)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
          {!wPts && <text x="150" y="40" textAnchor="middle" fill="#555" fontSize="11">{last ? 'Log another weigh-in to see your trend' : 'Tap + to log your weight'}</text>}
        </svg>
        <div style={{ textAlign: 'right', fontSize: 10, fontWeight: 700, letterSpacing: '.08em', color: '#666', marginTop: 6 }}>{s.weightGoal} KG GOAL</div>
      </Card>

      <Card>
        <div className="between">
          <span className="label">Weekly steps</span>
          <button className="iconbtn" onClick={() => nav({ sheet: 'steps' })} aria-label="Log steps"><Plus size={18} strokeWidth={2.5} /></button>
        </div>
        <div className="flex" style={{ gap: 22, marginTop: 10 }}>
          <div><div style={{ fontSize: 17, fontWeight: 800 }}>{fmt(total)}</div><div className="colhead" style={{ color: '#666', marginTop: 2 }}>THIS WEEK</div></div>
          <div><div style={{ fontSize: 17, fontWeight: 800 }}>{fmt(s.stepGoal)}</div><div className="colhead" style={{ color: '#666', marginTop: 2 }}>DAILY GOAL</div></div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', height: 76, marginTop: 14 }}>
          {steps.map((v, i) => (
            <div key={i} style={{ flex: 1, height: Math.max(2, Math.round(v / maxS * 68)), borderRadius: '5px 5px 0 0', background: days[i] === today ? '#a5b4fc' : 'rgba(129,140,248,0.75)', opacity: v ? 1 : 0.25 }} />
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
          {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map(d => <div key={d} className="colhead" style={{ flex: 1, textAlign: 'center', color: '#666' }}>{d}</div>)}
        </div>
      </Card>

      <Card className="list">
        <div className="between" style={{ padding: '16px 16px 8px' }}>
          <span className="label">Strength · last 12 months</span>
          {rows.length > 3 && <button onClick={() => nav({ strengthOpen: true })} style={{ fontSize: 11, fontWeight: 700, color: '#a5b4fc', background: 'rgba(129,140,248,0.10)', padding: '5px 10px', borderRadius: 999 }}>Show all</button>}
        </div>
        {rows.length === 0 && <div className="empty" style={{ padding: '10px 16px 20px' }}>Log some sets in Workout to track your strength.</div>}
        <div className="scroll" style={{ maxHeight: 168 }}>
          {rows.map(r => <StrengthRow key={r.name} r={r} />)}
        </div>
      </Card>
    </div>
  );
}

function StrengthList({ today }) {
  const s = useData();
  const rows = strengthRows(s, today);
  return (
    <div className="screen">
      <div style={{ paddingTop: 6 }}>
        <div style={{ marginBottom: 14 }}><Back label="Progress" /></div>
        <span className="eyebrow">Last 12 months</span>
        <div className="h1x" style={{ marginTop: 4 }}>Strength</div>
      </div>
      <Card className="list">{rows.map(r => <StrengthRow key={r.name} r={r} />)}</Card>
    </div>
  );
}
