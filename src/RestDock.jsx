import { useEffect, useRef, useState } from 'react';
import { useData, useUI } from './store';
import { dayInfo } from './logic';

const LENGTHS = [60, 90, 120, 180];
const R = 27, C = 2 * Math.PI * R;
const HOLD_MS = 500;   // hold this long to open the options
const HOLD_DELAY = 150; // the fill only shows after this, so quick taps show nothing
const mmss = sec => { const a = Math.max(0, Math.ceil(sec)); return Math.floor(a / 60) + ':' + String(a % 60).padStart(2, '0'); };

/**
 * The rest timer: a round button that floats above the tab bar.
 * Tap = start / pause (during overtime: end the rest). Hold = lengths and reset.
 * When the time is up it keeps counting overtime (+0:12) with an orange, pulsing ring.
 * Shown on Train → Today, and on any other tab while it's running.
 */
export default function RestDock({ today }) {
  const ui = useUI();
  const rest = ui.rest;
  const target = useData(s => s.restTarget || 90);
  const isTraining = useData(s => dayInfo(s, today, today).kind === 'train');
  const [, tick] = useState(0);
  const [menu, setMenu] = useState(false);
  const press = useRef(null);
  const startPt = useRef(null);
  const [holding, setHolding] = useState(false);
  const [filled, setFilled] = useState(false);   // the instant the hold completes
  const buzzed = useRef(null);   // the rest that already buzzed at 0:00

  useEffect(() => {
    if (!rest.start) return;
    const id = setInterval(() => tick(x => x + 1), 200);
    return () => clearInterval(id);
  }, [rest.start]);

  const elapsed = rest.acc + (rest.start ? (Date.now() - rest.start) / 1000 : 0);
  const left = target - elapsed;
  const running = !!rest.start;
  const started = running || rest.acc > 0;

  const over = started && left <= 0;

  // time's up: buzz once, then keep counting overtime
  useEffect(() => {
    if (running && over && buzzed.current !== rest.start) {
      buzzed.current = rest.start;
      if (navigator.vibrate) navigator.vibrate([250, 120, 250, 120, 250]);
    }
  });

  const onTrain = ui.tab === 'workout' && ui.workoutView === 'today' && !ui.openEx;
  if (!(running || (onTrain && isTraining)) || ui.sheet) return null;

  // hold: lime closes in from the button's edge to its centre; when it's full the options open.
  // Let go early = a normal tap. Slide away = nothing happens.
  const down = e => {
    startPt.current = { x: e.clientX, y: e.clientY };
    setHolding(true);
    press.current = setTimeout(() => {
      press.current = 'long'; setHolding(false); setFilled(true);
      if (navigator.vibrate) navigator.vibrate(18);
      setTimeout(() => { setFilled(false); setMenu(true); }, 140);
    }, HOLD_MS);
  };
  const up = () => {
    setHolding(false);
    if (press.current === 'long') { press.current = null; return; }
    if (press.current === null) return;            // cancelled by sliding away
    clearTimeout(press.current); press.current = null;
    if (!menu) { if (over) useUI.getState().restReset(); else useUI.getState().restToggle(); }
  };
  const cancel = () => { if (press.current !== 'long') clearTimeout(press.current); press.current = null; setHolding(false); };
  const move = e => {
    const p = startPt.current;
    if (p && press.current && press.current !== 'long' && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 18) cancel();
  };
  // picking a length saves it, resets the timer and closes the panel — it starts only when you tap
  const setLen = v => { useData.getState().setSettings({ restTarget: v }); useUI.getState().restReset(); setMenu(false); };

  const frac = over ? 1 : started ? Math.max(0, Math.min(1, left / target)) : 1;   // overtime: a full orange ring
  return (
    <>
      {menu && <div className="restdock-backdrop" onClick={() => setMenu(false)} />}
      {menu && (
        <div className="restdock-menu" role="dialog" aria-label="Rest timer options">
          <div className="restdock-lens">
            {LENGTHS.map(v => (
              <button key={v} className={target === v ? 'on' : ''} onClick={() => setLen(v)}>{v < 120 ? v + 's' : v / 60 + ' min'}</button>
            ))}
          </div>
          <div className="restdock-acts">
            <button onClick={() => { useUI.getState().restReset(); setMenu(false); }} disabled={!started}>Reset</button>
          </div>
        </div>
      )}
      <button
        className={'restdock' + (over ? ' over' : '') + (running ? ' running' : started ? ' paused' : '') + (holding ? ' holding' : '') + (filled ? ' filled' : '')}
        onPointerDown={down} onPointerUp={up} onPointerMove={move} onPointerLeave={cancel} onPointerCancel={cancel}
        onContextMenu={e => e.preventDefault()}
        aria-label={over ? `Overtime ${mmss(-left)} — tap to end the rest` : running ? `Rest ${mmss(left)} left — tap to pause, hold for options` : 'Start rest timer — hold for options'}>
        <span className="holdfill" style={{ '--delay': HOLD_DELAY + 'ms', '--dur': (HOLD_MS - HOLD_DELAY) + 'ms' }} />
        <svg width="66" height="66" viewBox="0 0 66 66" aria-hidden="true">
          <circle cx="33" cy="33" r={R} className="track" />
          <circle cx="33" cy="33" r={R} className="ring" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} transform="rotate(-90 33 33)" />
        </svg>
        <span className="restdock-txt">
          {!started && <small>REST</small>}
          <b>{over ? '+' + mmss(Math.floor(-left)) : mmss(started ? left : target)}</b>
          {started && !running && <small>PAUSED</small>}
        </span>
      </button>
    </>
  );
}
