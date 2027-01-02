import { useRef, useState } from 'react';
import { Flame, Settings, Sparkles, Download, X, Play, Moon, SkipForward, Plus } from 'lucide-react';
import { useData, useUI, downloadBackup, planBase, freeComplete } from '../store';
import { muscleList, weeklyGroups } from '../muscles';
import { Card, Chev, AiLowNote } from '../ui';
import { fromKey, DOW_SHORT, MONTHS, addDays, diffDays, fmtShort, weekStart } from '../dates';
import { dayInfo, dayTitle, badgeText, upcoming, streak, sumMeals, fmt, todayRows, startedToday, planSkip, isCalendarPlan } from '../logic';
import { monthName } from '../data';
import NoPlanStart, { DoAgainHome } from './NoPlan';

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
  const weekly = weeklyGroups(s, weekStart(today), today);

  const openExercise = name => { useUI.setState({ ...(name ? { expandEx: name } : {}), workoutView: 'today' }); setTab('workout'); };

  return (
    <div className="screen">
      <div className="between">
        <span className="cond" style={{ fontSize: 18, fontWeight: 700, letterSpacing: '.06em', color: '#969799', whiteSpace: 'nowrap' }}>{condDate(today)}</span>
        <div className="flex" style={{ gap: 14 }}>
          <button className="ask-btn" onClick={() => nav({ sheet: 'ask' })} aria-label="Ask GymLit"><Sparkles size={14} /><span>ASK</span></button>
          <button className="streak" onClick={() => setStreakInfo(x => !x)} aria-label="Streak"><Flame size={16} fill="currentColor" />{n ? `${n} DAY${n === 1 ? '' : 'S'}` : 'START A STREAK'}</button>
          <button className="iconbtn" style={{ color: '#969799' }} onClick={() => nav({ sheet: 'settings' })} aria-label="Settings"><Settings size={19} /></button>
        </div>
      </div>
      {streakInfo && <div className="note" style={{ marginTop: -8, textAlign: 'right' }}>Your streak: days in a row you trained or had a rest day. Missing a planned workout resets it.</div>}

      <AiLowNote />
      <TodayBlock s={s} today={today} info={info} onOpen={openExercise} />

      <div className="statrow">
        <button onClick={() => setTab('nutrition')}><div className="statval">{fmt(left)}</div><div className="statlbl">KCAL LEFT</div></button>
        <button onClick={() => nav({ sheet: 'water' })}><div className="statval">{water}/{s.waterGoal}</div><div className="statlbl">WATER</div></button>
        <button onClick={() => nav({ sheet: 'steps' })}><div className="statval">{stepsToday >= 1000 ? (stepsToday / 1000).toFixed(1) + 'K' : stepsToday}</div><div className="statlbl">STEPS</div></button>
      </div>

      {backupDue && (
        <Card style={{ border: '1px solid rgb(var(--accent-rgb) / 0.35)' }}>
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

      {!s.activePlanId ? (s.freeDays?.[today] && !startedToday(s, today) && <DoAgainHome today={today} />) : <div>
        <div className="section-head">
          <span className="label">Coming up</span>
          <button className="linkbtn" onClick={() => setTab('schedule')}>Full schedule ›</button>
        </div>
        <div className="card" style={{ marginTop: 10, padding: '0 14px' }}>
          {next.length === 0 && <div className="empty">{s.activePlanId ? 'Nothing planned for the next days.' : 'You’re on Freestyle, so nothing is scheduled. Each day, build your workout as you go.'}</div>}
          {next.map((ev, i) => (
            <button key={ev.key} className="flex" style={{ width: '100%', gap: 12, padding: '11px 0', borderBottom: i < next.length - 1 ? '1px solid #242527' : 0 }}
              onClick={() => { useUI.setState({ calSel: ev.key }); setTab('schedule'); }}>
              <span style={{ width: 52, fontSize: 11, fontWeight: 800, letterSpacing: '.06em', color: '#969799' }}>{condDate(ev.key).slice(0, 6)}</span>
              <span className="cond grow ellipsis" style={{ fontSize: 22, lineHeight: 1, textTransform: 'uppercase' }}>{ev.day.label}</span>
              <span className="ellipsis" style={{ fontSize: 12, color: '#969799', maxWidth: '45%' }}>{muscleList(s, ev.day.ex, 2).join(' · ') || 'No exercises yet'}</span>
              <Chev size={14} color="#6a6b6d" />
            </button>
          ))}
        </div>
      </div>}

      <MusclesWeek groups={weekly} onGoals={() => nav({ sheet: 'musclegoal' })} />
    </div>
  );
}

function TodayBlock({ s, today, info, onOpen }) {
  const { setTab } = useUI.getState();
  if (info.kind === 'none' && !info.plan) return <NoPlanStart today={today} />;
  if (info.kind !== 'train') {
    const none = info.kind === 'none' || info.kind === 'finished';
    return (
      <div>
        <div className="eyebrow">{info.noMonth ? info.plan.name : none ? (info.kind === 'finished' ? 'Program finished' : 'No plan in use') : 'Today'}</div>
        <h1 className="mega">{info.noMonth ? 'NEW MONTH' : none ? 'FREESTYLE' : 'REST'}</h1>
        <div style={{ fontSize: 14, color: '#c5c6c8', marginTop: 6 }}>{info.noMonth ? `${monthName(info.noMonth)} has no days planned yet.` : none ? 'Pick a plan to see your workouts here.' : info.offDay && info.next ? `Rest day — next workout is ${dayTitle(info.next.label)}.` : 'Recovery day — back at it tomorrow.'}</div>
        {info.noMonth
          ? <button className="btn2 solid" style={{ marginTop: 14, padding: '11px 20px', flex: 'none' }} onClick={() => { useUI.setState({ workoutView: 'plans' }); setTab('workout'); useUI.getState().nav({ openPlan: info.plan.id, openDay: null, openMonth: info.noMonth }); }}>PLAN {monthName(info.noMonth).split(' ')[0].toUpperCase()}</button>
          : none
          ? <button className="btn2 solid" style={{ marginTop: 14, padding: '11px 20px', flex: 'none' }} onClick={() => { useUI.setState({ workoutView: 'plans' }); setTab('workout'); }}>GO TO PLANS</button>
          : <div className="flex" style={{ gap: 8, marginTop: 12, color: '#6a6b6d' }}><Moon size={16} /><span className="small">{info.restMarked ? (isCalendarPlan(info.plan) ? `Skipped today's ${info.day.label}` : `${dayTitle(info.day.label)} moved to tomorrow`) : 'Planned rest day'}</span></div>}
      </div>
    );
  }

  const locked = startedToday(s, today) && !info.free;   // a free workout can still switch to a plan workout
  // choices are always worked out from the original plan: its today + the next two, minus what's on today now
  const base = planBase(s, today);
  const changed = s.swap?.date === today || !!s.freeDays?.[today];
  const origToday = dayInfo(base, today, today);
  const choices = locked ? [] : [
    ...(changed && origToday.kind === 'train' ? [{ key: today, ...origToday, planned: true }] : []),
    ...upcoming(base, today, 2)
  ].filter(c => info.free || c.index !== info.index).slice(0, 2);
  return <TodayCarousel s={s} base={base} today={today} info={info} later={choices} free={!locked && !info.free} onOpen={onOpen} />;
}

/** Today's card, plus the next workouts to swipe through. Swiping only previews — the button does the swap. */
function TodayCarousel({ s, base, today, info, later, free, onOpen }) {
  const ref = useRef(null);
  const [at, setAt] = useState(0);
  const slides = 1 + later.length + (free ? 1 : 0);
  const step = () => (ref.current?.firstChild?.offsetWidth || 1) + 10;   // slide width + gap
  const goTo = i => ref.current?.scrollTo({ left: i * step(), behavior: 'smooth' });
  const onScroll = () => { if (ref.current) setAt(Math.round(ref.current.scrollLeft / step())); };
  const doSwap = ev => {
    s.skipTo(today, ev.key);
    if (navigator.vibrate) navigator.vibrate(15);
    const el = ref.current; if (el) el.scrollTo({ left: 0, behavior: 'instant' });
    setAt(0);
  };
  if (slides === 1) return <TodayCard s={s} today={today} info={info} onOpen={onOpen} />;
  return (
    <div>
      <div ref={ref} className="tcar no-swipe" onScroll={onScroll}>
        <div className="tslide"><TodayCard s={s} today={today} info={info} onOpen={onOpen} /></div>
        {later.map((ev, i) => (
          <div key={ev.key} className="tslide">
            <PreviewCard s={s} base={base} today={today} ev={ev} onSkip={() => doSwap(ev)} />
          </div>
        ))}
        {free && (
          <div className="tslide">
            <button className="todaycard freecard" onClick={() => { s.startFree(today); useUI.setState({ expandEx: null }); onOpen(null); }}>
              <span className="freeplus"><Plus size={30} strokeWidth={2.5} /></span>
              <div className="cond" style={{ fontSize: 40, lineHeight: .95, color: '#f2f3f5', marginTop: 16 }}>FREESTYLE</div>
              <div className="small" style={{ marginTop: 8, lineHeight: 1.45, maxWidth: 260 }}>Build it as you go. An extra day{isCalendarPlan(info.plan) ? ' — your plan carries on as usual tomorrow.' : <> — your plan waits, so tomorrow is still {base && dayInfo(base, today, today).day ? dayInfo(base, today, today).day.label : 'the next workout'}.</>}</div>
            </button>
          </div>
        )}
      </div>
      <div className="tdots">
        {Array.from({ length: slides }, (_, i) => {
          const isFree = free && i === slides - 1;   // the free-workout card gets a small + instead of a dot
          return <button key={i} className={(i === at ? 'on' : '') + (isFree ? ' plus' : '')} aria-label={isFree ? 'Freestyle' : i ? `Preview workout ${i}` : 'Today'} onClick={() => goTo(i)}>
            {isFree && <Plus size={11} strokeWidth={3.5} />}
          </button>;
        })}
      </div>
    </div>
  );
}

/** A later workout, drawn exactly like today's card; its button jumps ahead to it. */
function PreviewCard({ s, base, today, ev, onSkip }) {
  const sk = ev.planned ? null : planSkip(base, today, ev.key);
  const n = ev.day.ex.length;
  const caption = ev.planned ? 'PLANNED FOR TODAY' : !sk ? '' : isCalendarPlan(sk.plan) ? 'JUST FOR TODAY' : 'SKIPS ' + (sk.skipped.length <= 2 ? sk.skipped.join(' & ') : sk.skipped.length + ' WORKOUTS').toUpperCase();
  const after = ev.planned ? 'Back to your plan' : !sk ? '' : isCalendarPlan(sk.plan) ? (sk.plan.type === 'month' ? 'Rest of the month stays' : 'Rest of the week stays') : sk.next ? `${sk.next} comes next` : 'Plan continues';
  const open = () => useUI.getState().nav({ sheet: 'workoutpreview', sheetData: { key: ev.key } });
  return (
    <div className="todaycard" role="button" tabIndex={0} onClick={open} onKeyDown={e => { if (e.key === 'Enter') open(); }} aria-label={`See ${ev.day.label}`}>
      <div className="between" style={{ alignItems: 'flex-start' }}>
        <div className="eyebrow">{ev.planned ? 'Today' : condDate(ev.key).slice(0, 6)}{badgeText(ev) ? ' · ' + badgeText(ev) : ''}</div>
        <span className="cond" style={{ fontSize: 18, color: '#969799' }}>{ev.planned ? 'PLANNED' : 'NEXT'}</span>
      </div>
      <div className="cond" style={{ fontSize: 64, lineHeight: .9, color: 'var(--lime)', textTransform: 'uppercase', marginTop: 4 }}>{ev.day.label}</div>
      <div style={{ fontSize: 13.5, color: '#c5c6c8', marginTop: 6 }}>{muscleList(s, ev.day.ex).join(' · ') || 'No exercises yet'}</div>

      <div className="seglist" style={{ marginTop: 14, gridTemplateColumns: `repeat(${Math.max(1, n)}, minmax(0, 1fr))` }}>
        {ev.day.ex.map((e, i) => <div key={i} />)}
      </div>
      <div className="between" style={{ marginTop: 8, fontSize: 12, fontWeight: 700, color: '#969799' }}>
        <span>{n} EXERCISES</span><span style={{ color: 'var(--lime)' }}>See all ›</span>
      </div>

      <div className="flex" style={{ gap: 12, marginTop: 14, paddingTop: 14, borderTop: '1px solid #242527' }}>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="ellipsis" style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '.1em', color: 'var(--lime)' }}>{caption}</div>
          <div className="ellipsis" style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>{after}</div>
        </div>
        <button className="btn2 solid flex" style={{ flex: 'none', gap: 6, padding: '11px 16px' }} onClick={e => { e.stopPropagation(); onSkip(); }}>
          <SkipForward size={14} />DO {ev.day.label.toUpperCase()} TODAY
        </button>
      </div>
      {s.freeDays?.[today] && startedToday(s, today) && !freeComplete(s, today) && <div className="small" style={{ marginTop: 10, color: '#868789' }}>Your freestyle workout isn’t finished, so its sets won’t be saved.</div>}
    </div>
  );
}

function TodayCard({ s, today, info, onOpen }) {
  const { live: rows, doneCount, current } = todayRows(s, today, info);
  const pct = rows.length ? Math.round(doneCount / rows.length * 100) : 0;
  const allDone = rows.length > 0 && doneCount >= rows.length;
  const started = doneCount > 0 || rows.some(r => r.nDone > 0);
  const go = () => onOpen(current ? current.e.name : null);
  return (
    <div className="todaycard" role="button" tabIndex={0} onClick={go} onKeyDown={e => { if (e.key === 'Enter') go(); }} aria-label="Open today's workout">
      <div className="between" style={{ alignItems: 'flex-start' }}>
        <div className="eyebrow">Today{badgeText(info) ? ' · ' + badgeText(info) : ''}</div>
        <span className="cond" style={{ fontSize: 18, color: 'var(--lime)' }}>{pct}%</span>
      </div>
      <div className="cond" style={{ fontSize: 64, lineHeight: .9, color: 'var(--lime)', textTransform: 'uppercase', marginTop: 4 }}>{info.day.label}</div>
      <div style={{ fontSize: 13.5, color: '#c5c6c8', marginTop: 6 }}>{muscleList(s, info.day.ex).join(' · ')}</div>

      <div className="seglist" style={{ marginTop: 14, gridTemplateColumns: `repeat(${Math.max(1, rows.length)}, minmax(0, 1fr))` }}>
        {rows.map(r => <div key={r.i} className={r.done ? 'on' : ''} />)}
      </div>
      <div style={{ marginTop: 8, fontSize: 12, fontWeight: 700, color: '#969799' }}>{doneCount} OF {rows.length} EXERCISES DONE</div>

      <div className="flex" style={{ gap: 12, marginTop: 14, paddingTop: 14, borderTop: '1px solid #242527' }}>
        <div className="grow" style={{ minWidth: 0 }}>
          {rows.length === 0
            ? (s.extraLogs?.[today]?.length
              ? <><div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '.1em', color: 'var(--lime)' }}>DONE TODAY</div><div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>{s.extraLogs[today][0].name || 'Freestyle'} workout logged</div></>
              : <div style={{ fontSize: 15, fontWeight: 700 }}>No exercises on this day yet</div>)
            : allDone
              ? <><div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '.1em', color: 'var(--lime)' }}>ALL DONE</div><div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>Workout complete</div></>
              : <><div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '.1em', color: 'var(--lime)' }}>{current && current.nDone ? `UP NEXT · SET ${current.nDone + 1} OF ${current.need}` : 'UP NEXT'}</div>
                 <div className="ellipsis" style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>{current?.e.name}</div></>}
        </div>
        <span className="btn2 solid flex" style={{ flex: 'none', gap: 6, padding: '11px 16px' }}>
          {allDone || rows.length === 0 ? 'OPEN' : <><Play size={14} fill="currentColor" />{started ? 'CONTINUE' : 'START'}</>}
        </span>
      </div>
    </div>
  );
}

/* Muscles this week: groups, tap one to see each muscle in it */
function MuscleBar({ label, sets, goal, small, open, onClick }) {
  const hit = goal > 0 && sets >= goal;
  const pct = goal > 0 ? Math.min(100, sets / (goal * 2) * 100) : Math.min(100, sets * 5);
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className="flex" onClick={onClick} style={{ gap: 10, width: '100%', padding: small ? '1px 0 1px 14px' : 0 }}>
      <span className="flex" style={{ width: small ? 72 : 86, gap: 4, fontSize: small ? 12.5 : 13, fontWeight: small ? 600 : 700, color: small ? (sets ? '#c5c6c8' : '#6a6b6d') : (sets ? '#f2f3f5' : '#969799'), textAlign: 'left' }}>
        {label}{onClick && <Chev size={12} rotate={open ? 90 : 0} />}
      </span>
      <div style={{ flex: 1, position: 'relative', height: small ? 8 : 12, borderRadius: 4, background: '#1b1c1e' }}>
        <div style={{ width: pct + '%', height: '100%', borderRadius: 4, background: hit ? 'var(--lime)' : goal > 0 ? 'var(--lime-dark)' : '#37383a', transition: 'width .6s ease' }} />
        {goal > 0 && <div style={{ position: 'absolute', left: '50%', top: -3, bottom: -3, width: 2, background: '#6a6b6d' }} />}
      </div>
      <span className="cond" style={{ width: 52, textAlign: 'right', fontSize: small ? 15 : 18, color: hit ? 'var(--lime)' : sets ? '#f2f3f5' : '#6a6b6d' }}>
        {sets}<span style={{ fontSize: small ? 11 : 13, color: '#6a6b6d' }}>{goal > 0 ? '/' + goal : ''}</span>
      </span>
    </Tag>
  );
}

function MusclesWeek({ groups, onGoals }) {
  const open = useUI(x => x.musclesOpen) || [];
  const toggle = g => useUI.setState({ musclesOpen: open.includes(g) ? open.filter(x => x !== g) : [...open, g] });
  return (
    <div>
      <div className="section-head">
        <span className="label">Muscles this week</span>
        <button className="linkbtn" onClick={onGoals} aria-label="Change weekly sets goals">GOALS ›</button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
        {groups.map(g => (
          <div key={g.group} style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <MuscleBar label={g.group} sets={g.sets} goal={g.goal} open={open.includes(g.group)} onClick={g.parts.length > 1 ? () => toggle(g.group) : undefined} />
            {g.parts.length > 1 && open.includes(g.group) && (
              <div className="muscle-sub" style={{ display: 'flex', flexDirection: 'column', gap: 7, paddingBottom: 4 }}>
                {g.parts.map(p => <MuscleBar key={p.part} label={p.part} sets={p.sets} goal={p.goal} small />)}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="note" style={{ marginTop: 10 }}>Sets you did this week / your weekly goal. Tap a group to see each muscle in it.</div>
    </div>
  );
}
