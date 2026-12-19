import { useEffect, useRef, useState } from 'react';
import { useData, useUI } from './store';
import { dayInfo } from './logic';
import { RotateCcw } from 'lucide-react';

const LENGTHS = [60, 90, 120, 180];
const R = 27, C = 2 * Math.PI * R;
const mmss = sec => { const a = Math.max(0, Math.ceil(sec)); return Math.floor(a / 60) + ':' + String(a % 60).padStart(2, '0'); };

/**
 * The rest timer: a round button that floats above the tab bar.
 * Tap = start / pause (during overtime: end the rest).
 * While paused: ↺ (reset) pops out on the left and the rest lengths stack above it.
 * When the time is up it keeps counting overtime (+0:12) with an orange, pulsing ring.
 * Shown on Train → Today, and on any other tab while it's running.
 */
export default function RestDock({ today }) {
  const ui = useUI();
  const rest = ui.rest;
  const target = useData(s => s.restTarget || 90);
  const isTraining = useData(s => dayInfo(s, today, today).kind === 'train');
  const [, tick] = useState(0);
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
  if (!(running || started || (onTrain && isTraining)) || ui.sheet) return null;

  const paused = started && !running && !over;
  const tap = () => { if (over) useUI.getState().restReset(); else useUI.getState().restToggle(); };
  // picking a length saves it and resets to it — it starts only when you tap the timer
  const setLen = v => { useData.getState().setSettings({ restTarget: v }); useUI.getState().restReset(); };

  const frac = over ? 1 : started ? Math.max(0, Math.min(1, left / target)) : 1;   // overtime: a full orange ring
  return (
    <div className={'restdock-wrap' + (paused ? ' paused' : '')}>
      <button className="restdock-reset" onClick={() => useUI.getState().restReset()} aria-label="Reset timer" tabIndex={paused ? 0 : -1}>
        <RotateCcw size={19} />
      </button>
      {LENGTHS.map((v, i) => (
        <button key={v} className={'restdock-len' + (target === v ? ' cur' : '')} style={{ '--y': -(71 + i * 48) + 'px' }}
          onClick={() => setLen(v)} tabIndex={paused ? 0 : -1} aria-label={`Rest length ${mmss(v)}`}>{mmss(v)}</button>
      ))}
      <button
        className={'restdock' + (over ? ' over' : '') + (running ? ' running' : started ? ' paused' : '')}
        onClick={tap} onContextMenu={e => e.preventDefault()}
        aria-label={over ? `Overtime ${mmss(-left)} — tap to end the rest` : running ? `Rest ${mmss(left)} left — tap to pause` : paused ? 'Paused — tap to go on' : 'Start rest timer'}>
        <svg width="66" height="66" viewBox="0 0 66 66" aria-hidden="true">
          <circle cx="33" cy="33" r={R} className="track" />
          <circle cx="33" cy="33" r={R} className="ring" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} transform="rotate(-90 33 33)" />
        </svg>
        <span className="restdock-txt">
          {!started && <small>REST</small>}
          <b>{over ? '+' + mmss(Math.floor(-left)) : mmss(started ? left : target)}</b>
          {paused && <small>PAUSED</small>}
        </span>
      </button>
    </div>
  );
}
