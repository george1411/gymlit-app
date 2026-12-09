import { useState } from 'react';
import { Flame, Settings, Moon, Download, X } from 'lucide-react';
import { useData, useUI, downloadBackup } from '../store';
import { musclesOf } from '../muscles';
import { Card, Chev, Bar, Ring } from '../ui';
import { fmtEyebrow, fromKey, DOW_SHORT, addDays, diffDays, fmtShort } from '../dates';
import { dayInfo, dayTitle, badgeText, upcoming, streak, sumMeals, fmt, fmtKg } from '../logic';

export default function Home({ today }) {
  const s = useData();
  const { setTab, nav } = useUI.getState();
  const info = dayInfo(s, today, today);
  const n = streak(s, today);
  const [streakInfo, setStreakInfo] = useState(false);
  const hasData = Object.keys(s.logs).length + Object.keys(s.meals).length + s.weights.length >= 3;
  const backupDue = hasData && (!s.lastBackup || diffDays(s.lastBackup, today) >= 14) && (!s.backupSnooze || s.backupSnooze <= today);

  // workout progress
  let doneCount = 0, total = 0;
  if (info.kind === 'train') {
    total = info.day.ex.length;
    const log = s.logs[today];
    doneCount = info.day.ex.filter(e => {
      const sets = log?.sets[e.name];
      const need = parseInt(e.sets, 10) || 3;
      return sets && sets.filter(x => x.done).length >= need;
    }).length;
  }

  const eaten = sumMeals(s.meals[today] || []);
  const goal = s.goals.kcal;
  const left = Math.max(0, goal - eaten.kcal);
  const next = upcoming(s, today, 3);

  const water = s.water[today] || 0;
  const ws = s.weights;
  const lastW = ws[ws.length - 1];
  const weekAgo = [...ws].reverse().find(w => w.date <= addDays(today, -7));
  const wDelta = lastW && weekAgo ? lastW.kg - weekAgo.kg : null;
  const stepsToday = s.steps[today] || 0;

  return (
    <div className="screen">
      <div className="between" style={{ paddingTop: 6 }}>
        <span className="eyebrow">{fmtEyebrow(today)}</span>
        <div className="flex" style={{ gap: 10 }}>
          <button className="streak" onClick={() => setStreakInfo(x => !x)}><Flame size={13} />{n ? `${n} day streak` : 'Start a streak'}</button>
          <button className="iconbtn" style={{ color: '#888' }} onClick={() => nav({ sheet: 'settings' })} aria-label="Settings"><Settings size={18} /></button>
        </div>
      </div>
      {streakInfo && <div className="note" style={{ marginTop: -6, textAlign: 'right' }}>Days in a row you trained or had a rest day. Missing a planned workout resets it.</div>}
      <div className="h1">Welcome back, {s.name || 'friend'}</div>
      {backupDue && (
        <Card className="compact" style={{ borderColor: 'rgba(129,140,248,0.3)' }}>
          <div className="between" style={{ alignItems: 'flex-start' }}>
            <div className="grow">
              <div style={{ fontSize: 13.5, fontWeight: 700 }}>Back up your data</div>
              <div className="note" style={{ marginTop: 2 }}>Everything is saved only on this phone. {s.lastBackup ? `Last backup: ${fmtShort(s.lastBackup)}.` : 'You haven\'t made a backup yet.'}</div>
            </div>
            <button className="xbtn" style={{ margin: 0 }} aria-label="Remind me later" onClick={() => s.setSettings({ backupSnooze: addDays(today, 7) })}><X size={14} /></button>
          </div>
          <button className="btn2 tint flex" style={{ marginTop: 12, width: '100%', justifyContent: 'center', gap: 6 }} onClick={downloadBackup}><Download size={14} />Download backup</button>
        </Card>
      )}

      <Card onClick={() => setTab('workout')}>
        <div className="between">
          <span className="label">Today's workout</span>
          {info.kind === 'train' && <span className="badge">{badgeText(info)}</span>}
          {info.kind === 'rest' && <span className="badge grey">Rest</span>}
        </div>
        {info.kind === 'train' && <>
          <div className="upper" style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-.01em', marginTop: 12 }}>{dayTitle(info.day.label)}</div>
          <div className="sub" style={{ marginTop: 3 }}>{doneCount} of {total} exercises done</div>
          <div style={{ marginTop: 14 }}><Bar pct={total ? doneCount / total * 100 : 0} /></div>
          <div className="between" style={{ marginTop: 14 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: '#a5b4fc' }}>{doneCount ? (doneCount === total ? 'Workout complete' : 'Continue workout') : 'Start workout'}</span>
            <Chev color="#a5b4fc" />
          </div>
        </>}
        {info.kind === 'rest' && <div className="flex" style={{ gap: 12, marginTop: 12 }}>
          <Moon size={18} color="#888" />
          <div><div style={{ fontSize: 17, fontWeight: 800 }}>REST DAY</div><div className="sub">Recover — back at it tomorrow</div></div>
        </div>}
        {(info.kind === 'none' || info.kind === 'finished') && <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 17, fontWeight: 800 }}>{info.kind === 'finished' ? 'Program finished' : 'No active plan'}</div>
          <div className="between" style={{ marginTop: 10 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: '#a5b4fc' }}>Choose a plan</span><Chev color="#a5b4fc" />
          </div>
        </div>}
      </Card>

      <Card onClick={() => setTab('nutrition')} className="flex" style={{ gap: 16, display: 'flex' }}>
        <Ring size={62} r={26} stroke={7} pct={goal ? eaten.kcal / goal : 0} />
        <div className="grow">
          <div className="label">Calories</div>
          <div style={{ fontSize: 21, fontWeight: 800, letterSpacing: '-.02em', marginTop: 3 }}>{fmt(left)} <span style={{ fontSize: 12, fontWeight: 600, color: '#888' }}>kcal left</span></div>
          <div className="small" style={{ marginTop: 2 }}>{fmt(eaten.kcal)} consumed · {fmt(goal)} goal</div>
        </div>
        <Chev />
      </Card>

      <Card onClick={() => setTab('schedule')}>
        <div className="between"><span className="label">Upcoming</span><Chev size={14} /></div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
          {next.length === 0 && <div className="small">Nothing planned — pick or build a plan in Workout › Plans.</div>}
          {next.map(ev => {
            const d = fromKey(ev.key);
            return (
              <div key={ev.key} className="flex" style={{ gap: 12 }}>
                <div style={{ width: 38, textAlign: 'center', flexShrink: 0 }}>
                  <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: '.08em', color: '#818CF8' }}>{DOW_SHORT[d.getDay()]}</div>
                  <div style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.1 }}>{d.getDate()}</div>
                </div>
                <div style={{ width: 1, alignSelf: 'stretch', background: 'rgba(255,255,255,0.08)' }} />
                <div className="grow">
                  <div className="ellipsis" style={{ fontSize: 13.5, fontWeight: 600 }}>{dayTitle(ev.day.label)}</div>
                  <div className="ellipsis" style={{ fontSize: 11.5, color: '#888', marginTop: 1 }}>{ev.day.ex.length ? musclesOf(s, ev.day.ex) : 'No exercises yet'}</div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card style={{ padding: '16px 18px', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
        <Stat label="Water" onClick={() => nav({ sheet: 'water' })} value={water} unit={'/' + s.waterGoal} sub="glasses"
          bar={<Bar h={4} pct={water / s.waterGoal * 100} grad="linear-gradient(90deg,#1e3a5f,#38bdf8)" />} />
        <Stat label="Weight" border onClick={() => nav({ sheet: 'weight' })} value={lastW ? fmtKg(lastW.kg) : '–'} unit=" kg"
          sub={wDelta == null ? (lastW ? 'tap to update' : 'tap to log') : (wDelta >= 0 ? '+' : '') + fmtKg(wDelta) + ' this week'} bar={<div style={{ height: 4 }} />} />
        <Stat label="Steps" border onClick={() => nav({ sheet: 'steps' })} value={stepsToday >= 1000 ? (stepsToday / 1000).toFixed(1) : stepsToday} unit={stepsToday >= 1000 ? 'k' : ''}
          sub={`of ${s.stepGoal / 1000}k goal`} bar={<Bar h={4} pct={stepsToday / s.stepGoal * 100} />} />
      </Card>
    </div>
  );
}

function Stat({ label, value, unit, sub, bar, border, onClick }) {
  return (
    <div onClick={onClick} style={border ? { borderLeft: '1px solid rgba(255,255,255,0.06)', paddingLeft: 16, cursor: 'pointer' } : { cursor: 'pointer' }}>
      <div className="label-sm">{label}</div>
      <div style={{ fontSize: 19, fontWeight: 800, letterSpacing: '-.02em', marginTop: 6 }}>{value}<span style={{ fontSize: 12, fontWeight: 600, color: '#888' }}>{unit}</span></div>
      <div className="ellipsis" style={{ fontSize: 10.5, color: '#555', marginTop: 2 }}>{sub}</div>
      <div style={{ marginTop: 8 }}>{bar}</div>
    </div>
  );
}
