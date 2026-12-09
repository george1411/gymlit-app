import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Check } from 'lucide-react';
import { todayKey } from './dates';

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

export const Chev = ({ color = '#555', size = 15, rotate = 0 }) => (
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
        {pct > 0 && <circle cx={c} cy={c} r={r} fill="none" stroke="#818CF8" strokeWidth={stroke} strokeLinecap="round"
          transform={`rotate(-90 ${c} ${c})`} strokeDasharray={`${(C * Math.min(1, pct)).toFixed(1)} ${C.toFixed(1)}`}
          style={{ transition: 'stroke-dasharray .6s ease' }} />}
      </svg>
      {children && <div className="ring-center">{children}</div>}
    </div>
  );
};

export function Sheet({ title, children }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);
  return (
    <>
      <div className="sheet-backdrop" onClick={() => history.back()} />
      <div className="sheet" role="dialog">
        <div className="grab" />
        {title && <div className="sheet-title">{title}</div>}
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
