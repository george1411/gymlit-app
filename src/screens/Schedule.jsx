import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useData, useUI } from '../store';
import { MONTHS, DOW_SHORT, fromKey, toKey, fmtShort, addDays } from '../dates';
import { dayInfo, dayTitle, trainedOn as workedOn, activePlan, histLogs } from '../logic';
import { muscleOf } from '../muscles';

export default function Schedule({ today }) {
  const s = useData();
  const sel = useUI(x => x.calSel);
  const t = fromKey(today);
  const [ym, setYm] = useState({ y: t.getFullYear(), m: t.getMonth() });
  const [open, setOpen] = useState(false);
  const plan = activePlan(s);

  const { y, m } = ym;
  const dim = new Date(y, m + 1, 0).getDate();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const prevDim = new Date(y, m, 0).getDate();
  const cells = [];
  for (let i = lead; i > 0; i--) cells.push({ n: prevDim - i + 1, other: true });
  for (let d = 1; d <= dim; d++) cells.push({ n: d, key: toKey(new Date(y, m, d)) });
  const trail = (7 - cells.length % 7) % 7;
  for (let d = 1; d <= trail; d++) cells.push({ n: d, other: true });

  const horizon = addDays(today, 90);
  // a past planned day with no workout and no rest (weekly and month plans only — a cycle just waits)
  const missedOn = k => k < today && plan && (plan.type === 'weekly' || plan.type === 'month') && (plan.type === 'month' || k >= (s.activeStart || k))
    && !workedOn(s, k) && !s.restMarks[k] && (() => { const i = dayInfo(s, k, today); return i.kind === 'train' && !i.free && i.day.ex.length > 0; })();
  const dot = k => {
    if (k <= today && workedOn(s, k)) return 'var(--lime)';
    if (missedOn(k)) return '#ff9a6a';
    if (k >= today && k <= horizon && !workedOn(s, k) && dayInfo(s, k, today).kind === 'train') return 'rgba(255,255,255,0.22)';
    return 'transparent';
  };

  const shift = d => { setYm(({ y, m }) => { const nm = m + d; return { y: y + Math.floor(nm / 12), m: (nm + 12) % 12 }; }); useUI.setState({ calSel: null }); setOpen(false); };
  const pick = k => { useUI.setState({ calSel: sel === k ? null : k }); setOpen(false); };

  // selected-day card data
  let card = null;
  if (sel) {
    const log = histLogs(s)[sel];
    if (workedOn(s, sel)) {
      const rows = Object.entries(log.sets).filter(([, a]) => a.some(x => x.done)).map(([name, a]) => {
        const done = a.filter(x => x.done);
        const top = Math.max(...done.map(x => parseFloat(x.w) || 0));
        return { name, muscle: muscleOf(s, name), detail: `${done.length} ${done.length === 1 ? "set" : "sets"}${top ? ' · top ' + top + ' kg' : ''}` };
      });
      card = { badge: 'COMPLETED', tone: 'green', title: dayTitle(log.name || log.label || 'Workout'), sub: `${rows.length} exercises · completed`, rows, logDate: sel };
    } else if (sel < today) {
      const restish = s.restMarks[sel] || (plan && dayInfo(s, sel, today).kind === 'rest');
      const mi = missedOn(sel) ? dayInfo(s, sel, today) : null;
      card = restish ? { badge: 'REST', tone: 'grey', title: 'Rest Day', sub: s.restMarks[sel] ? 'You rested on this day.' : 'No workout scheduled.' }
        : mi ? { badge: 'MISSED', tone: 'grey', title: dayTitle(mi.day.label), sub: `${dayTitle(mi.day.label)} was planned, but nothing was logged.` }
        : { badge: 'NOT LOGGED', tone: 'grey', title: 'No workout', sub: 'You didn’t log a workout or mark a rest on this day.' };
    } else if (sel <= horizon) {
      const info = dayInfo(s, sel, today);
      if (info.kind === 'train') card = { badge: 'PLANNED', tone: 'grey', title: dayTitle(info.day.label), sub: `${info.day.ex.length} exercises · scheduled`, rows: info.day.ex.map(e => ({ name: e.name, muscle: muscleOf(s, e.name), detail: `${e.sets} ${+e.sets === 1 ? "set" : "sets"}` })) };
      else if (info.kind === 'rest') card = { badge: 'REST', tone: 'grey', title: 'Rest Day', sub: 'No workout scheduled.' };
    }
  }

  // up next
  let next = null;
  if (!card) {
    for (let i = 0; i <= 30; i++) {
      const k = addDays(today, i);
      if (i === 0 && workedOn(s, k)) continue;
      const info = dayInfo(s, k, today);
      if (info.kind === 'train') { next = { k, info }; break; }
      if (info.kind === 'none' || info.kind === 'finished') break;
    }
  }

  const yearCount = Object.keys(histLogs(s)).filter(k => k.startsWith(String(y)) && workedOn(s, k)).length;
  const goToday = () => { setYm({ y: t.getFullYear(), m: t.getMonth() }); useUI.setState({ calSel: today }); setOpen(false); };
  const shown = card || (next && { badge: next.k === today ? 'TODAY' : next.k === addDays(today, 1) ? 'TOMORROW' : 'UP NEXT', tone: 'grey', dateKey: next.k, title: next.info.day.label, rows: next.info.day.ex.map(e => ({ name: e.name, muscle: muscleOf(s, e.name), detail: `${e.sets} ${+e.sets === 1 ? "set" : "sets"}` })) });
  const shownKey = card ? sel : next?.k;
  const muscles = shown?.rows ? [...new Set(shown.rows.map(r => r.muscle).filter(Boolean))].slice(0, 3).join(' · ') : '';

  return (
    <div className="screen">
      <div className="between" style={{ alignItems: 'flex-end' }}>
        <div>
          <div className="eyebrow">{y} · {yearCount} workout{yearCount === 1 ? '' : 's'}</div>
          <h1 className="mega" style={{ fontSize: MONTHS[m].length > 7 ? 64 : 72 }}>{MONTHS[m]}</h1>
        </div>
        <div className="flex" style={{ gap: 6, paddingBottom: 6 }}>
          <button onClick={() => shift(-1)} className="roundbtn" style={{ width: 36, height: 36, background: '#141517', color: '#c5c6c8' }} aria-label="Previous month"><ChevronLeft size={16} /></button>
          <button onClick={() => shift(1)} className="roundbtn" style={{ width: 36, height: 36, background: '#141517', color: '#c5c6c8' }} aria-label="Next month"><ChevronRight size={16} /></button>
        </div>
      </div>

      <div className="card" style={{ padding: '14px 10px' }}>
        <div className="cal" style={{ gap: 4 }}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((n, i) => <div key={i} style={{ textAlign: 'center', fontSize: 10.5, fontWeight: 800, letterSpacing: '.06em', color: '#6a6b6d', paddingBottom: 6 }}>{n}</div>)}
          {cells.map((c, i) => {
            if (c.other) return <div key={i} className="calday"><span style={{ color: '#303133' }}>{c.n}</span><span className="dot" /></div>;
            const isToday = c.key === today, isSel = c.key === sel;
            const d = dot(c.key);
            return (
              <button key={i} className="calday" onClick={() => pick(c.key)} style={{
                background: isToday ? 'var(--lime)' : 'transparent', borderWidth: 1.5,
                borderColor: isSel && !isToday ? 'var(--lime)' : 'transparent', transition: 'border-color .15s'
              }}>
                <span style={{ color: isToday ? '#0a0b0d' : c.key < today ? '#868789' : '#f2f3f5' }}>{c.n}</span>
                <span className="dot" style={{ background: isToday && d !== 'transparent' ? '#0a0b0d' : d }} />
              </button>
            );
          })}
        </div>
        <div className="flex" style={{ gap: 18, justifyContent: 'center', marginTop: 12, fontSize: 11, color: '#969799', fontWeight: 700 }}>
          <span className="flex" style={{ gap: 6 }}><span className="dot" style={{ background: 'var(--lime)' }} />Done</span>
          <span className="flex" style={{ gap: 6 }}><span className="dot" style={{ background: '#6a6b6d' }} />Planned</span>
          {plan && (plan.type === 'weekly' || plan.type === 'month') && <span className="flex" style={{ gap: 6 }}><span className="dot" style={{ background: '#ff9a6a' }} />Missed</span>}
          <button className="flex" style={{ gap: 6 }} onClick={goToday}><span style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--lime)' }} />Today</button>
        </div>
      </div>

      {shown && (
        <div className="card">
          <div>
            <div className="between">
              <span className="label">{fmtShort(shownKey).toUpperCase()}</span>
              <span style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '.1em', padding: '3px 8px', borderRadius: 6, background: shown.badge === 'COMPLETED' ? 'rgb(var(--accent-rgb) / 0.14)' : '#242527', color: shown.badge === 'COMPLETED' ? 'var(--lime)' : '#c5c6c8' }}>{shown.badge}</span>
            </div>
            <div className="flex" style={{ gap: 10, marginTop: 4, alignItems: 'baseline' }}>
              <span className="cond" style={{ fontSize: 44, lineHeight: 1, textTransform: 'uppercase', color: shown.badge === 'REST' || shown.badge === 'NOT LOGGED' ? '#969799' : shown.badge === 'MISSED' ? '#ff9a6a' : '#f2f3f5' }}>{shown.title.replace(/ Day$/, '')}</span>
              {muscles && <span className="ellipsis" style={{ fontSize: 13, color: '#c5c6c8' }}>{muscles}</span>}
            </div>
            {shown.sub && !shown.rows && <div className="small" style={{ marginTop: 4 }}>{shown.sub}</div>}
          </div>
          {shown.rows && <ExList rows={shown.rows} />}
          {shown.logDate && <button className="btn2 outline" style={{ flex: 'none', marginTop: 12, height: 44 }} onClick={() => useUI.getState().nav({ sheet: 'daylog', sheetData: shown.logDate })}>See all sets</button>}
        </div>
      )}
    </div>
  );
}

function ExList({ rows }) {
  return (
    <div style={{ marginTop: 10 }}>
      {rows.map((r, i) => (
        <div key={i} className="flex" style={{ gap: 12, padding: '10px 0', borderTop: '1px solid #202123' }}>
          <span className="rownum">{String(i + 1).padStart(2, '0')}</span>
          <div className="grow">
            <div className="ellipsis" style={{ fontSize: 14, fontWeight: 600 }}>{r.name}</div>
            {r.muscle && <div style={{ fontSize: 11.5, color: '#969799', marginTop: 1 }}>{r.muscle}</div>}
          </div>
          <span className="cond" style={{ fontSize: 17, fontWeight: 700, color: 'var(--lime)', whiteSpace: 'nowrap' }}>{r.detail}</span>
        </div>
      ))}
    </div>
  );
}
