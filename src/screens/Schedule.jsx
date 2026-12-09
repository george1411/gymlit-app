import { useState } from 'react';
import { ChevronLeft, ChevronRight, Dumbbell } from 'lucide-react';
import { useData, useUI } from '../store';
import { Card, Chev } from '../ui';
import { MONTHS, DOW_SHORT, fromKey, toKey, fmtShort, addDays } from '../dates';
import { dayInfo, dayTitle, workedOn, activePlan } from '../logic';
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
  const dot = k => {
    if (k <= today && workedOn(s, k)) return '#818CF8';
    if (k >= today && k <= horizon && !workedOn(s, k) && dayInfo(s, k, today).kind === 'train') return 'rgba(255,255,255,0.22)';
    return 'transparent';
  };

  const shift = d => { setYm(({ y, m }) => { const nm = m + d; return { y: y + Math.floor(nm / 12), m: (nm + 12) % 12 }; }); useUI.setState({ calSel: null }); setOpen(false); };
  const pick = k => { useUI.setState({ calSel: sel === k ? null : k }); setOpen(false); };

  // selected-day card data
  let card = null;
  if (sel) {
    const log = s.logs[sel];
    if (workedOn(s, sel)) {
      const rows = Object.entries(log.sets).filter(([, a]) => a.some(x => x.done)).map(([name, a]) => {
        const done = a.filter(x => x.done);
        const top = Math.max(...done.map(x => parseFloat(x.w) || 0));
        return { name, muscle: muscleOf(s, name), detail: `${done.length} sets${top ? ' · top ' + top + ' kg' : ''}` };
      });
      card = { badge: 'COMPLETED', tone: 'green', title: dayTitle(log.label || 'Workout'), sub: `${rows.length} exercises · completed`, rows };
    } else if (sel < today) {
      const restish = s.restMarks[sel] || (plan && plan.type !== 'split' && dayInfo(s, sel, today).kind === 'rest');
      card = restish ? { badge: 'REST', tone: 'grey', title: 'Rest Day', sub: 'No workout scheduled.' }
        : { badge: 'NOT LOGGED', tone: 'grey', title: 'No workout logged', sub: 'You didn’t log a workout or mark a rest on this day.' };
    } else if (sel <= horizon) {
      const info = dayInfo(s, sel, today);
      if (info.kind === 'train') card = { badge: 'PLANNED', tone: 'grey', title: dayTitle(info.day.label), sub: `${info.day.ex.length} exercises · scheduled`, rows: info.day.ex.map(e => ({ name: e.name, muscle: muscleOf(s, e.name), detail: `${e.sets} × ${e.reps}${e.kg ? ' · ' + e.kg + ' kg' : ''}` })) };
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

  return (
    <div className="screen">
      <div style={{ paddingTop: 6, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <div>
          <span className="eyebrow">{MONTHS[m]} {y}</span>
          <div className="h1" style={{ marginTop: 4 }}>Schedule</div>
        </div>
        <button onClick={() => { setYm({ y: t.getFullYear(), m: t.getMonth() }); useUI.setState({ calSel: today }); setOpen(false); }}
          style={{ background: '#f0f0f0', color: '#000', fontSize: 12, fontWeight: 700, padding: '6px 12px', borderRadius: 999 }}>Today</button>
      </div>

      <Card style={{ padding: 14 }}>
        <div className="between" style={{ padding: '0 4px 10px' }}>
          <button onClick={() => shift(-1)} style={{ padding: 6, color: '#888' }} aria-label="Previous month"><ChevronLeft size={16} /></button>
          <span style={{ fontSize: 13, fontWeight: 700 }}>{MONTHS[m]} {y}</span>
          <button onClick={() => shift(1)} style={{ padding: 6, color: '#888' }} aria-label="Next month"><ChevronRight size={16} /></button>
        </div>
        <div className="cal">
          {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map(n => <div key={n} className="colhead" style={{ textAlign: 'center', letterSpacing: '.08em', padding: '6px 0' }}>{n}</div>)}
        </div>
        <div className="cal" style={{ marginTop: 2 }}>
          {cells.map((c, i) => {
            if (c.other) return <div key={i} className="calday"><span style={{ color: '#333' }}>{c.n}</span><span className="dot" /></div>;
            const isToday = c.key === today, isSel = c.key === sel;
            return (
              <button key={i} className="calday" onClick={() => pick(c.key)} style={{
                background: isToday ? '#f0f0f0' : isSel ? 'rgba(129,140,248,0.12)' : 'transparent',
                borderColor: isSel && !isToday ? 'rgba(129,140,248,0.5)' : 'transparent'
              }}>
                <span style={{ color: isToday ? '#000' : c.key < today ? '#777' : '#d0d0d0' }}>{c.n}</span>
                <span className="dot" style={{ background: dot(c.key) }} />
              </button>
            );
          })}
        </div>
        <div className="flex" style={{ gap: 16, justifyContent: 'center', marginTop: 10, fontSize: 10.5, color: '#888', fontWeight: 600 }}>
          <span className="flex" style={{ gap: 6 }}><span className="dot" style={{ background: '#818CF8' }} />Done</span>
          <span className="flex" style={{ gap: 6 }}><span className="dot" style={{ background: 'rgba(255,255,255,0.35)' }} />Planned</span>
          <span style={{ color: '#555' }}>Tap a day for details</span>
        </div>
      </Card>

      {card && (
        <Card>
          <div onClick={() => card.rows?.length && setOpen(o => !o)} style={{ cursor: card.rows?.length ? 'pointer' : 'default' }}>
            <div className="between">
              <span className="label">{fmtShort(sel).toUpperCase()}</span>
              <span className={'badge ' + card.tone}>{card.badge}</span>
            </div>
            <div className="between" style={{ marginTop: 10 }}>
              <div>
                <div style={{ fontSize: 17, fontWeight: 800, color: card.badge === 'REST' ? '#888' : '#f0f0f0' }}>{card.title}</div>
                <div className="small" style={{ marginTop: 2 }}>{card.sub}</div>
              </div>
              {card.rows?.length > 0 && <Chev rotate={open ? 90 : 0} />}
            </div>
          </div>
          {open && card.rows && <ExList rows={card.rows} />}
        </Card>
      )}

      {!card && next && (
        <Card>
          <div className="flex" style={{ gap: 14, cursor: 'pointer' }} onClick={() => setOpen(o => !o)}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'rgba(129,140,248,0.10)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#a5b4fc', flexShrink: 0 }}><Dumbbell size={18} /></div>
            <div className="grow">
              <div className="label">Up next</div>
              <div style={{ fontSize: 15, fontWeight: 700, marginTop: 3 }}>{dayTitle(next.info.day.label)}</div>
              <div className="small" style={{ marginTop: 1 }}>{next.k === today ? 'Today' : next.k === addDays(today, 1) ? 'Tomorrow' : ''}{next.k === today || next.k === addDays(today, 1) ? ' · ' : ''}{fmtShort(next.k)} · {next.info.day.ex.length} exercises</div>
            </div>
            <Chev rotate={open ? 90 : 0} />
          </div>
          {open && <ExList rows={next.info.day.ex.map(e => ({ name: e.name, muscle: muscleOf(s, e.name), detail: `${e.sets} × ${e.reps}${e.kg ? ' · ' + e.kg + ' kg' : ''}` }))} />}
        </Card>
      )}
    </div>
  );
}

function ExList({ rows }) {
  return (
    <div className="hair" style={{ marginTop: 14 }}>
      {rows.map((r, i) => (
        <div key={i} className="flex" style={{ gap: 12, padding: '11px 0', borderBottom: i < rows.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 0 }}>
          <span className="rownum">{String(i + 1).padStart(2, '0')}</span>
          <div className="grow">
            <div className="ellipsis" style={{ fontSize: 13.5, fontWeight: 600 }}>{r.name}</div>
            {r.muscle && <div style={{ fontSize: 11.5, color: '#888', marginTop: 1 }}>{r.muscle}</div>}
          </div>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#a5b4fc', whiteSpace: 'nowrap' }}>{r.detail}</span>
        </div>
      ))}
    </div>
  );
}
