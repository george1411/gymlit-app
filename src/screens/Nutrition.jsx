import { useRef, useState } from 'react';
import { SlidersHorizontal, Plus, Sparkles, Camera, Image as ImageIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { shrinkPhoto } from '../photo';
import { useData, useUI } from '../store';
import { Bar, Chev } from '../ui';
import { fromKey, DOW_SHORT, MONTHS, addDays } from '../dates';
import { sumMeals, fmt } from '../logic';



export function Glasses({ today }) {
  const water = useData(s => s.water[today] || 0);
  const goal = useData(s => s.waterGoal);
  const setWater = useData(s => s.setWater);
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14 }}>
      {Array.from({ length: goal }, (_, i) => {
        const full = i < water;
        return (
          <button key={i} aria-label={`${i + 1} glasses`} onClick={() => setWater(today, i + 1 === water ? i : i + 1)}
            style={{ color: full ? 'var(--lime)' : '#38393b', transition: 'color .15s', padding: '2px 0' }}>
            <svg width="30" height="40" viewBox="0 0 30 40" aria-hidden="true">
              <path d="M6.2 13 L23.8 13 L22.1 35.5 Q21.9 37.5 19.9 37.5 L10.1 37.5 Q8.1 37.5 7.9 35.5 Z" fill={full ? 'rgb(var(--accent-rgb) / 0.55)' : 'transparent'} style={{ transition: 'fill .2s' }} />
              <path d="M3 3 L27 3 L23.6 35.8 Q23.3 38.5 20.6 38.5 L9.4 38.5 Q6.7 38.5 6.4 35.8 Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            </svg>
          </button>
        );
      })}
    </div>
  );
}

const MEALS = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACKS'];
const condDate = k => { const d = fromKey(k); return `${DOW_SHORT[d.getDay()]} ${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()].slice(0, 3).toUpperCase()}`; };

export function WaterCard({ today }) {
  const water = useData(s => s.water[today] || 0);
  const goal = useData(s => s.waterGoal);
  const setWater = useData(s => s.setWater);
  const litres = (water * 0.25).toFixed(2).replace(/\.?0+$/, '');
  return (
    <div className="card">
      <div className="flex" style={{ gap: 12 }}>
        <div className="grow">
          <div className="label">Water</div>
          <div className="flex" style={{ gap: 8, alignItems: 'baseline', marginTop: 2 }}>
            <span className="cond" style={{ fontSize: 40, lineHeight: 1, color: 'var(--lime)' }}>{litres || 0} L</span>
            <span style={{ fontSize: 13, color: '#969799' }}>of {goal * 0.25} L · {water} / {goal} glasses</span>
          </div>
        </div>
        <button className="roundbtn" style={{ width: 44, height: 44, background: 'rgb(var(--accent-rgb) / 0.14)', color: 'var(--lime)' }} aria-label="Add a glass of water"
          onClick={() => { setWater(today, Math.min(goal, water + 1)); if (navigator.vibrate) navigator.vibrate(10); }}><Plus size={18} strokeWidth={3} /></button>
      </div>
      <Glasses today={today} />
    </div>
  );
}

export const FOOD_DAYS_BACK = 30;
/** The day the Food tab shows: today, or an earlier day up to FOOD_DAYS_BACK ago. */
export const foodDayOf = (fd, today) => (fd && fd < today && fd >= addDays(today, -FOOD_DAYS_BACK) ? fd : today);

export default function Nutrition({ today: realToday }) {
  const s = useData();
  const fd = useUI(u => u.foodDay);
  const today = foodDayOf(fd, realToday);          // the day being viewed
  const isToday = today === realToday;
  const oldest = addDays(realToday, -FOOD_DAYS_BACK);
  const go = n => { const d = addDays(today, n); useUI.setState({ foodDay: d >= realToday ? null : d < oldest ? oldest : d }); };
  const { nav } = useUI.getState();
  const camRef = useRef(null), galRef = useRef(null);
  const [photoMenu, setPhotoMenu] = useState(false);
  const onPhoto = async e => {
    const f = e.target.files?.[0]; e.target.value = ''; setPhotoMenu(false);
    if (!f) return;
    let photo = null; try { photo = await shrinkPhoto(f); } catch {}
    nav({ sheet: 'food', sheetData: photo ? { photo } : null });
  };
  const items = s.meals[today] || [];
  const eaten = sumMeals(items);
  const g = s.goals;
  const left = Math.max(0, g.kcal - eaten.kcal);
  const macros = [['PROTEIN', eaten.protein, g.protein], ['CARBS', eaten.carbs, g.carbs], ['FAT', eaten.fat, g.fat]];

  return (
    <div className="screen">
      <div className="between">
        <div className="flex" style={{ gap: 4 }}>
          <button className="daynav" onClick={() => go(-1)} disabled={today <= oldest} aria-label="Previous day"><ChevronLeft size={18} /></button>
          <span className="cond" style={{ fontSize: 18, fontWeight: 700, letterSpacing: '.06em', color: isToday ? '#969799' : '#f2f3f5', minWidth: 104, textAlign: 'center' }}>{condDate(today)}</span>
          <button className="daynav" onClick={() => go(1)} disabled={isToday} aria-label="Next day"><ChevronRight size={18} /></button>
          {!isToday && <button className="linkbtn" style={{ marginLeft: 6, fontSize: 13 }} onClick={() => useUI.setState({ foodDay: null })}>Today</button>}
        </div>
        <button className="pillbtn" onClick={() => nav({ sheet: 'goals' })}><SlidersHorizontal size={13} />Goals</button>
      </div>

      <div>
        <div className="eyebrow">{isToday ? 'Calories left' : 'Calories left that day'}</div>
        <h1 className="mega">{fmt(left)}</h1>
        <div className="between" style={{ marginTop: 10, fontSize: 13, color: '#c5c6c8' }}>
          <span><b style={{ color: '#f2f3f5' }}>{fmt(eaten.kcal)}</b> eaten</span><span><b style={{ color: '#f2f3f5' }}>{fmt(g.kcal)}</b> goal</span>
        </div>
        <div style={{ marginTop: 8 }}><Bar h={10} pct={g.kcal ? eaten.kcal / g.kcal * 100 : 0} /></div>
      </div>

      <div className="statrow">
        {macros.map(([label, val, max]) => (
          <div key={label}>
            <div className="statlbl" style={{ marginTop: 0 }}>{label}</div>
            <div className="cond" style={{ fontSize: 30, lineHeight: 1, marginTop: 6 }}>{Math.round(val)}<span style={{ fontSize: 16, color: '#6a6b6d' }}>/{max}g</span></div>
            <div style={{ marginTop: 8, width: '86%' }}><Bar h={4} pct={max ? val / max * 100 : 0} /></div>
          </div>
        ))}
      </div>

      <WaterCard today={today} />

      <div style={{ position: 'relative' }}>
      <div className="flex" style={{ gap: 8, padding: '8px 8px 8px 16px', borderRadius: 16, background: '#141517', border: '1px solid rgb(var(--accent-rgb) / 0.35)' }}>
        <button className="flex grow" onClick={() => nav({ sheet: 'food' })} style={{ gap: 12, minWidth: 0, padding: '6px 0' }}>
          <Sparkles size={18} color="var(--lime)" style={{ flexShrink: 0 }} />
          <span className="grow ellipsis" style={{ fontSize: 14, color: '#969799', textAlign: 'left' }}>Describe a meal</span>
        </button>
        <button onClick={() => setPhotoMenu(x => !x)} aria-label="Add food from a photo"
          style={{ width: 38, height: 38, flexShrink: 0, borderRadius: '50%', border: '1px solid rgb(var(--accent-rgb) / 0.45)', color: 'var(--lime)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Camera size={18} />
        </button>
        <button onClick={() => nav({ sheet: 'food' })} aria-label="Add food"
          style={{ width: 38, height: 38, flexShrink: 0, borderRadius: '50%', background: 'var(--lime)', color: '#0a0b0d', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Plus size={17} strokeWidth={3} />
        </button>
        <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={onPhoto} />
        <input ref={galRef} type="file" accept="image/*" hidden onChange={onPhoto} />
      </div>
        {photoMenu && <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 20 }} onClick={() => setPhotoMenu(false)} />
          <div className="photomenu">
            <button onClick={() => camRef.current?.click()}><Camera size={18} />Take photo</button>
            <button onClick={() => galRef.current?.click()}><ImageIcon size={18} />Choose from gallery</button>
          </div>
        </>}
      </div>

      {!items.length && <div className="empty">{isToday ? 'Nothing logged yet today.' : 'Nothing logged on this day.'}</div>}
      {MEALS.map(meal => {
        const its = items.filter(m => m.meal === meal);
        if (!its.length) return null;
        return (
          <div key={meal} className="card" style={{ padding: '4px 14px' }}>
            <div className="between" style={{ alignItems: 'baseline', padding: '10px 0 4px' }}>
              <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.12em', color: 'var(--lime)' }}>{meal}</span>
              <span className="cond" style={{ fontSize: 18 }}>{fmt(sumMeals(its).kcal)} <span style={{ color: '#6a6b6d', fontSize: 14 }}>KCAL</span></span>
            </div>
            {its.map(m => (
              <button key={m.id} className="flex" style={{ width: '100%', gap: 10, padding: '10px 0', borderTop: '1px solid #202123' }} onClick={() => nav({ sheet: 'meal', sheetData: m.id })}>
                <div className="grow">
                  <div className="ellipsis" style={{ fontSize: 14, fontWeight: 600 }}>{m.name}</div>
                  <div style={{ fontSize: 11.5, color: '#969799', marginTop: 1 }}>{m.qty}{m.protein ? ` · P ${Math.round(m.protein)}g` : ''}</div>
                </div>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#c5c6c8' }}>{fmt(m.kcal)}</span>
                <Chev size={14} color="#6a6b6d" />
              </button>
            ))}
          </div>
        );
      })}
    </div>
  );
}
