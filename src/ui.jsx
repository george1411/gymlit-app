import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Check, Pencil } from 'lucide-react';
import { todayKey } from './dates';
import { useData } from './store';
import { aiCredit, fmtUsd } from './aiCost';

export function useToday() {
  const [t, setT] = useState(todayKey);
  useEffect(() => {
    const upd = () => setT(todayKey());
    const id = setInterval(upd, 60000);
    document.addEventListener('visibilitychange', upd);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', upd); };
  }, []);
  return t;
}

export const Card = ({ className = '', onClick, children, style }) => (
  <div className={'card' + (onClick ? ' tap' : '') + (className ? ' ' + className : '')} onClick={onClick} style={style}>{children}</div>
);

export const Back = ({ label }) => (
  <button className="back" onClick={() => history.back()}><ChevronLeft size={15} />{label}</button>
);

export const Chev = ({ color = '#6a6b6d', size = 15, rotate = 0 }) => (
  <ChevronRight size={size} color={color} style={{ flexShrink: 0, transition: 'transform .2s', transform: `rotate(${rotate}deg)` }} />
);

export const CheckCircle = ({ on, onClick }) => (
  <button className={'check' + (on ? ' on' : '')} onClick={onClick} aria-label={on ? 'Mark not done' : 'Mark done'}>
    <Check size={13} strokeWidth={3} />
  </button>
);

export const Bar = ({ pct, grad, h = 6 }) => (
  <div className="bar" style={{ height: h }}>
    <div style={{ width: Math.max(0, Math.min(100, pct)) + '%', background: grad }} />
  </div>
);

export const Ring = ({ size, r, stroke, pct, children }) => {
  const C = 2 * Math.PI * r, c = size / 2;
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={c} cy={c} r={r} fill="none" stroke="#222" strokeWidth={stroke} />
        {pct > 0 && <circle cx={c} cy={c} r={r} fill="none" stroke="var(--lime)" strokeWidth={stroke} strokeLinecap="round"
          transform={`rotate(-90 ${c} ${c})`} strokeDasharray={`${(C * Math.min(1, pct)).toFixed(1)} ${C.toFixed(1)}`}
          style={{ transition: 'stroke-dasharray .6s ease' }} />}
      </svg>
      {children && <div className="ring-center">{children}</div>}
    </div>
  );
};

export function Sheet({ title, children }) {
  const ref = useRef(null);
  const drag = useRef(null);
  const [dy, setDy] = useState(0);
  const [phase, setPhase] = useState('open'); // open | dragging | settling | closing
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const close = () => {
    if (phase === 'closing') return;
    setPhase('closing');
    setTimeout(() => history.back(), 180);
  };

  // swipe down to close: from the handle/title anywhere, or from the content when it's scrolled to the top
  const onTouchStart = e => {
    const el = ref.current;
    const onHandle = !!e.target.closest('.sheet-head');
    if (!onHandle && (el.scrollTop > 0 || e.target.closest('input, textarea, select'))) return;
    drag.current = { y: e.touches[0].clientY, t: Date.now(), onHandle, active: false };
  };
  const onTouchMove = e => {
    const d = drag.current;
    if (!d) return;
    const delta = e.touches[0].clientY - d.y;
    if (!d.active) {
      if (delta < -4) { drag.current = null; return; }   // swiping up = normal scroll
      if (delta > 6) { d.active = true; setPhase('dragging'); }
    }
    if (d.active) setDy(Math.max(0, delta));
  };
  const onTouchEnd = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.active) return;
    const v = dy / Math.max(1, Date.now() - d.t);
    if (dy > 110 || (dy > 40 && v > 0.6)) close();
    else { setPhase('settling'); setDy(0); setTimeout(() => setPhase('open'), 200); }
  };

  const style = phase === 'closing'
    ? { transform: 'translateY(100%)', transition: 'transform .18s ease-in' }
    : phase === 'dragging' ? { transform: `translateY(${dy}px)`, transition: 'none' }
    : phase === 'settling' ? { transform: 'translateY(0)', transition: 'transform .2s ease' } : undefined;

  return (
    <>
      <div className="sheet-backdrop" onClick={close} style={phase === 'closing' ? { opacity: 0, transition: 'opacity .18s' } : dy ? { opacity: Math.max(0.2, 1 - dy / 400) } : undefined} />
      <div className="sheet" role="dialog" ref={ref} style={style}
        onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}>
        <div className="sheet-head">
          <div className="grab" />
          {title && <div className="sheet-title" style={{ marginTop: 12 }}>{title}</div>}
        </div>
        {children}
      </div>
    </>
  );
}

export const Pills = ({ options, value, onChange }) => (
  <div className="pills">
    {options.map(([v, label]) => (
      <button key={v} className={'pill-opt' + (value === v ? ' on' : '')} onClick={() => onChange(v)}>{label}</button>
    ))}
  </div>
);

export const Seg = ({ options, value, onChange }) => (
  <div className="seg">
    {options.map(([v, label]) => (
      <button key={v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{label}</button>
    ))}
  </div>
);

/** points: number[] → "x,y x,y" scaled into the box */
export function scalePoints(vals, w, h, padX, padY, lo, hi) {
  const min = lo ?? Math.min(...vals), max = hi ?? Math.max(...vals);
  const span = (max - min) || 1;
  return vals.map((v, i) => ({
    x: vals.length === 1 ? w / 2 : padX + i * ((w - 2 * padX) / (vals.length - 1)),
    y: padY + (max - v) / span * (h - 2 * padY)
  }));
}
export const ptsStr = pts => pts.map(p => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ');

/**
 * Touch-friendly drag-to-reorder for a vertical list.
 * const sort = useDragSort(items.length, (from, to) => ...);
 * <div ref={sort.ref(i)} style={sort.style(i)}> … <button {...sort.handle(i)}>⋮⋮</button>
 */
export function useDragSort(count, onMove) {
  const [drag, setDrag] = useState(null); // { from, to, dy, h }
  const els = useRef([]);
  const d = useRef(null);

  const recompute = () => {
    const st = d.current;
    if (!st) return;
    const dy = st.pointerY - st.startY + (window.scrollY - st.startScroll);
    const center = st.rects[st.from].top + st.h / 2 + dy;
    let to = 0;
    st.rects.forEach((r, i) => { if (i !== st.from && r.top + r.height / 2 < center) to++; });
    st.to = to;
    setDrag({ from: st.from, to, dy, h: st.h });
  };

  const loop = () => {
    const st = d.current;
    if (!st) return;
    const bottomZone = window.innerHeight - 150; // keep clear of the tab bar
    if (st.pointerY < 90) window.scrollBy(0, -Math.ceil((90 - st.pointerY) / 6));
    else if (st.pointerY > bottomZone) window.scrollBy(0, Math.ceil((st.pointerY - bottomZone) / 6));
    recompute();
    st.raf = requestAnimationFrame(loop);
  };

  const end = () => {
    const st = d.current;
    if (!st) return;
    cancelAnimationFrame(st.raf);
    d.current = null;
    document.body.style.userSelect = '';
    setDrag(null);
    if (st.to !== st.from) onMove(st.from, st.to);
  };

  const handle = i => ({
    style: { touchAction: 'none', cursor: 'grab' },
    'aria-label': 'Drag to reorder',
    onPointerDown: e => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const rects = els.current.slice(0, count).map(el => el.getBoundingClientRect());
      d.current = { from: i, to: i, startY: e.clientY, pointerY: e.clientY, startScroll: window.scrollY, rects, h: rects[i].height };
      document.body.style.userSelect = 'none';
      if (navigator.vibrate) navigator.vibrate(12);
      setDrag({ from: i, to: i, dy: 0, h: rects[i].height });
      d.current.raf = requestAnimationFrame(loop);
    },
    onPointerMove: e => { if (d.current) d.current.pointerY = e.clientY; },
    onPointerUp: end,
    onPointerCancel: end
  });

  const style = i => {
    if (!drag) return {};
    const { from, to, dy, h } = drag;
    if (i === from) return { transform: `translateY(${dy}px)`, position: 'relative', zIndex: 5, background: '#191a1c', borderRadius: 12, boxShadow: '0 10px 28px rgba(0,0,0,.6)', margin: '0 -10px', paddingLeft: 10, paddingRight: 10 };
    let shift = 0;
    if (from < to && i > from && i <= to) shift = -h;
    if (to < from && i >= to && i < from) shift = h;
    return { transform: `translateY(${shift}px)`, transition: 'transform .18s ease' };
  };

  return { handle, style, ref: i => el => { els.current[i] = el; }, dragging: drag?.from ?? null };
}

/** Title that shows as text with a pencil; tap to rename. */
export function EditableTitle({ value, onChange, className = 'h1x', label = 'name' }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const box = useRef(null);
  const save = v => { const x = String(v).trim(); if (x && x !== value) onChange(x); setEditing(false); };
  const small = className === 'muscle-edit';
  if (editing && small) return (
    <input className={'title-input ' + className} autoFocus value={draft} aria-label={'Edit ' + label}
      onChange={e => setDraft(e.target.value)} onBlur={() => save(draft)} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setDraft(value); setEditing(false); } }} />
  );
  if (editing) return (
    // same look as renaming a Freestyle workout: the name stays in place, underlined, with Done below
    <div ref={box} style={{ width: '100%' }}>
      <input className={className + ' title-edit'} autoFocus value={draft} placeholder={value} aria-label={'Edit ' + label}
        onChange={e => setDraft(e.target.value)}
        onBlur={() => setTimeout(() => { if (box.current && !box.current.contains(document.activeElement)) save(draft); }, 120)}
        onKeyDown={e => { if (e.key === 'Enter') save(draft); if (e.key === 'Escape') { setDraft(value); setEditing(false); } }} />
      <div className="between" style={{ marginTop: 8 }}>
        <span className="small">Rename {label}</span>
        <button className="linkbtn" onMouseDown={e => e.preventDefault()} onClick={() => save(draft)}>Done</button>
      </div>
    </div>
  );
  return (
    <button className={'flex ' + className} style={{ gap: 10, maxWidth: '100%', textAlign: 'left' }} onClick={() => { setDraft(value); setEditing(true); }} aria-label={'Rename ' + label}>
      <span className="ellipsis">{value}</span>
      {small && <Pencil size={15} color="#555" style={{ flexShrink: 0 }} />}
    </button>
  );
}

/** Warning shown when the AI credit the user entered will run out within a few days. */
export function AiLowNote({ style }) {
  const s = useData();
  const c = aiCredit(s);
  if (!c || !c.low || !s.aiKey) return null;
  const out = c.left < 0.002;
  return (
    <div style={{ border: '1px solid rgba(255,154,106,0.45)', background: 'rgba(255,154,106,0.08)', borderRadius: 14, padding: '11px 13px', fontSize: 13, lineHeight: 1.45, ...style }}>
      <b style={{ color: '#ff9a6a' }}>{out ? 'AI credit used up' : 'AI credit almost used up'}</b>
      <div style={{ color: '#c5c6c8', marginTop: 2 }}>
        {out ? 'Meal logging and Ask may stop working.' : `About ${fmtUsd(c.left)} left${isFinite(c.daysLeft) ? ` — roughly ${Math.max(1, Math.floor(c.daysLeft))} day${Math.floor(c.daysLeft) === 1 ? '' : 's'} at your pace` : ''}.`} Top up at console.anthropic.com, then type the new balance in Settings.
      </div>
    </div>
  );
}
