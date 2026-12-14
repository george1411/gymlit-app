import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useData, useUI } from './store';
import { useToday } from './ui';
import { resolveMuscles, allExerciseNames } from './muscles';
import { syncSteps, handleGoogleRedirect } from './googleSteps';
import Home from './screens/Home';
import Workout from './screens/Workout';
import Nutrition from './screens/Nutrition';
import Schedule from './screens/Schedule';
import Progress from './screens/Progress';
import Onboarding from './screens/Onboarding';
import Sheets from './screens/Sheets';

const ORDER = ['home', 'nutrition', 'workout', 'schedule', 'progress'];

const TABS = [
  ['home', 'HOME'],
  ['nutrition', 'FOOD'],
  ['workout', 'TRAIN'],   // the main tab: in the middle, with a quiet accent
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
  const onboarded = useData(s => s.onboarded);
  useEffect(() => { if (ready) resolveMuscles(allExerciseNames(useData.getState())); }, [ready, aiKey]);

  const ui = useUI();
  const tab = ui.tab;
  const pager = usePager(ui);
  const viewKeyEarly = [ui.tab, ui.workoutView, ui.openEx, ui.openPlan, ui.openDay, ui.strengthOpen].join('|');
  // once the new screen is in place (before it paints), drop the swipe transforms
  useLayoutEffect(() => { if (pager.busy.current) pager.clear(); }, [viewKeyEarly]);

  if (!ready) return <div className="splash" />;
  if (!onboarded) return <Onboarding />;

  // a new key per view restarts its entrance animation
  const viewKey = [tab, ui.workoutView, ui.openEx, ui.openPlan, ui.openDay, ui.strengthOpen].join('|');
  const pillIdx = ORDER.indexOf(ui.pillTab || tab);

  return (
    <>
      <div className="swipe-area" {...pager.handlers}>
        <div ref={pager.curRef}>
          <div key={viewKey} className={'view ' + ui.lastNav}>
            <Screen tab={tab} today={today} />
          </div>
        </div>
      </div>
      {pager.side && (
        <div className="pager-side" ref={pager.sideRef} aria-hidden="true">
          <Screen tab={pager.side} today={today} />
        </div>
      )}
      <nav className="tabbar">
        <div className="tabpill" style={{ transform: `translateX(${pillIdx * 100}%)` }} />
        {TABS.map(([id, label]) => (
          <button key={id} className={((ui.pillTab || tab) === id ? 'on' : '') + (id === 'workout' ? ' main' : '')} onClick={() => ui.setTab(id)}>{label}</button>
        ))}
      </nav>
      <Sheets today={today} />
    </>
  );
}

/**
 * Swipe between tabs like a carousel: the neighbouring tab is rendered beside the current one
 * and both follow the finger 1:1. Transforms are written straight to the DOM (no React render
 * per finger move) so it stays smooth. On deeper screens a right swipe goes back.
 */
function usePager(ui) {
  const st = useRef(null);
  const curRef = useRef(null);
  const sideRef = useRef(null);
  const [side, setSide] = useState(null);   // { tab, dir } — dir -1: next tab comes from the right, +1: from the left
  const pos = useRef({ dx: 0, dir: 0 });     // last applied offset, kept after the finger lifts
  const busy = useRef(false);
  const pending = useRef(null);   // finishes a settling swipe right away if a new one starts
  const deep = !!(ui.openEx || ui.openPlan || ui.strengthOpen || ui.openDay != null);
  const idx = ORDER.indexOf(ui.tab);

  const sideX = (dx, dir) => dx + (dir < 0 ? window.innerWidth : -window.innerWidth);
  const apply = (dx, animate) => {
    pos.current.dx = dx;
    const tr = animate ? 'transform .26s cubic-bezier(.2,.8,.2,1)' : 'none';
    if (curRef.current) { curRef.current.style.transition = tr; curRef.current.style.transform = dx ? `translate3d(${dx}px,0,0)` : ''; }
    if (sideRef.current) { sideRef.current.style.transition = tr; sideRef.current.style.transform = `translate3d(${sideX(dx, pos.current.dir)}px,0,0)`; }
  };
  // a freshly mounted neighbour gets its position before it is ever painted
  useLayoutEffect(() => {
    if (side && sideRef.current) { sideRef.current.style.transition = 'none'; sideRef.current.style.transform = `translate3d(${sideX(pos.current.dx, side.dir)}px,0,0)`; }
  }, [side]);
  const clear = () => {
    if (curRef.current) { curRef.current.style.transition = ''; curRef.current.style.transform = ''; }
    st.current = null; busy.current = false; pending.current = null; pos.current = { dx: 0, dir: 0 }; setSide(null);
  };
  // run a step once: either when its timer fires or when a new swipe interrupts it
  const later = (fn, ms) => {
    let done = false;
    const run = () => { if (done) return; done = true; clearTimeout(id); fn(); };
    const id = setTimeout(run, ms);
    pending.current = run;
  };

  const handlers = {
    onTouchStart: e => {
      if (e.touches.length !== 1) return;
      if (busy.current) {                       // previous swipe still settling: finish it now
        const run = pending.current;
        if (!run) return;
        flushSync(run);
        if (busy.current) flushSync(clear);
      }
      if (e.target.closest('textarea, select, .grip, .no-swipe')) return;
      const x = e.touches[0].clientX;
      st.current = { x, y: e.touches[0].clientY, lock: null, lastX: x, lastT: Date.now(), v: 0, dx: 0, dir: 0, raf: 0 };
    },
    onTouchMove: e => {
      const s = st.current;
      if (!s || busy.current) return;
      const x = e.touches[0].clientX, mx = x - s.x, my = e.touches[0].clientY - s.y;
      if (!s.lock) {
        if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
        s.lock = Math.abs(mx) > Math.abs(my) * 1.3 ? 'x' : 'y';
        if (s.lock === 'y') { st.current = null; return; }
      }
      const now = Date.now();
      s.v = (x - s.lastX) / Math.max(1, now - s.lastT); s.lastX = x; s.lastT = now;
      if (deep) { s.dx = Math.max(0, mx); s.dir = 0; }
      else {
        const dir = mx < 0 ? -1 : 1;
        const next = ORDER[idx - dir];
        if (dir !== s.dir) { s.dir = dir; pos.current.dir = dir; setSide(next ? { tab: next, dir } : null); }
        s.dx = next ? mx : mx * 0.15;   // rubber band at the ends
      }
      if (!s.raf) s.raf = requestAnimationFrame(() => { s.raf = 0; if (st.current === s) apply(s.dx, false); });
    },
    onTouchEnd: () => {
      const s = st.current;
      st.current = null;
      if (!s || s.lock !== 'x') return;
      cancelAnimationFrame(s.raf);
      const W = window.innerWidth;
      const go = Math.abs(s.dx) > W * 0.28 || (Math.abs(s.v) > 0.45 && Math.sign(s.v) === Math.sign(s.dx) && Math.abs(s.dx) > 24);
      busy.current = true;
      if (deep) {
        if (go && s.dx > 0) { apply(W, true); later(() => { history.back(); setTimeout(() => busy.current && clear(), 700); }, 260); }
        else { apply(0, true); later(clear, 260); }
        return;
      }
      const next = ORDER[idx - s.dir];
      if (go && next) {
        if (navigator.vibrate) navigator.vibrate(8);
        useUI.setState({ pillTab: next });            // slide the tab pill once, as the page settles
        apply(s.dir < 0 ? -W : W, true);
        later(() => { flushSync(() => useUI.getState().setTab(next, { instant: true })); if (busy.current) clear(); }, 260);
      } else { apply(0, true); later(clear, 260); }
    }
  };
  handlers.onTouchCancel = handlers.onTouchEnd;
  return { handlers, curRef, sideRef, side: side?.tab || null, sideDir: side?.dir || 0, clear, busy };
}
