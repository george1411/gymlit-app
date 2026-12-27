import { Play, RotateCw } from 'lucide-react';
import { useData, useUI } from '../store';
import { recentWorkouts } from '../logic';
import { workoutName } from '../muscles';
import { fromKey, DOW_LONG, MONTHS } from '../dates';

const when = k => { const d = fromKey(k); return `${DOW_LONG[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };

/** For people without a plan: start an empty workout, or repeat a recent one. */
export default function NoPlanStart({ today, inTrain }) {
  const s = useData();
  const start = (ex, name) => {
    s.startFree(today, ex, name);
    useUI.setState({ expandEx: null, workoutView: 'today' });
    if (!inTrain) useUI.getState().setTab('workout');
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <button className="todaycard freecard noplan" onClick={() => start([])}>
        <div className="eyebrow" style={{ textAlign: 'left' }}>Freestyle · build as you go</div>
        <div className="cond" style={{ fontSize: 56, lineHeight: .9, color: '#00fc93', marginTop: 10, textAlign: 'left' }}>START<br />FREESTYLE</div>
        <div className="small" style={{ marginTop: 8, lineHeight: 1.45, maxWidth: 280, textAlign: 'left' }}>Add exercises as you train. Nothing is scheduled, so there's never a missed day.</div>
        <span className="noplan-go"><Play size={15} fill="currentColor" />START</span>
      </button>
      <DoAgain s={s} today={today} start={start} />
      <div className="note" style={{ textAlign: 'center' }}>Want a schedule after all? <b style={{ color: '#969799' }}>Train › Plans</b> has Cycle, Weekly and Month plans.</div>
    </div>
  );
}

/** Your last few different workouts, each with AGAIN. `start(ex, name)` begins it today. */
export function DoAgain({ s, today, start }) {
  const recent = recentWorkouts(s, today, 3, ex => workoutName(s, ex));
  return (
    recent.length > 0 && (
        <div>
          <div className="section-head"><span className="label">Do again</span></div>
          <div className="card list" style={{ marginTop: 10 }}>
            {recent.map(w => (
              <div key={w.date} className="row">
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="rowtitle">{w.name}</div>
                  <div className="rowsub ellipsis">{when(w.date)} · {w.ex.length} exercise{w.ex.length === 1 ? '' : 's'} · {w.ex.slice(0, 2).map(e => e.name).join(', ')}</div>
                </div>
                <button className="again-btn" onClick={() => start(w.ex, w.own)} aria-label={`Do ${w.name} again`}><RotateCw size={13} strokeWidth={2.75} />AGAIN</button>
              </div>
            ))}
          </div>
        </div>
    )
  );
}

/** Do again on Home while today's Freestyle workout is still empty: AGAIN swaps it for that workout. */
export function DoAgainHome({ today }) {
  const s = useData();
  const start = (ex, name) => {
    const st = useData.getState();
    st.cancelFree(today);
    useData.getState().startFree(today, ex, name);
    useUI.setState({ expandEx: null, workoutView: 'today' });
    useUI.getState().setTab('workout');
  };
  return <DoAgain s={s} today={today} start={start} />;
}
