import { useState } from 'react';
import { Plus } from 'lucide-react';
import { muscleOf } from '../muscles';
import { useData, useUI } from '../store';
import { Card, Back, Chev, scalePoints, ptsStr } from '../ui';
import { addDays, weekStart } from '../dates';
import { typeOf } from '../exTypes';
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
  // weight-based exercises only: reps-only, timed and cardio have no kg to chart
  return allLoggedExercises(s, since).filter(name => ['kgreps', 'kgtime'].includes(typeOf(s, name).type)).map(name => {
    const h = exerciseHistory(s, name).filter(x => x.date >= since);
    const vals = h.map(x => x.top);
    const cur = vals[vals.length - 1] || 0;
    const delta = cur - (vals[0] || 0);
    const pts = vals.length > 1 ? ptsStr(scalePoints(vals, 64, 24, 2, 3)) : '';
    return { name, cur, delta, pts, muscle: muscleOf(s, name), last: h[h.length - 1]?.date || '' };
  }).sort((a, b) => (a.last < b.last ? 1 : -1));
}

function StrengthRow({ r, last }) {
  return (
    <button className="flex" style={{ width: '100%', gap: 12, padding: '12px 0', borderBottom: last ? 0 : '1px solid #202123' }}
      onClick={() => useUI.getState().nav({ openEx: r.name, exFrom: 'progress' })}>
      <div className="grow">
        <div className="ellipsis" style={{ fontSize: 14, fontWeight: 600 }}>{r.name}</div>
        <div style={{ fontSize: 11.5, color: '#969799', marginTop: 1 }}>{r.muscle || '—'}</div>
      </div>
      <svg width="64" height="24" viewBox="0 0 64 24" style={{ flexShrink: 0 }} aria-hidden="true">
        {r.pts && <polyline points={r.pts} fill="none" stroke="var(--lime)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
      <div style={{ textAlign: 'right', width: 62, flexShrink: 0 }}>
        <div className="cond" style={{ fontSize: 22, lineHeight: 1 }}>{fmtKg(r.cur)}</div>
        <div style={{ fontSize: 11, fontWeight: 800, color: r.delta >= 0 ? 'var(--lime)' : '#f87171', marginTop: 2 }}>{r.delta >= 0 ? '+' : ''}{fmtKg(r.delta)} KG</div>
      </div>
    </button>
  );
}

function Overview({ today }) {
  const s = useData();
  const { nav } = useUI.getState();
  const [range, setRange] = useState('1M');
  const since = addDays(today, range === '1M' ? -30 : range === '3M' ? -91 : -365);
  const ws = s.weights.filter(w => w.date >= since);
  const last = s.weights[s.weights.length - 1];
  const weekAgo = [...s.weights].reverse().find(w => w.date <= addDays(today, -7));
  const delta = last && weekAgo ? last.kg - weekAgo.kg : null;
  let wPts = '', goalY = null;
  if (ws.length > 1) {
    const vals = ws.map(w => w.kg);
    let lo = Math.min(...vals) - 0.5, hi = Math.max(...vals) + 0.5;
    const g = s.weightGoal;
    if (g >= lo - 3 && g <= hi + 3) { lo = Math.min(lo, g - 0.3); hi = Math.max(hi, g + 0.3); }
    wPts = ptsStr(scalePoints(vals, 354, 96, 4, 8, lo, hi));
    if (g >= lo && g <= hi) goalY = 8 + (hi - g) / (hi - lo) * 80;
  }

  const wk = weekStart(today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(wk, i));
  const steps = days.map(d => s.steps[d] || 0);
  const total = steps.reduce((a, b) => a + b, 0);
  const maxS = Math.max(s.stepGoal, ...steps);
  const rows = strengthRows(s, today);

  return (
    <div className="screen">
      <div>
        <div className="eyebrow">Your progress</div>
        <h1 className="mega" style={{ fontSize: 72 }}>STATS</h1>
      </div>

      <div className="card">
        <div className="between">
          <span className="label">Body weight</span>
          <button className="roundbtn lime" style={{ width: 32, height: 32 }} onClick={() => nav({ sheet: 'weight' })} aria-label="Log weight"><Plus size={14} strokeWidth={3} /></button>
        </div>
        <div className="flex" style={{ gap: 10, alignItems: 'baseline', marginTop: 2 }}>
          <span className="cond" style={{ fontSize: 56, lineHeight: 1 }}>{last ? fmtKg(last.kg) : '–'}</span>
          <span className="cond" style={{ fontSize: 22, fontWeight: 700, color: '#969799' }}>KG</span>
          {delta != null && <span style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 800, padding: '4px 9px', borderRadius: 6, background: 'rgb(var(--accent-rgb) / 0.14)', color: 'var(--lime)' }}>{delta >= 0 ? '+' : '−'}{fmtKg(Math.abs(delta))} THIS WEEK</span>}
        </div>
        <svg width="100%" height="96" viewBox="0 0 354 96" preserveAspectRatio="none" style={{ display: 'block', marginTop: 12 }}>
          <line x1="0" x2="354" y1={goalY ?? 90} y2={goalY ?? 90} stroke="#47484a" strokeWidth="1.5" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />
          {wPts && <polyline points={wPts} fill="none" stroke="var(--lime)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
          {!wPts && <text x="177" y="48" textAnchor="middle" fill="#6a6b6d" fontSize="12">{last ? 'Log another weigh-in to see your trend' : 'Tap + to log your weight'}</text>}
        </svg>
        <div className="between" style={{ marginTop: 8 }}>
          <div className="flex" style={{ gap: 6 }}>
            {['1M', '3M', '1Y'].map(r => (
              <button key={r} onClick={() => setRange(r)} style={{ padding: '5px 10px', borderRadius: 999, fontSize: 11, fontWeight: 800, background: range === r ? 'var(--lime)' : '#212224', color: range === r ? '#0a0b0d' : '#969799' }}>{r}</button>
            ))}
          </div>
          <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.08em', color: '#6a6b6d' }}>GOAL {s.weightGoal} KG</span>
        </div>
      </div>

      <div className="card">
        <div className="section-head">
          <span className="label">Steps · this week</span>
          <div className="flex" style={{ gap: 10 }}>
            <span className="cond" style={{ fontSize: 20 }}>{fmt(total)}</span>
            <button className="roundbtn" style={{ width: 28, height: 28, background: '#212224', color: 'var(--lime)' }} onClick={() => nav({ sheet: 'steps' })} aria-label="Log steps"><Plus size={13} strokeWidth={3} /></button>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', height: 112, marginTop: 12 }}>
          {steps.map((v, i) => (
            <div key={i} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              {/* each day's count above its bar: 8.4k, or the exact number under 1,000 */}
              <span className="cond" style={{ fontSize: 13, lineHeight: 1, color: days[i] === today ? 'var(--lime)' : v ? '#c5c6c8' : '#3a3b3d', whiteSpace: 'nowrap' }}>
                {v ? (v >= 1000 ? (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : v) : '–'}
              </span>
              <div style={{ width: '100%', height: Math.max(4, Math.round(v / maxS * 72)), borderRadius: 6, background: days[i] === today ? 'var(--lime)' : v ? 'var(--lime-dark)' : '#242527', transition: 'height .6s ease' }} />
              <span style={{ fontSize: 10, fontWeight: 700, color: days[i] === today ? 'var(--lime)' : '#6a6b6d' }}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'][i]}</span>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="section-head">
          <span className="label">Strength · 12 months</span>
          {rows.length > 4 && <button className="linkbtn" onClick={() => nav({ strengthOpen: true })}>Show all</button>}
        </div>
        <div className="card" style={{ marginTop: 10, padding: '0 14px' }}>
          {rows.length === 0 && <div className="empty">Log some sets in Train to track your strength.</div>}
          {rows.slice(0, 4).map((r, i, a) => <StrengthRow key={r.name} r={r} last={i === a.length - 1} />)}
        </div>
      </div>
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
      <div className="card" style={{ padding: '0 14px' }}>{rows.map((r, i) => <StrengthRow key={r.name} r={r} last={i === rows.length - 1} />)}</div>
    </div>
  );
}
