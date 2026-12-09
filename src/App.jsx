import { useEffect, useState } from 'react';
import { House, Dumbbell, UtensilsCrossed, CalendarDays, TrendingUp } from 'lucide-react';
import { useData, useUI } from './store';
import { useToday } from './ui';
import { resolveMuscles, allExerciseNames } from './muscles';
import Home from './screens/Home';
import Workout from './screens/Workout';
import Nutrition from './screens/Nutrition';
import Schedule from './screens/Schedule';
import Progress from './screens/Progress';
import Sheets from './screens/Sheets';

const TABS = [
  ['home', 'Home', House],
  ['workout', 'Workout', Dumbbell],
  ['nutrition', 'Nutrition', UtensilsCrossed],
  ['schedule', 'Schedule', CalendarDays],
  ['progress', 'Progress', TrendingUp]
];

export default function App() {
  const [ready, setReady] = useState(useData.persist.hasHydrated());
  useEffect(() => {
    if (ready) return;
    return useData.persist.onFinishHydration(() => setReady(true));
  }, [ready]);

  const today = useToday();
  useEffect(() => { if (ready) useData.getState().rollover(today); }, [ready, today]);

  const aiKey = useData(s => s.aiKey);
  useEffect(() => { if (ready) resolveMuscles(allExerciseNames(useData.getState())); }, [ready, aiKey]);

  const tab = useUI(s => s.tab);
  const setTab = useUI(s => s.setTab);

  if (!ready) return <div className="splash" />;

  return (
    <>
      {tab === 'home' && <Home today={today} />}
      {tab === 'workout' && <Workout today={today} />}
      {tab === 'nutrition' && <Nutrition today={today} />}
      {tab === 'schedule' && <Schedule today={today} />}
      {tab === 'progress' && <Progress today={today} />}
      <nav className="tabbar">
        {TABS.map(([id, label, Icon]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            <Icon size={20} strokeWidth={tab === id ? 2.2 : 2} />
            {label}
          </button>
        ))}
      </nav>
      <Sheets today={today} />
    </>
  );
}
