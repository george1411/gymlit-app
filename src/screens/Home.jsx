import { useState } from 'react';
import { Flame, Settings, Download, X, Play, Check, Moon } from 'lucide-react';
import { useData, useUI, downloadBackup } from '../store';
import { muscleList, weeklyMuscleSets } from '../muscles';
import { Card, Chev } from '../ui';
import { fromKey, DOW_SHORT, MONTHS, addDays, diffDays, fmtShort, weekStart } from '../dates';
import { dayInfo, dayTitle, badgeText, upcoming, streak, sumMeals, fmt, todayRows } from '../logic';

const condDate = k => { const d = fromKey(k); return `${DOW_SHORT[d.getDay()]} ${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()].slice(0, 3).toUpperCase()}`; };

export default function Home({ today }) {
  const s = useData();
  const { setTab, nav } = useUI.getState();
  const info = dayInfo(s, today, today);
  const n = streak(s, today);
  const [streakInfo, setStreakInfo] = useState(false);
  const hasData = Object.keys(s.logs).length + Object.keys(s.meals).length + s.weights.length >= 3;
  const backupDue = hasData && (!s.lastBackup || diffDays(s.lastBackup, today) >= 14) && (!s.backupSnooze || s.backupSnooze <= today);

  const eaten = sumMeals(s.meals[today] || []);
  const left = Math.max(0, s.goals.kcal - eaten.kcal);
  const water = s.water[today] || 0;
  const stepsToday = s.steps[today] || 0;
  const next = upcoming(s, today, 3);
  const weekly = weeklyMuscleSets(s, weekStart(today), today);

  const openExercise = name => { useUI.setState({ expandEx: name, workoutView: 'today' }); setTab('workout'); };

  return (
    <div className="screen">
      <div className="between">
        <span className="cond" style={{ fontSize: 18, fontWeight: 700, letterSpacing: '.06em', color: '#9a9a92' }}>{condDate(today)}</span>
        <div className="flex" style={{ gap: 14 }}>
          <button className="streak" onClick={() => setStreakInfo(x => !x)} aria-label="Streak"><Flame size={16} fill="currentColor" />{n ? `${n} DAY${n === 1 ? '' : 'S'}` : 'START A STREAK'}</button>
          <button className="iconbtn" style={{ color: '#9a9a92' }} onClick={() => nav({ sheet: 'settings' })} aria-label="Settings"><Settings size={19} /></button>
        </div>
      </div>
      {streakInfo && <div className="note" style={{ marginTop: -8, textAlign: 'right' }}>Your streak: days in a row you trained or had a rest day. Missing a planned workout resets it.</div>}

      <TodayBlock s={s} today={today} info={info} onOpen={openExercise} />

      <div className="statrow">
        <button onClick={() => setTab('nutrition')}><div className="statval">{fmt(left)}</div><div className="statlbl">KCAL LEFT</div></button>
        <button onClick={() => nav({ sheet: 'water' })}><div className="statval">{water}/{s.waterGoal}</div><div className="statlbl">WATER</div></button>
        <button onClick={() => nav({ sheet: 'steps' })}><div className="statval">{stepsToday >= 1000 ? (stepsToday / 1000).toFixed(1) + 'K' : stepsToday}</div><div className="statlbl">STEPS</div></button>
      </div>

      {backupDue && (
        <Card style={{ border: '1px solid rgba(212,255,58,0.35)' }}>
          <div className="between" style={{ alignItems: 'flex-start' }}>
            <div className="grow">
              <div style={{ fontSize: 14, fontWeight: 800 }}>Back up your data</div>
              <div className="note" style={{ marginTop: 2 }}>Everything is saved only on this phone. {s.lastBackup ? `Last backup: ${fmtShort(s.lastBackup)}.` : "You haven't made a backup yet."}</div>
            </div>
            <button className="xbtn" style={{ margin: 0 }} aria-label="Remind me later" onClick={() => s.setSettings({ backupSnooze: addDays(today, 7) })}><X size={14} /></button>
          </div>
          <button className="btn2 solid flex" style={{ marginTop: 12, width: '100%', justifyContent: 'center', gap: 6 }} onClick={downloadBackup}><Download size={14} />DOWNLOAD BACKUP</button>
        </Card>
      )}

      <div>
        <div className="section-head">
          <span className="label">Coming up</span>
          <button className="linkbtn" onClick={() => setTab('schedule')}>Full schedule</button>
        </div>
        <div className="card" style={{ marginTop: 10, padding: '0 14px' }}>
          {next.length === 0 && <div className="empty">Nothing planned — pick a plan in Train › Plans.</div>}
          {next.map((ev, i) => (
            <button key={ev.key} className="flex" style={{ width: '100%', gap: 12, padding: '11px 0', borderBottom: i < next.length - 1 ? '1px solid #262622' : 0 }}
              onClick={() => { useUI.setState({ calSel: ev.key }); setTab('schedule'); }}>
              <span style={{ width: 52, fontSize: 11, fontWeight: 800, letterSpacing: '.06em', color: '#9a9a92' }}>{condDate(ev.key).slice(0, 6)}</span>
              <span className="cond grow ellipsis" style={{ fontSize: 22, lineHeight: 1, textTransform: 'uppercase' }}>{ev.day.label}</span>
              <span className="ellipsis" style={{ fontSize: 12, color: '#9a9a92', maxWidth: '45%' }}>{muscleList(s, ev.day.ex, 2).join(' · ') || 'No exercises yet'}</span>
              <Chev size={14} color="#6d6d66" />
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="section-head">
          <span className="label">Muscles this week</span>
          <span style={{ fontSize: 11, fontWeight: 700, color: '#6d6d66' }}>SETS / GOAL 10</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          {weekly.map(([name, sets]) => (
            <div key={name} className="flex" style={{ gap: 10 }}>
              <span style={{ width: 74, fontSize: 13, fontWeight: 700, color: sets ? '#f4f4f0' : '#9a9a92' }}>{name}</span>
              <div style={{ flex: 1, position: 'relative', height: 12, borderRadius: 4, background: '#1d1d1a' }}>
                <div style={{ width: Math.min(100, sets / 20 * 100) + '%', height: '100%', borderRadius: 4, background: sets >= 10 ? '#d4ff3a' : '#5d6b1f', transition: 'width .6s ease' }} />
                <div style={{ position: 'absolute', left: '50%', top: -3, bottom: -3, width: 2, background: '#6d6d66' }} />
              </div>
              <span className="cond" style={{ width: 34, textAlign: 'right', fontSize: 18, color: sets >= 10 ? '#d4ff3a' : sets ? '#f4f4f0' : '#6d6d66' }}>{sets}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function TodayBlock({ s, today, info, onOpen }) {
  const { setTab } = useUI.getState();
  if (info.kind !== 'train') {
    const none = info.kind === 'none' || info.kind === 'finished';
    return (
      <div>
        <div className="eyebrow">{none ? (info.kind === 'finished' ? 'Program finished' : 'No plan in use') : 'Today'}</div>
        <h1 className="mega">{none ? 'NO PLAN' : 'REST'}</h1>
        <div style={{ fontSize: 14, color: '#c9c9c0', marginTop: 6 }}>{none ? 'Pick a plan to see your workouts here.' : 'Recovery day — back at it tomorrow.'}</div>
        {none
          ? <button className="btn2 solid" style={{ marginTop: 14, padding: '11px 20px', flex: 'none' }} onClick={() => { useUI.setState({ workoutView: 'plans' }); setTab('workout'); }}>GO TO PLANS</button>
          : <div className="flex" style={{ gap: 8, marginTop: 12, color: '#6d6d66' }}><Moon size={16} /><span className="small">{info.restMarked ? (info.plan.type === 'weekly' ? `Skipped today's ${info.day.label}` : `${dayTitle(info.day.label)} moved to tomorrow`) : 'Planned rest day'}</span></div>}
      </div>
    );
  }

  const { rows, doneCount, current } = todayRows(s, today, info);
  const pct = rows.length ? Math.round(doneCount / rows.length * 100) : 0;
  return (
    <>
      <div>
        <div className="eyebrow">Today's session · {badgeText(info)}</div>
        <h1 className="mega">{info.day.label}</h1>
        <div style={{ fontSize: 14, color: '#c9c9c0', marginTop: 6 }}>{muscleList(s, info.day.ex).join(' · ')}</div>
      </div>

      <div>
        <div className="seglist" style={{ gridTemplateColumns: `repeat(${Math.max(1, rows.length)}, minmax(0, 1fr))` }}>
          {rows.map(r => <div key={r.i} className={r.done ? 'on' : ''} />)}
        </div>
        <div className="between" style={{ marginTop: 8, fontSize: 12, fontWeight: 700, color: '#9a9a92' }}>
          <span>{doneCount} OF {rows.length} EXERCISES</span><span style={{ color: '#d4ff3a' }}>{pct}%</span>
        </div>
      </div>

      <div>
        <div className="label">Today's exercises</div>
        <div className="card list" style={{ marginTop: 10 }}>
          {rows.length === 0 && <div className="empty">No exercises on this day yet.</div>}
          {rows.map(r => {
            if (current && r.i === current.i) return (
              <div key={r.i} className="flex" style={{ gap: 12, padding: 14, background: 'rgba(212,255,58,0.08)', borderBottom: '1px solid #222220' }}>
                <span className="rownum" style={{ color: '#d4ff3a' }}>{String(r.i + 1).padStart(2, '0')}</span>
                <div className="grow">
                  <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '.1em', color: '#d4ff3a' }}>{r.nDone ? `UP NEXT · SET ${r.nDone + 1} OF ${r.need}` : 'UP NEXT'}</div>
                  <div style={{ fontSize: 17, fontWeight: 800, marginTop: 2 }}>{r.e.name}</div>
                  <div style={{ fontSize: 12.5, color: '#c9c9c0', marginTop: 1 }}>{r.e.sets} × {r.e.reps}</div>
                </div>
                <button className="roundbtn lime" onClick={() => onOpen(r.e.name)} aria-label={'Start ' + r.e.name}><Play size={18} fill="currentColor" /></button>
              </div>
            );
            return (
              <button key={r.i} className="row" style={{ width: '100%' }} onClick={() => onOpen(r.e.name)}>
                <span className="rownum">{String(r.i + 1).padStart(2, '0')}</span>
                <div className="grow">
                  <div className="rowtitle" style={{ color: r.done ? '#8a8a82' : '#f4f4f0' }}>{r.e.name}</div>
                  <div className="rowsub" style={{ color: r.done ? '#6d6d66' : '#9a9a92' }}>{r.e.extra ? 'Logged today' : `${r.e.sets} × ${r.e.reps}`}</div>
                </div>
                <div className={'check' + (r.done ? ' on' : '')}><Check size={13} strokeWidth={3.5} /></div>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
