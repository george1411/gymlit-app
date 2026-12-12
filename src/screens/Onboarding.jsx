import { useRef, useState } from 'react';
import { ArrowLeft, Check, Upload, Eye, EyeOff, Minus, Plus } from 'lucide-react';
import { useData, useUI } from '../store';
import { calcGoals, fmt } from '../logic';
import { STYLES, EQUIPMENT, starterPlan } from '../starter';
import { todayKey } from '../dates';

const ACTIVITY = [
  ['sedentary', 'Mostly sitting', 'Desk job, little walking'],
  ['light', 'Lightly active', 'Some walking most days'],
  ['moderate', 'Active', 'On your feet a lot, or training 3–5× a week'],
  ['very', 'Very active', 'Physical job or hard training most days']
];
const AIMS = [['lose', 'Lose fat'], ['maintain', 'Stay the same'], ['gain', 'Build muscle']];

export default function Onboarding() {
  const s = useData();
  const [step, setStep] = useState(0);
  const [a, setA] = useState({
    name: '', sex: 'male', age: '', height: '', weight: '', activity: 'moderate', aim: 'gain',
    style: 'ppl', kit: 'dumbbells', water: 8, aiKey: ''
  });
  const [err, setErr] = useState('');
  const [showKey, setShowKey] = useState(false);
  const fileRef = useRef(null);
  const set = p => { setA(x => ({ ...x, ...p })); setErr(''); };

  const steps = ['name', 'body', 'style', ...(a.style === 'own' ? [] : ['kit']), 'extras'];
  const id = steps[step];
  const last = step === steps.length - 1;

  const bodyOk = +a.age >= 12 && +a.age <= 100 && +a.height >= 120 && +a.height <= 230 && +a.weight >= 30 && +a.weight <= 300;
  const goals = bodyOk ? calcGoals({ ...a }) : null;

  const next = () => {
    if (id === 'name' && !a.name.trim()) return setErr('What should we call you?');
    if (id === 'body' && !bodyOk) return setErr('Fill in your age, height and weight.');
    if (last) return finish();
    setStep(step + 1); window.scrollTo(0, 0);
  };
  const back = () => { setErr(''); setStep(Math.max(0, step - 1)); };

  const finish = () => {
    const today = todayKey();
    const plan = starterPlan(a.style, a.kit);
    const g = calcGoals(a);
    s.setSettings({
      name: a.name.trim(),
      goalInputs: { mode: 'auto', age: a.age, height: a.height, weight: a.weight, sex: a.sex, activity: a.activity, aim: a.aim },
      goals: { kcal: g.kcal, protein: g.protein, carbs: g.carbs, fat: g.fat },
      weightGoal: +a.weight,
      waterGoal: a.water,
      aiKey: a.aiKey.trim(),
      plans: plan ? [plan] : [],
      activePlanId: plan ? plan.id : null,
      activeStart: today,
      splitAnchor: { index: 0, date: today },
      onboarded: true
    });
    s.addWeight(today, +a.weight);
    useUI.setState(plan ? { tab: 'home' } : { tab: 'workout', workoutView: 'plans' });
  };

  const restore = async e => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    try { s.importData(JSON.parse(await f.text())); }
    catch { setErr("That file isn't a GymLit backup."); }
  };

  return (
    <div className="onb">
      <div className="onb-top">
        {step > 0 ? <button className="iconbtn" onClick={back} aria-label="Back"><ArrowLeft size={20} /></button> : <span style={{ width: 36 }} />}
        <div className="onb-dots">{steps.map((x, i) => <span key={x} className={i <= step ? 'on' : ''} />)}</div>
        <span style={{ width: 36 }} />
      </div>

      <div key={id} className="onb-body">
        {id === 'name' && <>
          <div className="onb-brand">GYMLIT</div>
          <h1 className="onb-h">Let's set you up</h1>
          <p className="onb-p">A few quick questions and your plan, calories and goals are ready. Everything stays on this phone.</p>
          <span className="fieldlabel">YOUR NAME</span>
          <input className="field big" autoFocus value={a.name} onChange={e => set({ name: e.target.value })} onKeyDown={e => e.key === 'Enter' && next()} placeholder="e.g. Alex" />
          <div className="onb-or"><span>or</span></div>
          <button className="onb-ghost" onClick={() => fileRef.current?.click()}><Upload size={16} />Restore from a backup</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={restore} />
        </>}

        {id === 'body' && <>
          <h1 className="onb-h">About you</h1>
          <p className="onb-p">Used to work out your daily calories and protein. You can change them any time in Food › Goals.</p>
          <div className="onb-seg">{[['male', 'Male'], ['female', 'Female']].map(([v, l]) => <button key={v} className={a.sex === v ? 'on' : ''} onClick={() => set({ sex: v })}>{l}</button>)}</div>
          <div className="btnrow">
            {[['age', 'AGE', 'years'], ['height', 'HEIGHT', 'cm'], ['weight', 'WEIGHT', 'kg']].map(([k, l, u]) => (
              <label key={k} style={{ flex: 1 }}>
                <span className="fieldlabel">{l}</span>
                <div className="onb-unit"><input className="field" inputMode="decimal" value={a[k]} onChange={e => set({ [k]: e.target.value.replace(',', '.') })} /><span>{u}</span></div>
              </label>
            ))}
          </div>
          <span className="fieldlabel" style={{ marginTop: 6 }}>HOW ACTIVE ARE YOU?</span>
          <div className="onb-list">
            {ACTIVITY.map(([v, t, d]) => <Choice key={v} on={a.activity === v} title={t} desc={d} onClick={() => set({ activity: v })} />)}
          </div>
          <span className="fieldlabel" style={{ marginTop: 6 }}>YOUR GOAL</span>
          <div className="onb-seg">{AIMS.map(([v, l]) => <button key={v} className={a.aim === v ? 'on' : ''} onClick={() => set({ aim: v })}>{l}</button>)}</div>
          {goals && <div className="onb-result">
            <div><b>{fmt(goals.kcal)}</b><span>KCAL / DAY</span></div>
            <div><b>{goals.protein}g</b><span>PROTEIN</span></div>
          </div>}
        </>}

        {id === 'style' && <>
          <h1 className="onb-h">How do you want to train?</h1>
          <p className="onb-p">Pick a starting plan — you can edit every exercise later.</p>
          <div className="onb-list">
            {STYLES.map(x => <Choice key={x.id} on={a.style === x.id} title={x.name} tag={x.tag} desc={x.how} onClick={() => set({ style: x.id })} />)}
          </div>
        </>}

        {id === 'kit' && <>
          <h1 className="onb-h">What equipment do you have?</h1>
          <p className="onb-p">Your plan will only use exercises you can actually do.</p>
          <div className="onb-list">
            {EQUIPMENT.map(x => <Choice key={x.id} on={a.kit === x.id} title={x.name} desc={x.how} onClick={() => set({ kit: x.id })} />)}
          </div>
        </>}

        {id === 'extras' && <>
          <h1 className="onb-h">Last bits</h1>
          <span className="fieldlabel">DAILY WATER GOAL</span>
          <div className="flex" style={{ gap: 12 }}>
            <button className="onb-step" onClick={() => set({ water: Math.max(1, a.water - 1) })} aria-label="Fewer glasses"><Minus size={18} /></button>
            <div className="grow" style={{ textAlign: 'center' }}>
              <span className="cond" style={{ fontSize: 40, lineHeight: 1, color: '#d4ff3a' }}>{a.water}</span>
              <span style={{ fontSize: 13, color: '#9a9a92', marginLeft: 6 }}>glasses · {+(a.water * 0.25).toFixed(2)} L</span>
            </div>
            <button className="onb-step" onClick={() => set({ water: Math.min(20, a.water + 1) })} aria-label="More glasses"><Plus size={18} /></button>
          </div>
          <span className="fieldlabel" style={{ marginTop: 10 }}>AI PASSCODE (OPTIONAL)</span>
          <div style={{ position: 'relative' }}>
            <input className="field" type={showKey ? 'text' : 'password'} autoComplete="off" autoCapitalize="off" spellCheck={false} value={a.aiKey} onChange={e => set({ aiKey: e.target.value })} placeholder="Same as APP_PASSCODE on Vercel" style={{ paddingRight: 52 }} />
            <button type="button" onClick={() => setShowKey(x => !x)} aria-label={showKey ? 'Hide passcode' : 'Show passcode'}
              style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', color: showKey ? '#d4ff3a' : '#9a9a92' }}>
              {showKey ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
          <div className="note">Lets you log meals by describing them or taking a photo. Skip it if you don't have one — you can add it later in Settings ⚙, where you can also connect Google Health for steps.</div>
        </>}

        {err && <div className="err" style={{ marginTop: 4 }}>{err}</div>}
      </div>

      <div className="onb-foot">
        <button className="btn onb-next" onClick={next}>{last ? (a.style === 'own' ? 'FINISH — BUILD MY PLAN' : "LET'S GO") : 'CONTINUE'}</button>
      </div>
    </div>
  );
}

function Choice({ on, title, desc, tag, onClick }) {
  return (
    <button className={'onb-choice' + (on ? ' on' : '')} onClick={onClick}>
      <div className="grow">
        {tag && <div className="onb-tag">{tag}</div>}
        <div className="onb-ct">{title}</div>
        {desc && <div className="onb-cd">{desc}</div>}
      </div>
      <span className="onb-radio">{on && <Check size={14} strokeWidth={3.5} />}</span>
    </button>
  );
}
