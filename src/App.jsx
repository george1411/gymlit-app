import { useEffect, useRef, useState } from 'react';
import { useData, useUI } from './store';
import { useToday } from './ui';
import { resolveMuscles, allExerciseNames } from './muscles';
import { syncSteps, handleGoogleRedirect } from './googleSteps';
import Home from './screens/Home';
import Workout from './screens/Workout';
import Nutrition from './screens/Nutrition';
import Schedule from './screens/Schedule';
import Progress from './screens/Progress';
import Sheets from './screens/Sheets';

const ORDER = ['home', 'workout', 'nutrition', 'schedule', 'progress'];

const TABS = [
  ['home', 'HOME'],
  ['workout', 'TRAIN'],
  ['nutrition', 'FOOD'],
  ['schedule', 'PLAN'],
  ['progress', 'STATS']
];

function Screen({ tab, today }) {
  if (tab === 'home') return <Home today={today} />;
  if (tab === 'workout') return <Workout today={today} />;
  if (tab === 'nutrition') return <Nutrition today={today} />;
  if (tab === 'schedule') return <Schedule today={today} />;
  return <Progress today={today} />;
}

export default function App() {
  const [ready, setReady] = useState(useData.persist.hasHydrated());
  useEffect(() => {
    if (ready) return;
    return useData.persist.onFinishHydration(() => setReady(true));
  }, [ready]);

  const today = useToday();
  useEffect(() => { if (ready) useData.getState().rollover(today); }, [ready, today]);
  useEffect(() => {
    if (!ready) return;
    handleGoogleRedirect();
    syncSteps();
    const onVis = () => { if (document.visibilityState === 'visible') syncSteps(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('hashchange', handleGoogleRedirect);
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('hashchange', handleGoogleRedirect); };
  }, [ready]);

  const aiKey = useData(s => s.aiKey);
  useEffect(() => { if (ready) resolveMuscles(allExerciseNames(useData.getState())); }, [ready, aiKey]);

  const ui = useUI();
  const tab = ui.tab;
  const pager = usePager(ui);

  if (!ready) return <div className="splash" />;

  // a new key per view restarts its entrance animation
  const viewKey = [tab, ui.workoutView, ui.openEx, ui.openPlan, ui.openDay, ui.strengthOpen].join('|');
  const idx = ORDER.indexOf(tab);
  const pillIdx = pager.progress != null ? idx + pager.progress : idx;

  return (
    <>
      <div className="swipe-area" {...pager.handlers}>
        <div style={pager.curStyle}>
          <div key={viewKey} className={'view ' + ui.lastNav}>
            <Screen tab={tab} today={today} />
          </div>
        </div>
      </div>
      {pager.side && (
        <div className="pager-side" style={pager.sideStyle} aria-hidden="true">
          <Screen tab={pager.side} today={today} />
        </div>
      )}
      <nav className="tabbar">
        <div className="tabpill" style={{ transform: `translateX(${pillIdx * 100}%)`, transition: pager.dragging ? 'none' : undefined }} />
        {TABS.map(([id, label]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => ui.setTab(id)}>{label}</button>
        ))}
      </nav>
      <Sheets today={today} />
    </>
  );
}

/**
 * Swipe between tabs like a carousel: the neighbouring tab is rendered beside the current one
 * and both follow the finger 1:1. On deeper screens a right swipe goes back.
 */
function usePager(ui) {
  const st = useRef(null);
  const [d, setD] = useState(null); // { dx, side, phase: 'drag' | 'settle' }
  const dRef = useRef(null);
  dRef.current = d;
  const deep = !!(ui.openEx || ui.openPlan || ui.strengthOpen || ui.openDay != null);
  const W = typeof window !== 'undefined' ? window.innerWidth : 400;
  const idx = ORDER.indexOf(ui.tab);

  const finish = (target, after) => {
    setD(cur => cur && { ...cur, dx: target, phase: 'settle' });
    setTimeout(() => { after?.(); setD(null); }, 260);
  };

  const handlers = {
    onTouchStart: e => {
      if (e.touches.length !== 1 || dRef.current) return;
      if (e.target.closest('input, textarea, select, .grip, .no-swipe')) return;
      const x = e.touches[0].clientX;
      st.current = { x, y: e.touches[0].clientY, lock: null, lastX: x, lastT: Date.now(), v: 0 };
    },
    onTouchMove: e => {
      const s = st.current;
      if (!s) return;
      const x = e.touches[0].clientX, mx = x - s.x, my = e.touches[0].clientY - s.y;
      if (!s.lock) {
        if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
        s.lock = Math.abs(mx) > Math.abs(my) * 1.3 ? 'x' : 'y';
        if (s.lock === 'y') { st.current = null; return; }
      }
      const now = Date.now();
      s.v = (x - s.lastX) / Math.max(1, now - s.lastT); s.lastX = x; s.lastT = now;
      let side = null, dx = mx;
      if (deep) dx = Math.max(0, mx);
      else {
        side = mx < 0 ? ORDER[idx + 1] : ORDER[idx - 1];
        if (!side) dx = mx * 0.15;   // rubber band at the ends
      }
      setD({ dx, side: side || null, phase: 'drag' });
    },
    onTouchEnd: () => {
      const s = st.current;
      st.current = null;
      const cur = dRef.current;
      if (!s || !cur || cur.phase !== 'drag') return;
      const go = Math.abs(cur.dx) > W * 0.28 || (Math.abs(s.v) > 0.45 && Math.sign(s.v) === Math.sign(cur.dx) && Math.abs(cur.dx) > 24);
      if (deep) {
        if (go && cur.dx > 0) finish(W, () => history.back()); else finish(0);
        return;
      }
      if (go && cur.side) {
        const side = cur.side;
        if (navigator.vibrate) navigator.vibrate(8);
        finish(cur.dx < 0 ? -W : W, () => useUI.getState().setTab(side, { instant: true }));
      } else finish(0);
    }
  };
  handlers.onTouchCancel = handlers.onTouchEnd;

  const ease = 'transform .26s cubic-bezier(.2,.8,.2,1)';
  const curStyle = d ? { transform: `translate3d(${d.dx}px,0,0)`, transition: d.phase === 'settle' ? ease : 'none', willChange: 'transform' } : undefined;
  const sideStyle = d?.side ? { transform: `translate3d(${d.dx + (d.dx < 0 ? W : -W)}px,0,0)`, transition: d.phase === 'settle' ? ease : 'none' } : undefined;
  const progress = d?.side ? -d.dx / W : null;
  return { handlers, curStyle, side: d?.side || null, sideStyle, progress, dragging: d?.phase === 'drag' };
}
