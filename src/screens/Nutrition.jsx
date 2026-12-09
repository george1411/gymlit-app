import { SlidersHorizontal, Plus } from 'lucide-react';
import { useData, useUI } from '../store';
import { Card, Ring, Bar, Chev } from '../ui';
import { fmtEyebrow } from '../dates';
import { sumMeals, fmt } from '../logic';

const MEALS = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACKS'];

export function Glasses({ today }) {
  const water = useData(s => s.water[today] || 0);
  const goal = useData(s => s.waterGoal);
  const setWater = useData(s => s.setWater);
  return (
    <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
      {Array.from({ length: goal }, (_, i) => {
        const full = i < water;
        return (
          <button key={i} aria-label={`${i + 1} glasses`} onClick={() => setWater(today, i + 1 === water ? i : i + 1)}
            style={{ flex: 1, display: 'flex', justifyContent: 'center', padding: '4px 0', color: full ? '#38bdf8' : 'rgba(255,255,255,0.2)', transition: 'color .15s' }}>
            <svg width="22" height="30" viewBox="0 0 22 30">
              <path d="M4.5 9 L17.5 9 L16.2 27 Q16.1 28.5 14.6 28.5 L7.4 28.5 Q5.9 28.5 5.8 27 Z" fill={full ? 'rgba(56,189,248,0.45)' : 'transparent'} stroke="none" />
              <path d="M2.5 2 L19.5 2 L17.2 27 Q17 29 15 29 L7 29 Q5 29 4.8 27 Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
          </button>
        );
      })}
    </div>
  );
}

export default function Nutrition({ today }) {
  const s = useData();
  const { nav } = useUI.getState();
  const items = s.meals[today] || [];
  const eaten = sumMeals(items);
  const g = s.goals;
  const left = Math.max(0, g.kcal - eaten.kcal);
  const water = s.water[today] || 0;
  const macros = [
    ['PROTEIN', eaten.protein, g.protein, 'linear-gradient(90deg,#334,#a5b4fc)'],
    ['CARBS', eaten.carbs, g.carbs, 'linear-gradient(90deg,#334,#a5b4fc)'],
    ['FAT', eaten.fat, g.fat, 'linear-gradient(90deg,#1e3a5f,#38bdf8)']
  ];

  return (
    <div className="screen">
      <div style={{ paddingTop: 6, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <div>
          <span className="eyebrow">{fmtEyebrow(today)}</span>
          <div className="h1" style={{ marginTop: 4 }}>Nutrition</div>
        </div>
        <button className="pillbtn" onClick={() => nav({ sheet: 'goals' })}><SlidersHorizontal size={13} />Goals</button>
      </div>

      <Card style={{ padding: '20px 18px' }}>
        <div className="flex" style={{ gap: 18 }}>
          <Ring size={116} r={50} stroke={8} pct={g.kcal ? eaten.kcal / g.kcal : 0}>
            <span style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-.02em', lineHeight: 1.1 }}>{fmt(left)}</span>
            <span style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '.1em', color: '#888' }}>KCAL LEFT</span>
          </Ring>
          <div className="grow" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            {macros.map(([label, val, max, grad]) => (
              <div key={label}>
                <div className="between" style={{ alignItems: 'baseline' }}>
                  <span className="label-sm">{label}</span>
                  <span style={{ fontSize: 11, color: '#888' }}><span style={{ color: '#f0f0f0', fontWeight: 700 }}>{Math.round(val)}</span>/{max}g</span>
                </div>
                <div style={{ marginTop: 5 }}><Bar h={4} pct={max ? val / max * 100 : 0} grad={grad} /></div>
              </div>
            ))}
          </div>
        </div>
        <div className="hair small" style={{ textAlign: 'center', marginTop: 14, paddingTop: 12 }}>
          <span style={{ color: '#f0f0f0', fontWeight: 700 }}>{fmt(eaten.kcal)}</span> consumed · <span style={{ color: '#f0f0f0', fontWeight: 700 }}>{fmt(g.kcal)}</span> kcal goal
        </div>
      </Card>

      <Card>
        <div className="between" style={{ alignItems: 'baseline' }}>
          <span className="label">Water</span>
          <span className="small"><span style={{ color: '#f0f0f0', fontWeight: 700 }}>{water}</span> / {s.waterGoal} glasses</span>
        </div>
        <Glasses today={today} />
        <div className="note" style={{ marginTop: 8, textAlign: 'center' }}>Tap a glass to set how many you've had.</div>
      </Card>

      <Card>
        <div className="between">
          <span className="label">Today's meals</span>
          <div className="flex" style={{ gap: 10 }}>
            {items.length > 0 && <span style={{ fontSize: 10.5, fontWeight: 700, color: '#888', background: 'rgba(255,255,255,0.06)', padding: '3px 8px', borderRadius: 6 }}>{items.length} {items.length === 1 ? 'item' : 'items'}</span>}
            <button className="iconbtn" onClick={() => nav({ sheet: 'food' })} aria-label="Add food"><Plus size={18} strokeWidth={2.5} /></button>
          </div>
        </div>
        <div style={{ marginTop: 8 }}>
          {!items.length && <div className="empty">Nothing logged yet — tap + to add a meal.</div>}
          {items.length > 0 && <div className="note" style={{ marginTop: 4 }}>Tap an item to edit or remove it.</div>}
          {MEALS.map(meal => {
            const its = items.filter(m => m.meal === meal);
            if (!its.length) return null;
            return (
              <div key={meal}>
                <div className="between" style={{ alignItems: 'baseline', marginTop: 10 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.1em', color: '#818CF8' }}>{meal}</span>
                  <span style={{ fontSize: 11, color: '#555' }}>{fmt(sumMeals(its).kcal)} kcal</span>
                </div>
                {its.map(m => (
                  <div key={m.id} className="between tap" style={{ padding: '8px 0 12px', borderBottom: '1px solid rgba(255,255,255,0.04)' }}
                    onClick={() => nav({ sheet: 'meal', sheetData: m.id })}>
                    <div className="grow">
                      <div className="ellipsis" style={{ fontSize: 14, fontWeight: 600 }}>{m.name}</div>
                      <div className="small" style={{ marginTop: 1 }}>{m.qty}{m.protein ? ` · P ${Math.round(m.protein)}g` : ''}</div>
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>{fmt(m.kcal)} <span style={{ fontWeight: 500, color: '#888' }}>kcal</span></span>
                    <Chev size={14} />
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
