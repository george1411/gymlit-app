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

const TABS = [
  ['home', 'HOME'],
  ['workout', 'TRAIN'],
  ['nutrition', 'FOOD'],
  ['schedule', 'PLAN'],
  ['progress', 'STATS']
];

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

  const tab = useUI(s => s.tab);
  const setTab = useUI(s => s.setTab);

  const ui = useUI();
  const swipe = useSwipe(ui);

  if (!ready) return <div className="splash" />;

  // a new key per view restarts its entrance animation
  const viewKey = [tab, ui.workoutView, ui.openEx, ui.openPlan, ui.openDay, ui.strengthOpen].join('|');

  return (
    <>
      <div className="swipe-area" {...swipe.handlers} style={swipe.style}>
        <div key={viewKey} className={'view ' + ui.lastNav}>
          {tab === 'home' && <Home today={today} />}
          {tab === 'workout' && <Workout today={today} />}
          {tab === 'nutrition' && <Nutrition today={today} />}
          {tab === 'schedule' && <Schedule today={today} />}
          {tab === 'progress' && <Progress today={today} />}
        </div>
      </div>
      <nav className="tabbar">
        {TABS.map(([id, label]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
      <Sheets today={today} />
    </>
  );
}

const ORDER = ['home', 'workout', 'nutrition', 'schedule', 'progress'];

/** Horizontal swipe: switch tabs, or go back from a deeper screen. The page follows the finger a little. */
function useSwipe(ui) {
  const st = useRef(null);
  const [dx, setDx] = useState(0);
  const [settling, setSettling] = useState(false);
  const deep = !!(ui.openEx || ui.openPlan || ui.strengthOpen || ui.openDay != null);

  const reset = () => { setSettling(true); setDx(0); setTimeout(() => setSettling(false), 220); };

  const handlers = {
    onTouchStart: e => {
      if (e.touches.length !== 1) return;
      const t = e.target;
      if (t.closest('input, textarea, select, .grip, .no-swipe, [data-sortable]')) return;
      st.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), lock: null };
    },
    onTouchMove: e => {
      const s = st.current;
      if (!s) return;
      const mx = e.touches[0].clientX - s.x, my = e.touches[0].clientY - s.y;
      if (!s.lock) {
        if (Math.abs(mx) < 10 && Math.abs(my) < 10) return;
        s.lock = Math.abs(mx) > Math.abs(my) * 1.4 ? 'x' : 'y';
      }
      if (s.lock !== 'x') return;
      const i = ORDER.indexOf(ui.tab);
      const blocked = deep ? mx < 0 : (mx > 0 && i === 0) || (mx < 0 && i === ORDER.length - 1);
      setDx(blocked ? mx * 0.08 : mx * 0.3);
    },
    onTouchEnd: e => {
      const s = st.current;
      st.current = null;
      if (!s || s.lock !== 'x') { if (dx) reset(); return; }
      const mx = e.changedTouches[0].clientX - s.x;
      const fast = Math.abs(mx) / Math.max(1, Date.now() - s.t) > 0.5;
      reset();
      if (Math.abs(mx) < 70 && !(fast && Math.abs(mx) > 35)) return;
      if (deep) { if (mx > 0) history.back(); return; }
      const i = ORDER.indexOf(ui.tab) + (mx < 0 ? 1 : -1);
      if (i >= 0 && i < ORDER.length) { useUI.getState().setTab(ORDER[i]); if (navigator.vibrate) navigator.vibrate(8); }
    }
  };
  handlers.onTouchCancel = handlers.onTouchEnd;
  const style = dx || settling ? { transform: `translateX(${dx}px)`, transition: settling ? 'transform .2s ease' : 'none' } : undefined;
  return { handlers, style };
}
